# @complat/react-svg-file-zoom-pan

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
| `onTransformChange` | `(t) => void` | | the view after the user zooms or pans |
| `transformChangeDelay` | number | `250` | debounce for `onTransformChange`, ms |
| `resetButton` | boolean | `false` | show a button that resets the view |
| `alt`, `className`, `style` | | | passed to the image / the panel |

### Keeping the view

`onTransformChange` reports `{ scale, x, y }`: `scale` is the zoom factor and
`x`/`y` are offsets as fractions of the panel's width and height, so a stored
view fits a panel of another size. Pass it back as `initialTransform`.

A new `svg` or `svgPath` keeps the current view. To start over, give the
component a new React `key`.

## Develop

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm smoke:react17   # the built package on React 17
pnpm build
```

Releases: publishing a GitHub release publishes to npm. A prerelease goes to
the `next` tag.

## License

[MIT](./LICENSE)
