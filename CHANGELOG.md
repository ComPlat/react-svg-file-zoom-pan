# Changelog

## 2.0.0

Rebuilt on [`react-zoom-pan-pinch`](https://github.com/BetterTyped/react-zoom-pan-pinch).
The component and its props (`svg`, `svgPath`, `duration`, `resize`) are the
same, so most users only bump the version.

### Upgrading

- **React 17, 18 or 19** (peer). 1.x required React 17 exactly.
- **The SVG is shown as an `<img>`**, not inserted into the page. Scripts,
  event handlers and `<foreignObject>` content inside an SVG can no longer
  run. CSS on the page no longer reaches into the SVG. In exchange:
  - a page whose Content Security Policy has an `img-src` directive must
    allow `data:` for markup, and for files that need repair or link
    pictures. A file that needs neither is shown from its own URL. 1.x needed
    no `img-src` at all.
  - fonts and stylesheets an SVG loads by URL, and `<use>` references into
    other files, are not loaded; pictures linked by URL are embedded, if the
    page can fetch them. In 1.x the page loaded all of these (resolving
    relative links against the page, not the SVG file).
- **`onTransformChange` reports the user's changes only**: once the view comes
  to rest after a zoom, pan, pinch or reset, and only if the view changed.
- **A URL is fetched with `fetch`**, as 1.x did with `d3.xml`. If it cannot be
  fetched (e.g. CORS), the browser loads it as an image instead of the
  component showing nothing.
- **No d3.** 1.x bundled a second d3, whose duplicate `d3-selection` crashed
  double-click reset in hosts with their own d3 (chemotion#754).
- The unscoped `react-svg-file-zoom-pan` package (0.1.x) is replaced by this
  one: import `@complat/react-svg-file-zoom-pan`.
- ESM and CommonJS builds with types, behind an `exports` map.
- **Deep imports into `dist/` are gone.** 1.x shipped `dist/components/*.js`,
  and chemotion_ELN's `package_postinstall.sh` rewrites the `d3` import in
  `dist/components/zoomable.js` and `dist/components/svg_wrapper.js`. Those
  files do not exist in 2.0 (and the `exports` map blocks deep paths), so a
  host doing this must drop those two entries in the same upgrade. The
  rewrite is not needed any more: 2.0 has no d3.

### Added

- `initialTransform` and `onTransformChange` (debounced by
  `transformChangeDelay`, 250 ms): the view as `{ scale, x, y }`, with `x`/`y`
  as fractions of the panel size, so it can be saved and restored. A new
  `svg`/`svgPath` keeps the view; give the component a new `key` to reset it.
- `resetButton`, `alt`, `className`, `style`.
- Pinch zoom on touch screens.

### Fixed

- Lowercase gradient tags (`lineargradient`) are repaired for strict parsing
  without the 1.x blanket `gradient` → `Gradient` rewrite, which broke
  `gradientUnits` and `gradientTransform`.
- Markup without the SVG namespace is shown.
- A new `svg`/`svgPath` no longer destroys and redraws the view.

### Project

- A demo page (`pnpm demo`), published with a coverage badge to GitHub Pages
  by the new Pages workflow (#36, #10).
- The README opens with badges: npm, tests, coverage, React range, license (#9).

### Internal

TypeScript, pnpm, tsup, Vitest, ESLint 9. Tests run on React 18; the built
package is smoke-tested on React 17 (`pnpm smoke:react17`), as CommonJS and
as an ES module. The build uses the classic JSX runtime: React 17 has no
`exports` map, so webpack 5 and Node cannot resolve `react/jsx-runtime` from
an ES module. Create React App, Storybook, Enzyme, Nightwatch and Babel are
gone.
