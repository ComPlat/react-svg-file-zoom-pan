# @complat/react-svg-file-zoom-pan

[![npm](https://img.shields.io/npm/v/@complat/react-svg-file-zoom-pan)](https://www.npmjs.com/package/@complat/react-svg-file-zoom-pan)
[![Test](https://github.com/ComPlat/react-svg-file-zoom-pan/actions/workflows/test.yml/badge.svg)](https://github.com/ComPlat/react-svg-file-zoom-pan/actions/workflows/test.yml)
[![coverage](https://img.shields.io/endpoint?url=https://complat.github.io/react-svg-file-zoom-pan/coverage.json)](https://github.com/ComPlat/react-svg-file-zoom-pan/actions/workflows/pages.yml)
[![React 17 | 18 | 19](https://img.shields.io/badge/react-17%20%7C%2018%20%7C%2019-61dafb)](#install)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](./LICENSE)

**[Live demo](https://complat.github.io/react-svg-file-zoom-pan/)**

Shows an SVG, given as markup or as a URL, in a panel the user can zoom (wheel,
pinch) and pan (drag). Double-click returns to the start view.

Built on [`react-zoom-pan-pinch`](https://github.com/BetterTyped/react-zoom-pan-pinch).
The SVG is shown as an `<img>`, so nothing inside it can run in the page.

## Install

```sh
pnpm add @complat/react-svg-file-zoom-pan
```

React 17, 18 or 19.

## Use

```jsx
import SvgFileZoomPan from '@complat/react-svg-file-zoom-pan';

<div style={{ height: 300 }}>
  <SvgFileZoomPan svg={svgMarkup} resize />
</div>

<SvgFileZoomPan svgPath="/images/reactions/abc.svg" resize />
```

The component fills its parent; give the parent a height.

| prop | type | default | |
|---|---|---|---|
| `svg` | string | | SVG markup. A string that is not markup is taken as a URL |
| `svgPath` | string | | URL of an SVG file (a `data:` URI works too) |
| `resize` | boolean | `false` | fit the SVG into the panel, keeping its aspect ratio |
| `duration` | number | `300` | ms of the animation back to the start view |
| `initialTransform` | `{ scale, x, y }` | | the view to open with |
| `onTransformChange` | `(t) => void` | | the view after the user zooms, pans or resets it |
| `transformChangeDelay` | number | `250` | debounce for `onTransformChange`, ms |
| `resetButton` | boolean | `false` | show a button that resets the view |
| `alt`, `className`, `style` | | | passed to the image / the panel |

### Keeping the view

`onTransformChange` reports `{ scale, x, y }`: `scale` is the zoom factor and
`x`/`y` are offsets as fractions of the panel's width and height, so a stored
view fits a panel of another size. Pass it back as `initialTransform`.

It is called once the view comes to rest after a gesture (inertia and
animations included), and only if the view changed. Opening at
`initialTransform`, loading the SVG and resizing the panel do not call it. A
panel that opens with no size (a hidden tab) restores the pan once it gets one.

A new `svg` or `svgPath` keeps the current view. To start over, give the
component a new React `key`.

### How the SVG is shown

As an `<img>`, so nothing in the SVG can run in the page. That has two
consequences:

- **Content Security Policy.** Markup, and a file that needed repair or links
  pictures, is shown as a `data:` URI: a page with an `img-src` directive must
  allow `data:`. A file that needs neither is shown from its own URL.
- **Size.** An SVG with only a `viewBox` (no `width`/`height` of its own)
  fills the panel, with or without `resize`.
- **Linked resources.** An SVG image loads nothing external. Pictures linked
  by URL (`<image href="…">`) are fetched and embedded; one the page cannot
  fetch (another origin without CORS) is left out. Fonts and stylesheets
  loaded by URL, and `<use>` references into other files, are not loaded:
  embed them in the SVG.

## Develop

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm smoke:react17   # the built package on React 17
pnpm build
pnpm demo            # the demo page (demo/), with hot reload
pnpm coverage        # tests with a coverage report
```

On every push to `master`, the Pages workflow publishes the demo and the
coverage badge's data to GitHub Pages. It needs Settings → Pages → Source set
to "GitHub Actions" once.

Releases: publishing a GitHub release publishes to npm. A prerelease goes to
the `next` tag.

## License

[MIT](./LICENSE)
