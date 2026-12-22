import React, {
  useCallback, useEffect, useRef, useState,
} from 'react';
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchContentRef,
  type ReactZoomPanPinchContext,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';

import {
  isSvgMarkup, svgMarkupSource, svgMarkupSourceAsync, svgUrlSource, type SvgImage,
} from './svgSource';

/**
 * A view's zoom and pan, independent of the panel's size: `scale` is the zoom
 * factor (1 = as fitted), `x` and `y` are the offsets as fractions of the
 * panel's width and height. Store it as it is; it restores the same view in a
 * panel of another size.
 */
export interface ZoomPanTransform {
  scale: number;
  x: number;
  y: number;
}

export interface SvgFileZoomPanProps {
  /** URL of an SVG file (a `data:` URI works too). */
  svgPath?: string;
  /** SVG markup. A string that is not markup is taken as a URL, as in 1.x. */
  svg?: string;
  /** Milliseconds of the animation back to the start view on double-click. */
  duration?: number;
  /** Fit the SVG into the panel (it fills the panel, keeping its aspect ratio). */
  resize?: boolean;
  /** The view to open with, as `onTransformChange` reported it. */
  initialTransform?: ZoomPanTransform;
  /**
   * Called when the user has zoomed, panned or reset the view: once the view
   * comes to rest (inertia and animations included), at the earliest
   * `transformChangeDelay` ms after the gesture, and only if it changed.
   * Opening at `initialTransform`, loading the SVG and resizing the panel do
   * not call it. A new `svg`/`svgPath` keeps the view; give the
   * component a new React `key` to start over.
   */
  onTransformChange?: (transform: ZoomPanTransform) => void;
  transformChangeDelay?: number;
  /** Show a button that resets the view (double-click does too). */
  resetButton?: boolean;
  /** Text for the image, for screen readers. */
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}

const FILL: React.CSSProperties = { width: '100%', height: '100%' };

// The furthest out the view zooms. 1.x had no limit; at 10 % an SVG is a
// tenth of its size, and the view cannot be lost to a speck.
const MIN_SCALE = 0.1;

function useImageSource(svg?: string, svgPath?: string): SvgImage | null {
  const [src, setSrc] = useState<SvgImage | null>(null);

  useEffect(() => {
    const value = svg || svgPath;
    if (!value) {
      setSrc(null);
      return undefined;
    }
    const markup = isSvgMarkup(value);
    if (markup) {
      const ready = svgMarkupSource(value);
      if (ready) {
        setSrc(ready);
        return undefined;
      }
    }
    const controller = new AbortController();
    (markup
      ? svgMarkupSourceAsync(value, controller.signal)
      : svgUrlSource(value, controller.signal))
      .then(setSrc)
      .catch(() => { /* aborted: a newer source is loading */ });
    return () => controller.abort();
  }, [svg, svgPath]);

  return src;
}

function panelSize(instance: ReactZoomPanPinchContext): { width: number; height: number } {
  const wrapper = instance.wrapperComponent;
  return { width: wrapper?.offsetWidth ?? 0, height: wrapper?.offsetHeight ?? 0 };
}

/**
 * The view relative to the panel; null while the panel has no size and the
 * view is panned, when no fraction can be told.
 */
function relative(instance: ReactZoomPanPinchContext): ZoomPanTransform | null {
  const { scale, positionX, positionY } = instance.state;
  const { width, height } = panelSize(instance);
  if ((!width && positionX) || (!height && positionY)) return null;
  return {
    scale,
    x: width ? positionX / width : 0,
    y: height ? positionY / height : 0,
  };
}

/** Whether the view is still moving: a gesture, inertia, or an animation. */
function moving(instance: ReactZoomPanPinchContext): boolean {
  return instance.isAnimating || !!instance.animation || instance.isPanning
    || instance.isPinching || instance.isWheelPanning || !!instance.wheelAnimationTimer;
}

// How often a pending report checks whether the view has come to rest.
const SETTLE_POLL = 50;

function same(a: ZoomPanTransform | null, b: ZoomPanTransform | null): boolean {
  return !!a && !!b && a.scale === b.scale && a.x === b.x && a.y === b.y;
}

/**
 * An SVG, from markup or a URL, that the user can zoom (wheel, pinch) and pan
 * (drag). Double-click returns to the start view.
 */
