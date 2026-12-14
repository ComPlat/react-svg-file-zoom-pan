import { isSvgMarkup, normalizeSvgMarkup, svgDataUri } from '../svgSource';

describe('isSvgMarkup', () => {
  it('tells markup from a URL', () => {
    expect(isSvgMarkup('<svg width="1"></svg>')).toBe(true);
    expect(isSvgMarkup('<?xml version="1.0"?>\n<svg>')).toBe(true);
    expect(isSvgMarkup('/images/samples/abc.svg')).toBe(false);
    expect(isSvgMarkup('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
  });
});

describe('normalizeSvgMarkup', () => {
  it('adds the SVG namespace an <img> needs', () => {
    expect(normalizeSvgMarkup('<svg width="10"><circle/></svg>'))
      .toBe('<svg xmlns="http://www.w3.org/2000/svg" width="10"><circle/></svg>');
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
