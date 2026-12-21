/// <reference types="vite/client" />
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';

import SvgFileZoomPan, { type ZoomPanTransform } from '../src';

// SVG markup, with the lowercase gradient names some generators write. The
// component repairs them, so the gradient shows.
const markup = `<svg viewBox="0 0 200 120" width="200" height="120">
  <defs>
    <lineargradient id="g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#1e88e5"/><stop offset="1" stop-color="#43a047"/>
    </lineargradient>
  </defs>
  <rect x="10" y="10" width="180" height="70" rx="8" fill="url(#g)"/>
  <text x="100" y="105" font-family="sans-serif" font-size="14" text-anchor="middle">markup with a gradient</text>
</svg>`;

// An SVG with a script and an event handler. Shown as an <img>, neither runs.
const unsafe = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120" width="200" height="120"
  onload="document.title='onload ran'">
  <script>document.title = 'script ran';</script>
  <rect x="10" y="10" width="180" height="70" rx="8" fill="#e53935"/>
  <text x="100" y="105" font-family="sans-serif" font-size="14" text-anchor="middle">script inside: inert</text>
</svg>`;

function Demo() {
  const [view, setView] = useState<ZoomPanTransform | null>(null);

  return (
    <>
      <h1>@complat/react-svg-file-zoom-pan</h1>
      <p>Wheel or pinch to zoom, drag to pan, double-click to reset.</p>
      <div className="grid">
        <section>
          <h2>Markup</h2>
          <p><code>svg=&#123;markup&#125; resize resetButton</code></p>
          <div className="panel">
            <SvgFileZoomPan svg={markup} resize resetButton onTransformChange={setView} />
          </div>
          <pre>{view ? JSON.stringify(view) : 'zoom or pan to see onTransformChange'}</pre>
        </section>
        <section>
          <h2>A file by URL</h2>
          <p><code>svgPath="benzene.svg" resize</code></p>
          <div className="panel">
            <SvgFileZoomPan svgPath={`${import.meta.env.BASE_URL}benzene.svg`} resize />
          </div>
        </section>
        <section>
          <h2>Scripts do not run</h2>
          <p>The tab title stays unchanged.</p>
          <div className="panel">
            <SvgFileZoomPan svg={unsafe} resize />
          </div>
        </section>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