export default function SvgFileZoomPan({
  svgPath,
  svg,
  duration = 300,
  resize = false,
  initialTransform,
  onTransformChange,
  transformChangeDelay = 250,
  resetButton = false,
  alt = '',
  className,
  style,
}: SvgFileZoomPanProps) {
  const src = useImageSource(svg, svgPath);
  const controls = useRef<ReactZoomPanPinchContentRef | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const callback = useRef(onTransformChange);
  callback.current = onTransformChange;
  // The view last reported, or opened with: a gesture that ends where it
  // started (a click) reports nothing.
  const reported = useRef<ZoomPanTransform | null>(initialTransform ?? null);
  // Until a pending initialTransform is applied, the view is not the user's.
  const restoring = useRef(false);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    observer.current?.disconnect();
  }, []);

  const report = useCallback((instance: ReactZoomPanPinchContext) => {
    if (!callback.current || restoring.current) return;
    if (timer.current) clearTimeout(timer.current);
    // A gesture's end is not the view's: inertia after a fling and the
    // alignment back into bounds keep moving it, and end without an event.
    // Read it once nothing moves any more.
    const settle = () => {
      if (moving(instance)) {
        timer.current = setTimeout(settle, SETTLE_POLL);
        return;
      }
      timer.current = null;
      const view = relative(instance);
      if (!view || same(view, reported.current)) return;
      reported.current = view;
      callback.current?.(view);
    };
    timer.current = setTimeout(settle, transformChangeDelay);
  }, [transformChangeDelay]);

  const onGestureEnd = useCallback(
    (ref: ReactZoomPanPinchRef) => report(ref.instance),
    [report],
  );

  const restore = useCallback((ref: ReactZoomPanPinchRef) => {
    if (!initialTransform) return;
    const { x, y, scale } = initialTransform;
    const apply = (): boolean => {
      const { width, height } = panelSize(ref.instance);
      // A pan is a fraction of the panel: with no size yet (a hidden tab, a
      // collapsed panel) it would become 0, so wait for one. A zoom alone
      // needs no size.
      if ((x && !width) || (y && !height)) return false;
      ref.setTransform(x * width, y * height, scale, 0);
      return true;
    };
    if (apply()) return;
    if (typeof ResizeObserver === 'undefined' || !ref.instance.wrapperComponent) return;
    restoring.current = true;
    observer.current = new ResizeObserver(() => {
      if (!apply()) return;
      restoring.current = false;
      observer.current?.disconnect();
      observer.current = null;
    });
    observer.current.observe(ref.instance.wrapperComponent);
    // initialTransform is the view to open with; later changes are the
    // caller echoing onTransformChange back, and must not move the view
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const resetView = useCallback(() => {
    const ref = controls.current;
    if (!ref) return;
    // A reset is the user's: it ends a pending restore, and replaces a
    // report a gesture before it scheduled (a double-click's two clicks).
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    restoring.current = false;
    observer.current?.disconnect();
    observer.current = null;
    ref.resetTransform(duration).then(() => report(ref.instance), () => {});
  }, [duration, report]);

  // Without a size of its own (only a viewBox) an SVG image falls back to
  // 300×150 or to nothing; it fills the panel, as the inline SVG of 1.x did.
  const fill = resize || (src !== null && !src.sized);
  const imageStyle: React.CSSProperties = fill
    ? { ...FILL, objectFit: 'contain', display: 'block' }
    : { display: 'block' };

  return (
    <div
      className={['svg-file-zoom-pan', className].filter(Boolean).join(' ')}
      style={{ ...FILL, position: 'relative', ...style }}
      onDoubleClick={resetView}
    >
      <TransformWrapper
        ref={controls}
        doubleClick={{ disabled: true }}
        // as 1.x (d3.zoom): zoom out below the fitted size, pan freely. The
        // library's defaults (minScale 1, limitToBounds) kept a large SVG
        // from being zoomed out to be seen whole.
        minScale={MIN_SCALE}
        limitToBounds={false}
        onInit={restore}
        onPanningStop={onGestureEnd}
        onZoomStop={onGestureEnd}
        onPinchStop={onGestureEnd}
        onWheelStop={onGestureEnd}
      >
        <TransformComponent
          wrapperStyle={FILL}
          contentStyle={fill ? FILL : undefined}
        >
          {src ? (
            <img src={src.src} alt={alt} draggable={false} style={imageStyle} />
          ) : null}
        </TransformComponent>
      </TransformWrapper>
      {resetButton ? (
        <button
          type="button"
          className="svg-file-zoom-pan-reset"
          aria-label="Reset zoom"
          title="Reset zoom"
          onClick={resetView}
          onDoubleClick={(event) => event.stopPropagation()}
          style={{ position: 'absolute', top: 4, right: 4 }}
        >
          ⟲
        </button>
      ) : null}
    </div>
  );
}
