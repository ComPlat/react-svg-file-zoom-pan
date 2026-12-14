/**
 * Turning what callers pass (SVG markup, or a URL to an SVG file) into
 * something an `<img>` can show.
 *
 * The SVG is shown through `<img>`, not inserted into the page: an `<img>`
 * never runs scripts or event handlers inside the SVG, so markup from a file
 * or a converter cannot inject anything. An `<img>` parses the SVG as strict
 * XML, though, which the page's HTML parser did not, so two things the HTML
 * parser forgave are repaired here.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

/** Whether `value` is SVG markup rather than a URL. */
export function isSvgMarkup(value: string): boolean {
  return /<svg[\s>/]/i.test(value);
}

/**
 * Markup an `<img>` can parse:
 * - gradient element and attribute names in their SVG case. Some generators
 *   write `lineargradient` or `gradientunits`, which only HTML parsing
 *   accepts. Version 1 did this with a blanket `gradient` → `Gradient`, which
 *   also broke the attribute names.
 * - the SVG (and, where used, XLink) namespace on the root element. An inline
 *   `<svg>` works without it; an SVG image does not.
 */
export function normalizeSvgMarkup(markup: string): string {
  let svg = markup
    .replace(/<(\/?)lineargradient\b/gi, '<$1linearGradient')
    .replace(/<(\/?)radialgradient\b/gi, '<$1radialGradient')
    .replace(/\bgradientunits=/gi, 'gradientUnits=')
    .replace(/\bgradienttransform=/gi, 'gradientTransform=');

  const root = svg.match(/<svg\b[^>]*>/i);
  if (root) {
    let tag = root[0];
    if (!/\sxmlns\s*=/i.test(tag)) {
      tag = tag.replace(/^<svg/i, `<svg xmlns="${SVG_NS}"`);
    }
    if (/\bxlink:/i.test(svg) && !/\sxmlns:xlink\s*=/i.test(tag)) {
      tag = tag.replace(/^<svg/i, `<svg xmlns:xlink="${XLINK_NS}"`);
    }
    svg = svg.replace(root[0], tag);
  }
  return svg;
}

/** A `data:` URI of the markup, for `<img src>`. */
export function svgDataUri(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(normalizeSvgMarkup(markup))}`;
}

/**
 * The image source for a URL: the file is fetched and shown as a repaired
 * `data:` URI, so the repairs above apply to files too. If it cannot be
 * fetched or is not SVG, the URL itself is used and the browser loads it.
 */
export async function svgUrlSource(url: string, signal?: AbortSignal): Promise<string> {
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return url;
    const text = await response.text();
    return isSvgMarkup(text) ? svgDataUri(text) : url;
  } catch (error) {
    if (signal?.aborted) throw error;
    return url;
  }
}
