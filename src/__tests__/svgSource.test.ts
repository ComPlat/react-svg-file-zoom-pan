import {
  hasIntrinsicSize, isSvgDocument, isSvgMarkup, linkedImages, normalizeSvgMarkup, svgDataUri,
} from '../svgSource';

describe('isSvgMarkup', () => {
  it('tells markup from a URL', () => {
    expect(isSvgMarkup('<svg width="1"></svg>')).toBe(true);
    expect(isSvgMarkup('<?xml version="1.0"?>\n<svg>')).toBe(true);
    expect(isSvgMarkup('/images/samples/abc.svg')).toBe(false);
    expect(isSvgMarkup('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
  });

  it('takes a URL that contains markup as a URL', () => {
    expect(isSvgMarkup("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>")).toBe(false);
    expect(isSvgMarkup('/render?q=<svg width="1">')).toBe(false);
  });

  it('accepts a prolog before the root element', () => {
    expect(isSvgMarkup('\uFEFF<?xml version="1.0"?><!-- made by x -->\n'
      + '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x.dtd">\n<svg>')).toBe(true);
    expect(isSvgMarkup('<!DOCTYPE svg [ <!ENTITY a "b"> ]><svg/>')).toBe(true);
  });
});

describe('normalizeSvgMarkup', () => {
  it('adds the SVG namespace an <img> needs', () => {
    expect(normalizeSvgMarkup('<svg width="10"><circle/></svg>'))
      .toBe('<svg xmlns="http://www.w3.org/2000/svg" width="10"><circle/></svg>');
  });

  it('keeps `$` sequences in the root tag as they are', () => {
    const out = normalizeSvgMarkup('<svg aria-label="Cost $&amp; $1 $\' $`" viewBox="0 0 1 1"/>');
    expect(out).toBe('<svg xmlns="http://www.w3.org/2000/svg" aria-label="Cost $&amp; $1 $\' $`" viewBox="0 0 1 1"/>');
  });

  it('keeps a namespace that is there', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>';
    expect(normalizeSvgMarkup(svg)).toBe(svg);
  });

  it('declares xlink when it is used', () => {
    const out = normalizeSvgMarkup('<svg xmlns="http://www.w3.org/2000/svg"><use xlink:href="#a"/></svg>');
    expect(out).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"');
  });

  it('puts gradient names in their SVG case, attributes included', () => {
    const out = normalizeSvgMarkup(
      '<svg><lineargradient id="g" gradientunits="userSpaceOnUse" gradienttransform="x">'
      + '</lineargradient><radialgradient></radialgradient><rect fill="url(#g)"/></svg>',
    );
    expect(out).toContain('<linearGradient id="g" gradientUnits="userSpaceOnUse" gradientTransform="x">');
    expect(out).toContain('</linearGradient><radialGradient></radialGradient>');
    // 1.x turned every "gradient" into "Gradient", which broke these:
    expect(out).not.toContain('GradientUnits');
  });

  it('gives markup a strict XML parser accepts', () => {
    const out = normalizeSvgMarkup('<svg><lineargradient id="g"></lineargradient></svg>');
    const doc = new DOMParser().parseFromString(out, 'image/svg+xml');
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(doc.documentElement.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(doc.getElementsByTagName('linearGradient')).toHaveLength(1);
  });
});

describe('svgDataUri', () => {
  it('encodes the repaired markup', () => {
    const uri = svgDataUri('<svg><circle r="1"/></svg>');
    expect(uri.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(uri.split(',')[1])).toContain('xmlns="http://www.w3.org/2000/svg"');
  });
});

describe('linkedImages', () => {
  it('lists pictures linked by URL, not fragments or data: URIs', () => {
    expect(linkedImages(
      '<svg><image href="a.png"/><image xlink:href=\'/b.jpg\'/><image href="#c"/>'
      + '<image href="data:image/png;base64,AA=="/><image href="a.png"/><use href="x.svg#y"/></svg>',
    )).toEqual(['a.png', '/b.jpg']);
  });
});

describe('isSvgDocument', () => {
  it('needs the root element to be <svg>', () => {
    expect(isSvgDocument('<?xml version="1.0"?><svg:svg xmlns:svg="x"/>')).toBe(true);
    expect(isSvgDocument('<!doctype html><html><svg></svg></html>')).toBe(false);
  });
});

describe('hasIntrinsicSize', () => {
  it('is an absolute width or height on the root', () => {
    expect(hasIntrinsicSize('<svg width="100" height="50">')).toBe(true);
    expect(hasIntrinsicSize("<svg width='10mm' viewBox='0 0 1 1'>")).toBe(true);
    expect(hasIntrinsicSize('<svg viewBox="0 0 800 400">')).toBe(false);
    expect(hasIntrinsicSize('<svg width="100%" height="100%" viewBox="0 0 8 4">')).toBe(false);
  });
});
