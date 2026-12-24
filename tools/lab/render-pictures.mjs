// Draws the still pictures of every roll (used in lists, on /menu/ and when 3D is not available).
// Run `npx vite --config tools/lab/vite.config.mjs`, then `node tools/lab/render-pictures.mjs`. Needs playwright and sharp.
import fs from 'node:fs'; import { createRequire } from 'node:module';
const require = createRequire(process.env.NODE_TOOLS ?? import.meta.url);
const { chromium } = require('playwright'), sharp = require('sharp');
const out = new URL('../../public/img/rolls/', import.meta.url).pathname; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto('http://localhost:5199/?size=1100&clear&elev=26'); await p.waitForFunction(() => document.title === 'done', null, { timeout: 180000 });
const shots = await p.evaluate(() => window.shots);
for (const [id, url] of Object.entries(shots)) {
  const im = sharp(await sharp(Buffer.from(url.split(',')[1], 'base64')).trim({ threshold: 2 }).toBuffer());
  await im.clone().resize({ width: 760 }).webp({ quality: 84 }).toFile(out + id + '.webp');
  await im.clone().resize({ width: 176 }).webp({ quality: 82 }).toFile(out + id + '-s.webp');
}
await b.close();
