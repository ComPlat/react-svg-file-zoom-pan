/**
 * Turning what callers pass (SVG markup, or a URL to an SVG file) into
 * something an `<img>` can show.
 *
 * The SVG is shown through `<img>`, not inserted into the page: an `<img>`
 * never runs scripts or event handlers inside the SVG, so markup from a file
 * or a converter cannot inject anything. Two things follow from that:
 * - an `<img>` parses the SVG as strict XML, which the page's HTML parser did
 *   not, so two things the HTML parser forgave are repaired here;
 * - an SVG image loads nothing external, so pictures it links by URL are
 *   embedded here as `data:` URIs. Fonts, stylesheets and `<use>` references
 *   to other files are not (see the README, Upgrading).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';

// What may come before the root element: whitespace, a byte-order mark, the
// XML declaration, comments, processing instructions and a DOCTYPE (with an
// internal subset).
const PROLOG = String.raw`(?:\s|\uFEFF|<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^[>]*(?:\[[\s\S]*?\])?\s*>)*`;
// The root element, plain or with a prefix (`<svg:svg xmlns:svg=…>`).
const ROOT = String.raw`<(?:[\w.-]+:)?svg[\s>/]`;
const SVG_DOCUMENT = new RegExp(`^${PROLOG}${ROOT}`, 'i');
const ROOT_ANYWHERE = new RegExp(ROOT, 'i');

/**
 * Whether a `svg`/`svgPath` value is SVG markup rather than a URL: it starts
 * with `<` and has an `<svg>` element in it, as 1.x took any value containing
 * `<svg` (a URL cannot start with `<`). A URL that merely contains markup,
 * such as an unencoded `data:image/svg+xml,<svg …>`, is a URL.
 */
export function isSvgMarkup(value: string): boolean {
  return /^[\s\uFEFF]*</.test(value) && ROOT_ANYWHERE.test(value);
}

/**
 * Whether fetched text is an SVG document: its root element, after an
 * optional prolog, is `<svg>`. An HTML page (an error page, a login form)
 * that contains an inline icon is not.
 */
export function isSvgDocument(text: string): boolean {
  return SVG_DOCUMENT.test(text);
}

/**
 * The `<svg>` element of markup that has something around it (a wrapper
 * element), as 1.x showed it: the first `<svg>` in the parsed markup. Markup
 * that is already an SVG document, or that does not parse, is returned as it
 * is.
 */
export function svgElementOf(markup: string): string {
  if (isSvgDocument(markup) || typeof DOMParser === 'undefined') return markup;
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  if (doc.getElementsByTagName('parsererror').length > 0) return markup;
  const svg = doc.getElementsByTagNameNS('*', 'svg')[0];
  return svg ? new XMLSerializer().serializeToString(svg) : markup;
}

/**
 * Whether the SVG has a size of its own: an absolute `width` or `height` on
 * its root. One with only a `viewBox` (or percentages) has none as an image,
 * and would fall back to 300×150 or shrink to nothing.
 */
