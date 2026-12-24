import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

/** Tells the browser about the 3D files early, at low priority, so they download while the first screen is being drawn. */
const early3d = {
  name: 'early-3d',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const root = fileURLToPath(dir);
      const astroDir = path.join(root, '_astro');
      if (!fs.existsSync(astroDir)) return;
      const files = fs.readdirSync(astroDir);
      const links = files.filter((f) => /^(stage|pastry)\..*\.js$/.test(f)).map((f) => `<link rel="modulepreload" href="/_astro/${f}" fetchpriority="low">`).join('');
      for (const page of ['index.html', 'en/index.html']) {
        const file = path.join(root, page);
        if (!fs.existsSync(file)) continue;
        fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('</head>', links + '</head>'));
      }
    },
  },
};

// Change `site` to the real address before going live. It is used for links that search engines and social apps read.
export default defineConfig({
  site: 'https://cinnamon-dream.example',
  output: 'static',
  trailingSlash: 'always',
  integrations: [early3d],
  build: { inlineStylesheets: 'always', format: 'directory' },
  vite: { build: { chunkSizeWarningLimit: 900, target: ['safari15', 'chrome90', 'firefox90'], cssTarget: ['safari15', 'chrome90'] } },
});
