// Runs after `vite build`: renders the landing page to HTML and puts it inside
// #root in dist/index.html, so the full page is there without JavaScript. The
// wallet app stays client-side: every other route is a #hash of this same file,
// and public/theme-init.js hides the landing page on those before first paint.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const root = fileURLToPath(new URL('..', import.meta.url));
const outDir = join(root, 'node_modules/.prerender');
const SLOT = '<div id="root"></div>';

// The wallet connector only runs in a browser and the landing page never uses it
// while rendering, so the build-time copy gets an empty stand-in.
const browserOnly = {
  name: 'pacta-browser-only',
  enforce: 'pre',
  resolveId: (id) => (id.startsWith('@creit.tech/stellar-wallets-kit') ? '\0browser-only' : null),
  load: (id) => (id === '\0browser-only' ? { code: 'export default {}', syntheticNamedExports: true } : null),
};

await build({
  root,
  configFile: false,
  logLevel: 'warn',
  plugins: [browserOnly, react()],
  define: { global: 'globalThis' },
  resolve: { alias: { pacta: fileURLToPath(new URL('../../packages/pacta/dist/index.js', import.meta.url)) } },
  build: { ssr: 'src/entry-prerender.tsx', outDir, emptyOutDir: true, copyPublicDir: false, minify: false },
});

const { render } = await import(pathToFileURL(join(outDir, 'entry-prerender.js')).href);
const html = render();

// A page missing a section must fail the build, not go live half empty.
const REQUIRED = ['top', 'flow', 'pacts', 'features', 'trust', 'how', 'fees', 'instaward', 'team', 'faq'];
const missing = REQUIRED.filter((id) => !html.includes(`id="${id}"`));
if (missing.length) throw new Error(`prerender: missing sections: ${missing.join(', ')}`);

const file = join(root, 'dist/index.html');
const page = readFileSync(file, 'utf8');
if (page.split(SLOT).length !== 2) throw new Error(`prerender: expected exactly one ${SLOT} in dist/index.html`);
writeFileSync(file, page.replace(SLOT, () => `<div id="root" data-prerendered>${html}</div>`));
rmSync(outDir, { recursive: true, force: true });
console.log(`prerendered the landing page: ${Math.round(html.length / 1024)} KB of HTML, ${REQUIRED.length} sections`);
process.exit(0);