export function hasIntrinsicSize(markup: string): boolean {
  const root = markup.match(/<(?:[\w.-]+:)?svg\b[^>]*>/i);
  if (!root) return true;
  return [...root[0].matchAll(/\s(width|height)\s*=\s*(["'])(.*?)\2/gi)]
    .some(([, , , value]) => /^\s*[\d.]+\s*(px|pt|pc|mm|cm|in|em|ex)?\s*$/i.test(value));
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

  const root = svg.match(/<(?:[\w.-]+:)?svg\b[^>]*>/i);
  if (root) {
    let tag = root[0];
    if (!/\sxmlns\s*=/i.test(tag)) {
      tag = tag.replace(/^<((?:[\w.-]+:)?svg)/i, `<$1 xmlns="${SVG_NS}"`);
    }
    if (/\bxlink:/i.test(svg) && !/\sxmlns:xlink\s*=/i.test(tag)) {
      tag = tag.replace(/^<((?:[\w.-]+:)?svg)/i, `<$1 xmlns:xlink="${XLINK_NS}"`);
    }
    // a function, so `$&`, `$1` … in the tag are not replacement patterns
    svg = svg.replace(root[0], () => tag);
  }
  return svg;
}

/** A `data:` URI of the markup, for `<img src>`. */
export function svgDataUri(markup: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(normalizeSvgMarkup(markup))}`;
}

const IMAGE_TAG = /<image\b[^>]*>/gi;
const HREF = /(\s(?:xlink:)?href\s*=\s*)(["'])(.*?)\2/gi;

function decodeEntities(value: string): string {
  return value
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Whether an `<image>` href needs loading: not a fragment or a `data:` URI. */
function isLinked(href: string): boolean {
  const value = href.trim();
  return value !== '' && !value.startsWith('#') && !/^data:/i.test(value);
}

/** The pictures the markup links by URL, as written in their `href`. */
export function linkedImages(markup: string): string[] {
  const found = new Set<string>();
  for (const tag of markup.match(IMAGE_TAG) ?? []) {
    for (const [, , , href] of tag.matchAll(HREF)) {
      if (isLinked(href)) found.add(href);
    }
  }
  return [...found];
}

async function asDataUri(response: Response): Promise<string> {
  const type = (response.headers.get('content-type') || 'application/octet-stream')
    .split(';')[0].trim();
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return `data:${type};base64,${btoa(binary)}`;
}

/**
 * The markup with every picture it links by URL embedded as a `data:` URI,
 * resolved against `base` (the SVG file's URL, or the page's for markup). A
 * picture that cannot be fetched -- another origin without CORS, a 404 -- is
 * left as it was, and the image shows without it.
 */
export async function embedLinkedImages(
  markup: string, base: string, signal?: AbortSignal,
): Promise<string> {
  const hrefs = linkedImages(markup);
  if (hrefs.length === 0) return markup;

  const embedded = new Map<string, string>();
  await Promise.all(hrefs.map(async (href) => {
    try {
      const response = await fetch(new URL(decodeEntities(href), base).href, { signal });
      if (response.ok) embedded.set(href, await asDataUri(response));
    } catch (error) {
      if (signal?.aborted) throw error;
    }
  }));

  return markup.replace(IMAGE_TAG, (tag) => tag.replace(
    HREF,
    (whole, prefix: string, quote: string, href: string) => {
      const uri = embedded.get(href);
      return uri ? `${prefix}${quote}${uri}${quote}` : whole;
    },
  ));
}

/** What `<img>` shows, and whether the SVG has a size of its own. */
export interface SvgImage {
  src: string;
  sized: boolean;
}

function pageUrl(): string {
  return typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
}

/**
 * The image source for markup: a `data:` URI. Synchronous when nothing needs
 * fetching, so markup shows on the first render; null when it links pictures,
 * which `svgMarkupSourceAsync` fetches first.
 */
export function svgMarkupSource(value: string): SvgImage | null {
  const markup = svgElementOf(value);
  return linkedImages(markup).length === 0
    ? { src: svgDataUri(markup), sized: hasIntrinsicSize(markup) }
    : null;
}

/** The image source for markup that links pictures: they are embedded first. */
export async function svgMarkupSourceAsync(
  value: string, signal?: AbortSignal,
): Promise<SvgImage> {
  const markup = svgElementOf(value);
  return {
    src: svgDataUri(await embedLinkedImages(markup, pageUrl(), signal)),
    sized: hasIntrinsicSize(markup),
  };
}

/**
 * The image source for a URL. The file is fetched; if it needs no repair and
 * links no pictures, the URL itself is used, so a page whose Content Security
 * Policy allows only its own images (`img-src 'self'`) still shows it.
 * Otherwise it is shown as a repaired `data:` URI. If it cannot be fetched or
 * is not SVG, the URL itself is used and the browser loads it.
 */
export async function svgUrlSource(url: string, signal?: AbortSignal): Promise<SvgImage> {
  // not fetched or not SVG: the browser loads it and gives it its size
  const asIs = { src: url, sized: true };
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return asIs;
    const text = await response.text();
    if (!isSvgDocument(text)) return asIs;
    const sized = hasIntrinsicSize(text);
    const base = new URL(response.url || url, pageUrl()).href;
    const embedded = await embedLinkedImages(text, base, signal);
    if (embedded === text && normalizeSvgMarkup(text) === text) return { src: url, sized };
    return { src: svgDataUri(embedded), sized };
  } catch (error) {
    if (signal?.aborted) throw error;
    return asIs;
  }
}
