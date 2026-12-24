# Cinnamon Dream Bakery, website proposal

A fast static website (Astro + TypeScript) with a 3D cinnamon roll drawn by code (Three.js). Slovak and English.

| Address | What it is |
|---|---|
| `/` and `/en/` | Main page: chalk intro, glaze picker, story, 3D box, colouring sheet, visit |
| `/menu/` and `/en/menu/` | Plain, very light menu. Good for a QR code in the shop |

## Run it

Needs Node 22.23.4 or newer (`node -v` shows yours).

    npm install
    npm run dev       # opens on http://localhost:4321
    npm run build     # finished website goes to dist/

`npm install` may show security warnings about `svgo`, `css-what` or `domutils`. They are used only while building, never sent to visitors. Do not run `npm audit fix --force`: it swaps Astro for an older version. A normal Astro update will clear them.

## Put it online

**Vercel:** push this folder to GitHub, choose *Add New Project*, pick the repository, press *Deploy*. Vercel recognises Astro by itself.
**Cloudflare Pages:** connect the repository with build command `npm run build` and output folder `dist`, or upload the ready `dist` folder.

## Change things

| What | Where |
|---|---|
| Prices, flavours, how each roll looks | `src/content/flavours.ts` |
| Hours, holiday closures, phone, links, ratings | `src/content/site.ts` |
| All text in both languages | `src/content/words.ts` |
| Colours, fonts, layout | `src/styles/site.css` |
| Shop photos | `public/img/shop/` (keep the file names) |
| Logo in the header and on the box | `public/img/logo.webp` (square, see-through corners) |
| The 3D roll and the box | `src/three/` |

After changing how a roll looks, refresh its still pictures with `tools/lab/render-pictures.mjs` (instructions inside).

## Screen sizes and speed

Checked at 17 sizes, from a 320 px phone to a 2560 px monitor, upright and sideways.

- There are three layouts: one column (phones and upright tablets), sideways phone, and two columns (sideways tablets and computers). The rules are in `src/styles/site.css`. The same two conditions are repeated in `src/scripts/store.ts` (`isStacked`, `isSideways`), so change both together.
- The 3D files load after the text. A weak phone gets a lighter picture by itself. A device without 3D, or with data saving on, gets still pictures instead.
- Fonts in `src/fonts` contain only Slovak and English letters. For another language, add its letters first.
- `vercel.json` and `public/_headers` tell Vercel and Cloudflare to keep files in the visitor's browser, so a second visit opens almost at once.

## Before it goes public

The site is in proposal mode: it asks Google not to list it. Before switching that off:

1. Get the owner's written approval, the official logo file and original photos. The logo (`public/img/logo.webp`) and the shop photos here were cut from Instagram screenshots.
2. Confirm shop prices (these are from Wolt), the drinks list, box sizes (4, 6 and 9 are a suggestion) and allergens, which a food menu has to state.
3. Check the texts with the owner and a native Slovak speaker. The flavour descriptions were written for this proposal.
4. Update the holiday closure in `src/content/site.ts`.
5. Set the real address in `astro.config.mjs`, then `demo: false` in `src/content/site.ts`.
