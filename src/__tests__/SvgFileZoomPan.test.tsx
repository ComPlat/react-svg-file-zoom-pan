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

  it('embeds a picture it links, resolved against the page', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'image/png' } }),
    );

    const { container } = render(
      <SvgFileZoomPan svg={'<svg><image xlink:href="/images/samples/abc.png"/></svg>'} />,
    );

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    expect(decoded(image(container).src)).toContain('xlink:href="data:image/png;base64,AQID"');
  });

  it('fills the panel without resize when it has only a viewBox', () => {
    const { container } = render(<SvgFileZoomPan svg='<svg viewBox="0 0 800 400"><rect/></svg>' />);

    expect(image(container).style.width).toBe('100%');
    expect(image(container).style.objectFit).toBe('contain');
  });

  it('is markup with a prefixed root, or inside a wrapper, as in 1.x', () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const prefixed = render(
      <SvgFileZoomPan svg="<svg:svg xmlns:svg='http://www.w3.org/2000/svg'><svg:circle r='1'/></svg:svg>" />,
    );
    expect(decoded(image(prefixed.container).src)).toContain('<svg:circle');
    cleanup();

    const wrapped = render(
      <SvgFileZoomPan svg={'<div><svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg></div>'} />,
    );
    const shown = decoded(image(wrapped.container).src);
    expect(shown.startsWith('<svg')).toBe(true);
    expect(shown).not.toContain('<div');
    expect(fetchMock).not.toHaveBeenCalled();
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

  it('is shown from its own URL when it needs no repair', async () => {
    // a page with `img-src 'self'` blocks data: images, not its own files
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(
      '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>', { status: 200 },
    ));

    const { container } = render(<SvgFileZoomPan svgPath="/images/samples/a.svg" />);

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    expect(image(container).getAttribute('src')).toBe('/images/samples/a.svg');
  });

  it('embeds a picture the file links, resolved against the file', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => (
      String(input).endsWith('.png')
        ? new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { 'content-type': 'image/png' } })
        : new Response('<svg xmlns="http://www.w3.org/2000/svg"><image href="pic.png"/></svg>', { status: 200 })
    ));

    const { container } = render(<SvgFileZoomPan svgPath="http://localhost/images/a.svg" />);

    await waitFor(() => expect(image(container).src.startsWith('data:')).toBe(true));
    expect(fetchMock).toHaveBeenCalledWith('http://localhost/images/pic.png', expect.anything());
    expect(decoded(image(container).src)).toContain('href="data:image/png;base64,iVBORw=="');
  });

  it('may be an unencoded data: URI', async () => {
    const uri = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'><circle r='5'/></svg>";
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('no fetch for data: here'));

    const { container } = render(<SvgFileZoomPan svgPath={uri} />);

    await waitFor(() => expect(container.querySelector('img')).not.toBeNull());
    expect(image(container).getAttribute('src')).toBe(uri);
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

  it('does not report the view it opens with', async () => {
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

    await act(async () => { vi.advanceTimersByTime(1000); });

    expect(onTransformChange).not.toHaveBeenCalled();
  });

  it('reports a zoom once the gesture ends, debounced', async () => {
    const onTransformChange = vi.fn();
    const { container } = render(
      <SvgFileZoomPan svg={CIRCLE} onTransformChange={onTransformChange} transformChangeDelay={10} />,
    );
    const wrapper = content(container).parentElement as HTMLElement;

    fireEvent.wheel(wrapper, { deltaY: -100, clientX: 0, clientY: 0 });
    expect(onTransformChange).not.toHaveBeenCalled();

    await waitFor(() => expect(onTransformChange).toHaveBeenCalledTimes(1));
    expect(onTransformChange.mock.calls[0][0].scale).toBeGreaterThan(1);
  });

  it('reports a reset, and nothing when the view did not change', async () => {
    const onTransformChange = vi.fn();
    const { container, getByLabelText } = render(
      <SvgFileZoomPan
        svg={CIRCLE}
        resetButton
        duration={0}
        initialTransform={{ scale: 4, x: 0, y: 0 }}
        onTransformChange={onTransformChange}
        transformChangeDelay={0}
      />,
    );
    await waitFor(() => expect(content(container).style.transform).toContain('scale(4)'));

    fireEvent.click(getByLabelText('Reset zoom'));
    await waitFor(() => expect(onTransformChange).toHaveBeenCalledWith({ scale: 1, x: 0, y: 0 }));

    fireEvent.click(getByLabelText('Reset zoom'));
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    expect(onTransformChange).toHaveBeenCalledTimes(1);
  });

  it('resets on double-click', async () => {
    const { container } = render(
      <SvgFileZoomPan svg={CIRCLE} duration={0} initialTransform={{ scale: 4, x: 0, y: 0 }} />,
    );
    await waitFor(() => expect(content(container).style.transform).toContain('scale(4)'));

    fireEvent.doubleClick(content(container));

    await waitFor(() => expect(content(container).style.transform).toContain('scale(1)'));
  });

  it('zooms out below the fitted size, as 1.x did', async () => {
    const { container } = render(<SvgFileZoomPan svg={CIRCLE} />);
    const wrapper = content(container).parentElement as HTMLElement;

    fireEvent.wheel(wrapper, { deltaY: 500, clientX: 0, clientY: 0 });

    await waitFor(() => {
      const scale = Number(/scale\(([\d.]+)\)/.exec(content(container).style.transform)?.[1]);
      expect(scale).toBeLessThan(1);
    });
  });

  it('reports where a double-click reset ends, not a view on the way', async () => {
    const onTransformChange = vi.fn();
    const { container } = render(
      <SvgFileZoomPan svg={CIRCLE} duration={300} onTransformChange={onTransformChange} transformChangeDelay={10} />,
    );
    const wrapper = content(container).parentElement as HTMLElement;

    fireEvent.wheel(wrapper, { deltaY: -300, clientX: 0, clientY: 0 });
    await waitFor(() => expect(content(container).style.transform).not.toContain('scale(1)'));
    fireEvent.doubleClick(content(container));

    await waitFor(() => expect(onTransformChange).toHaveBeenCalled(), { timeout: 2000 });
    await new Promise((resolve) => { setTimeout(resolve, 500); });
    for (const [view] of onTransformChange.mock.calls) expect(view).toEqual({ scale: 1, x: 0, y: 0 });
  });

  it('waits for the panel to get a size before restoring a pan', async () => {
    // a hidden tab: the panel has no size until it is shown
    let size = 0;
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => size);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => size);
    const observers: Array<() => void> = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly cb: () => void) { observers.push(() => this.cb()); }
      observe() {}
      disconnect() {}
    });
    const onTransformChange = vi.fn();

    const { container } = render(
      <SvgFileZoomPan
        svg={CIRCLE}
        initialTransform={{ scale: 2, x: 0.25, y: 0.5 }}
        onTransformChange={onTransformChange}
        transformChangeDelay={0}
      />,
    );
    await new Promise((resolve) => { setTimeout(resolve, 20); });
    expect(content(container).style.transform).not.toContain('scale(2)');
    expect(onTransformChange).not.toHaveBeenCalled();

    size = 200;
    act(() => { observers.forEach((notify) => notify()); });

    await waitFor(() => expect(content(container).style.transform)
      .toContain('translate(50px, 100px) scale(2)'));
    expect(onTransformChange).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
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
