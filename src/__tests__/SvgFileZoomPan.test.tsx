import React from 'react';
import {
  act, cleanup, fireEvent, render, waitFor,
} from '@testing-library/react';

import SvgFileZoomPan from '..';

const CIRCLE = '<svg width="100" height="100"><circle cx="50" cy="50" r="40" fill="yellow"/></svg>';
const HOSTILE = '<svg onload="window.__pwned = true"><script>window.__pwned = true</script>'
  + '<foreignObject><img src="x" onerror="window.__pwned = true"/></foreignObject></svg>';

function image(container: HTMLElement): HTMLImageElement {
  const img = container.querySelector('img');
  if (!img) throw new Error('no <img> rendered');
  return img;
}

function decoded(src: string): string {
  return decodeURIComponent(src.slice(src.indexOf(',') + 1));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  delete (window as { __pwned?: boolean }).__pwned;
});

describe('markup', () => {
  it('is shown as an image, not inserted into the page', () => {
    const { container } = render(<SvgFileZoomPan svg={CIRCLE} duration={300} resize />);

    expect(container.querySelector('.svg-file-zoom-pan')).not.toBeNull();
    expect(container.querySelector('svg circle')).toBeNull();
    expect(decoded(image(container).src)).toContain('<circle cx="50"');
  });

  it('cannot run scripts or handlers in the SVG', () => {
    const { container } = render(<SvgFileZoomPan svg={HOSTILE} />);

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('foreignObject')).toBeNull();
    expect(container.querySelectorAll('[onload], [onerror]')).toHaveLength(0);
    expect((window as { __pwned?: boolean }).__pwned).toBeUndefined();
  });

  it('fits the panel with resize, and keeps its own size without', () => {
    const fitted = render(<SvgFileZoomPan svg={CIRCLE} resize />);
    expect(image(fitted.container).style.objectFit).toBe('contain');
    expect(image(fitted.container).style.width).toBe('100%');
    cleanup();

    const natural = render(<SvgFileZoomPan svg={CIRCLE} />);
    expect(image(natural.container).style.objectFit).toBe('');
  });
});

describe('a URL', () => {
  it('is fetched and shown repaired', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<svg><lineargradient id="g"></lineargradient></svg>', { status: 200 }),
    );

    const { container } = render(<SvgFileZoomPan svgPath="/images/samples/a.svg" />);

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    expect(fetchMock).toHaveBeenCalledWith('/images/samples/a.svg', expect.anything());
    expect(decoded(image(container).src)).toContain('<linearGradient id="g">');
  });

  it('given as `svg`, as 1.x allowed, is a URL too', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(CIRCLE, { status: 200 }));

    const { container } = render(<SvgFileZoomPan svg="/a.svg" />);

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    expect(decoded(image(container).src)).toContain('<circle');
  });

  it('is loaded by the browser when it cannot be fetched', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('CORS'));

    const { container } = render(<SvgFileZoomPan svgPath="https://elsewhere.example/a.svg" />);

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    expect(image(container).getAttribute('src')).toBe('https://elsewhere.example/a.svg');
  });

  it('is loaded by the browser when it is not SVG text', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html></html>', { status: 404 }));

    const { container } = render(<SvgFileZoomPan svgPath="/missing.svg" />);

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    expect(image(container).getAttribute('src')).toBe('/missing.svg');
  });
});

describe('the view', () => {
  function content(container: HTMLElement): HTMLElement {
    const img = image(container);
    return img.parentElement as HTMLElement;
  }

  it('opens at initialTransform', async () => {
    const { container } = render(
      <SvgFileZoomPan svg={CIRCLE} initialTransform={{ scale: 2.5, x: 0, y: 0 }} />,
    );

    await waitFor(() => expect(content(container).style.transform).toContain('scale(2.5)'));
  });

  it('is kept when the SVG changes (a saved reaction regenerates it)', async () => {
    const { container, rerender } = render(
      <SvgFileZoomPan svg={CIRCLE} initialTransform={{ scale: 3, x: 0, y: 0 }} />,
    );
    await waitFor(() => expect(content(container).style.transform).toContain('scale(3)'));

    rerender(
      <SvgFileZoomPan
        svg={CIRCLE.replace('yellow', 'red')}
        initialTransform={{ scale: 1, x: 0, y: 0 }}
      />,
    );

    expect(decoded(image(container).src)).toContain('red');
    expect(content(container).style.transform).toContain('scale(3)');
  });

  it('reports changes through onTransformChange, debounced', async () => {
    vi.useFakeTimers();
    const onTransformChange = vi.fn();
    render(
      <SvgFileZoomPan
        svg={CIRCLE}
        initialTransform={{ scale: 2, x: 0, y: 0 }}
        onTransformChange={onTransformChange}
        transformChangeDelay={100}
      />,
    );

    await act(async () => { vi.advanceTimersByTime(50); });
    expect(onTransformChange).not.toHaveBeenCalled();
    await act(async () => { vi.advanceTimersByTime(100); });

    expect(onTransformChange).toHaveBeenCalledTimes(1);
    expect(onTransformChange).toHaveBeenLastCalledWith({ scale: 2, x: 0, y: 0 });
  });

  it('has a reset button when asked', async () => {
    const { container, getByLabelText } = render(
      <SvgFileZoomPan svg={CIRCLE} resetButton initialTransform={{ scale: 4, x: 0, y: 0 }} duration={0} />,
    );
    await waitFor(() => expect(content(container).style.transform).toContain('scale(4)'));

    fireEvent.click(getByLabelText('Reset zoom'));

    await waitFor(() => expect(content(container).style.transform).toContain('scale(1)'));
  });

  it('has no reset button by default', () => {
    const { queryByLabelText } = render(<SvgFileZoomPan svg={CIRCLE} />);
    expect(queryByLabelText('Reset zoom')).toBeNull();
  });
});
