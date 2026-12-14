import React, {
  useCallback, useEffect, useRef, useState,
} from 'react';
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';

import { isSvgMarkup, svgDataUri, svgUrlSource } from './svgSource';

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
   * Called when the user has zoomed or panned, at most every
   * `transformChangeDelay` ms. A new `svg`/`svgPath` keeps the view; give the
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

function useImageSource(svg?: string, svgPath?: string): string | null {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const value = svg || svgPath;
    if (!value) {
      setSrc(null);
      return undefined;
    }
    if (isSvgMarkup(value)) {
      setSrc(svgDataUri(value));
      return undefined;
    }
    const controller = new AbortController();
    svgUrlSource(value, controller.signal)
      .then(setSrc)
      .catch(() => { /* aborted: a newer source is loading */ });
    return () => controller.abort();
  }, [svg, svgPath]);

  return src;
}

function relative(ref: ReactZoomPanPinchRef): ZoomPanTransform {
  const { scale, positionX, positionY } = ref.state;
  const wrapper = ref.instance.wrapperComponent;
  const width = wrapper?.offsetWidth || 1;
  const height = wrapper?.offsetHeight || 1;
  return { scale, x: positionX / width, y: positionY / height };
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
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callback = useRef(onTransformChange);
  callback.current = onTransformChange;

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const report = useCallback((ref: ReactZoomPanPinchRef) => {
    if (!callback.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      callback.current?.(relative(ref));
    }, transformChangeDelay);
  }, [transformChangeDelay]);

  const restore = useCallback((ref: ReactZoomPanPinchRef) => {
    if (!initialTransform) return;
    const wrapper = ref.instance.wrapperComponent;
    const width = wrapper?.offsetWidth || 0;
    const height = wrapper?.offsetHeight || 0;
    ref.setTransform(
      initialTransform.x * width,
      initialTransform.y * height,
      initialTransform.scale,
      0,
    );
    // initialTransform is the view to open with; later changes are the
    // caller echoing onTransformChange back, and must not move the view
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const imageStyle: React.CSSProperties = resize
    ? { ...FILL, objectFit: 'contain', display: 'block' }
    : { display: 'block' };

  return (
    <div
      className={['svg-file-zoom-pan', className].filter(Boolean).join(' ')}
      style={{ ...FILL, position: 'relative', ...style }}
    >
      <TransformWrapper
        doubleClick={{ mode: 'reset', animationTime: duration }}
        onInit={restore}
        onTransform={report}
      >
        {({ resetTransform }) => (
          <>
            <TransformComponent
              wrapperStyle={FILL}
              contentStyle={resize ? FILL : undefined}
            >
              {src ? (
                <img src={src} alt={alt} draggable={false} style={imageStyle} />
              ) : null}
            </TransformComponent>
            {resetButton ? (
              <button
                type="button"
                className="svg-file-zoom-pan-reset"
                aria-label="Reset zoom"
                title="Reset zoom"
                onClick={() => resetTransform(duration)}
                style={{ position: 'absolute', top: 4, right: 4 }}
              >
                ⟲
              </button>
            ) : null}
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
