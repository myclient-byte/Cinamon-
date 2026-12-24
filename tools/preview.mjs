// Packs the built home page into one file, preview.html, that opens anywhere without a server.
// Run after `npm run build`:  node tools/preview.mjs
import fs from 'node:fs'; import path from 'node:path'; import { build } from 'vite';
const root = path.resolve(import.meta.dirname, '..'), dist = path.join(root, 'dist');
const type = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const data = (u) => { const f = path.join(dist, u); return `data:${type[path.extname(f)]};base64,${fs.readFileSync(f).toString('base64')}`; };
const out = await build({ configFile: false, root, logLevel: 'error', build: { write: false, minify: true, rollupOptions: { input: path.join(root, 'src/scripts/home.ts'), output: { codeSplitting: false, format: 'es' } } } });
const js = (Array.isArray(out) ? out[0] : out).output.find((o) => o.type === 'chunk').code.replaceAll('</script', '<\\/script').replaceAll('/img/logo.webp', data('/img/logo.webp'));
let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
// the page carries its own styles; only the files they point to still have to be packed
html = html.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => `<style>${css.replace(/url\((['"]?)(\/[^)'"]+)\1\)/g, (_, q, u) => `url("${data(u)}")`)}</style>`);
html = html.replace(/<link rel="(modulepreload|preload|icon|canonical|alternate)"[^>]*>/g, '').replace(/<meta property="og:[^>]*>/g, '')
  .replace(/<script type="module"[^>]*><\/script>|<script type="module"[^>]*>[\s\S]*?<\/script>/g, '')
  .replace(/src="(\/img\/[^"]+)"/g, (_, u) => `src="${data(u)}"`)
  .replace(/<a [^>]*data-menu[^>]*>[^<]*<\/a>/, '').replace('class="mark" href="/"', 'class="mark" href="#obsah"')
  .replace('</body>', () => `<script type="module">${js}</script></body>`);
fs.writeFileSync(path.join(root, 'preview.html'), html);
console.log('preview.html', Math.round(html.length / 1024), 'KB');
