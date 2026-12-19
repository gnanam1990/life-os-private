# Life OS landing page

A static page about Life OS. Plain Vite and TypeScript, no framework, about 2 kB of
JavaScript (gzip). It shares the design tokens and fonts of the web app through
`apps/web/src/styles/tokens.css`.

It is not deployed anywhere. Publishing waits for the owner's yes.

## Preview it

```sh
export DO_NOT_TRACK=1
pnpm --filter @lifeos/app-landing build
pnpm --filter @lifeos/app-landing preview   # http://127.0.0.1:5191
```

For editing with hot reload: `pnpm --filter @lifeos/app-landing dev` (http://127.0.0.1:5190).

`pnpm verify` runs the build as its `build:landing` step. The build fails if the page's
JavaScript passes 120 kB or its CSS passes 40 kB, gzip (`check-budget.mjs`).

## Where the pictures come from

- Every product picture in `src/shots/` is a screenshot of the running app, taken on
  19 December 2026 on the owner's laptop (Windows 11, RTX 4080 Laptop GPU, Ollama with
  `gemma4:e4b`). The case, budget and decision were typed into the app for this page; no
  personal data is in them. Desktop shots are 2880 x 1800, phone shots are the web app at
  390 px wide. They were cropped and converted to AVIF and WebP with ffmpeg; nothing was
  painted over or edited.
- `public/og.jpg` is the logo, the headline and a crop of the same desktop case screenshot,
  laid out at 1200 x 630 and rendered in a browser.
- The logo (the LO mark in the header, footer and `public/favicon.svg`) is the owner's chosen
  mark, made with Higgsfield.
- `public/film/lock.*` is a short abstract film of a lock, made with Higgsfield
  (`seedance_2_6`, one 5 s clip, turned into a 10 s loop). It is decoration in the privacy
  section, marked as such for screen readers, and never shown as the product. It does not
  play when the visitor prefers reduced motion; the poster frame shows instead.
- Icons are Phosphor (MIT), regular weight, in `public/icons.svg`.

## Where the numbers come from

| On the page | Source |
| --- | --- |
| 632 ms masked read | the run recorded on this page, `gemma4:e4b`, warm model |
| 5 of 5 valid screens, `gemma4:12b` | `docs/LOCAL-MODELS.md` |
| 124 tok/s, `gemma4:e4b` | `docs/LOCAL-MODELS.md` |
| 1,123 tests | `pnpm test` on this branch, 19 December 2026 |
| Platform status | `docs/PROVEN.md` and `STATUS.md` |

Update a number here and on the page together, or not at all.

## Motion

Entrance reveals, a sticky walkthrough frame, scroll-linked depth where the browser
supports `animation-timeline`, pointer tilt on screenshot cards, count-up figures. All of it
animates only `transform` and `opacity`, and all of it is off when the visitor prefers
reduced motion. A test in `src/__tests__/page.test.ts` holds both rules.

## Deploying later

The build output in `dist/` is a plain static folder with relative paths, so any static
host can serve it. Before a public deploy:

1. Change `og:image` and `twitter:image` in `index.html` to absolute URLs on the real domain.
2. Point the GitHub links at a public repository, or keep the "private" note.
3. Turn the "coming soon" download button into a link only once a signed release exists.
