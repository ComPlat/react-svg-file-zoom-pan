// Renders the built package with React 17, in a fresh install of its own, so
// Node resolves one React: the version the ELN runs.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dir = mkdtempSync(join(tmpdir(), 'svg-zoom-pan-react17-'));

try {
  const tarball = execFileSync('pnpm', ['pack', '--pack-destination', dir], { cwd: root })
    .toString().trim().split('\n').pop();
  writeFileSync(join(dir, 'package.json'), JSON.stringify({
    name: 'smoke', private: true, type: 'module',
    dependencies: {
      '@complat/react-svg-file-zoom-pan': `file:${tarball}`,
      react: '17.0.2', 'react-dom': '17.0.2', jsdom: '*',
    },
  }));
  execFileSync('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: dir, stdio: 'inherit' });
  writeFileSync(join(dir, 'smoke.cjs'), `
    const { JSDOM } = require('jsdom');
    const dom = new JSDOM('<!doctype html><div id="root"></div>');
    Object.assign(global, { window: dom.window, document: dom.window.document,
      HTMLElement: dom.window.HTMLElement,
      getComputedStyle: dom.window.getComputedStyle });
    const React = require('react');
    const ReactDOM = require('react-dom');
    const { act } = require('react-dom/test-utils');
    const SvgFileZoomPan = require('@complat/react-svg-file-zoom-pan').default;
    if (React.version.split('.')[0] !== '17') throw new Error('not React 17: ' + React.version);
    const root = document.getElementById('root');
    act(() => {
      ReactDOM.render(React.createElement(SvgFileZoomPan, {
        svg: '<svg><circle r="1"/></svg>', resize: true, resetButton: true,
        initialTransform: { scale: 2, x: 0, y: 0 },
      }), root);
    });
    const img = root.querySelector('img');
    if (!img || !img.src.startsWith('data:image/svg+xml')) throw new Error('no <img> with a data URI');
    if (root.querySelector('svg circle')) throw new Error('SVG was inserted inline');
    if (!root.querySelector('[aria-label="Reset zoom"]')) throw new Error('no reset button');
    act(() => { ReactDOM.unmountComponentAtNode(root); });
    console.log('React ' + React.version + ': renders, shows an <img>, unmounts');
    // jsdom and the zoom library's animation timers can keep the loop alive
    dom.window.close();
    process.exit(0);
  `);
  execFileSync('node', ['smoke.cjs'], { cwd: dir, stdio: 'inherit', timeout: 60_000 });
  // The ES module build, as a bundler that follows `import` loads it. Node's
  // ESM loader resolves bare specifiers as strictly as webpack 5 does in a
  // `"type": "module"` package: an import React 17 cannot serve (such as
  // `react/jsx-runtime`, which it has no `exports` map for) fails here.
  writeFileSync(join(dir, 'smoke-esm.mjs'), `
    const mod = await import('@complat/react-svg-file-zoom-pan');
    if (typeof mod.default !== 'function') throw new Error('no default export in the ESM build');
    console.log('React 17: the ES module build imports');
  `);
  execFileSync('node', ['smoke-esm.mjs'], { cwd: dir, stdio: 'inherit', timeout: 60_000 });
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}
