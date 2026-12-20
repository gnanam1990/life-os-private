# Life OS landing page

A static page about Life OS. Plain Vite and TypeScript, no framework, a few kB of
JavaScript (gzip). It shares the design tokens and fonts of the web app through
`apps/web/src/styles/tokens.css`.

It is deployed on GitHub Pages at https://gnanam1990.github.io/life-os/, served from the `gh-pages` branch.

## Preview it

```sh
export DO_NOT_TRACK=1
pnpm --filter @lifeos/app-landing build
pnpm --filter @lifeos/app-landing preview   # http://127.0.0.1:5191
```

For editing with hot reload: `pnpm --filter @lifeos/app-landing dev` (http://127.0.0.1:5190).

`pnpm verify` runs the build as its `build:landing` step. The build fails if the page's
JavaScript passes 120 kB or its CSS passes 40 kB, gzip (`check-budget.mjs`).

## Download buttons

Every download button comes from one file, `src/downloads.json`: the version, the release
tag, and for Windows, macOS and Android the asset name, the system it needs, its size and
its SHA-256. At build time `vite.config.ts` fills each `{{dl.*}}` marker in `index.html`
from it, so the shipped page has plain links that work without JavaScript. An unknown
marker fails the build.

Buttons point at `https://github.com/gnanam1990/life-os/releases/download/<tag>/<asset>`.
They work for visitors only once the repository is public and the release is published.

To refresh sizes and checksums after a build, from the repository root:

```sh
node tools/release/stage-assets.mjs windows=<setup.exe> android=<app.apk> macos=<app.dmg>
```

It copies each file into `dist-release/` under its fixed asset name, writes the size and
SHA-256 into `src/downloads.json`, and writes `dist-release/SHA256SUMS`. A size shows on
the button once it is recorded; until then the button shows the version only.

The card for the visitor's own system (from the user agent, never stored or sent) gets the
primary button and a "Your device" note. iPhone shows "Coming soon" with no button.

## Look

- One accent, an indigo taken from the product's information hue (`--lp-accent`, light and
  dark values in `src/styles.css`). It is used only for the live dot, the eyebrow rules, the
  walkthrough rail and progress, feature icons, the "Your device" note, the luminous border
  a card shows under the pointer, and the light in the hero field. Buttons and text stay ink.
- Depth: cards have a 1px top light, a soft resting shadow, and on hover a lift, a deeper
  shadow and a fine accent border that follows the pointer. The shadow and the border are
  pseudo-elements that change only their opacity.
- Spacing: one scale (4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96). Every section has the same
  space above and below (`--lp-section-y`), every heading the same gap to its content
  (`--lp-head-gap`), every grid the same gap (`--lp-gap`) and every card the same inner
  padding (`--lp-pad`).

References looked at on Mobbin (read-only) for this pass:

- Linear, home hero and the method page hero: calm dark field, product as the hero image.
- Craft, "Get Craft" section: platform rows with one clear button each.
- Hermes Agent, download cards: the system requirement in small mono type above each button.
- Pitch and Figma, download pages: one card per platform.
- Akai, hero: a quiet animated field with mono metadata.

## Motion

Everything moves only `transform` and `opacity`, and everything is off when the visitor
prefers reduced motion. A test in `src/__tests__/page.test.ts` holds both rules.

- Hero: the headline rises in order; the app window rises on a spring; three real cards
  from the same run land one after another, each with one pass of light; behind them a
  hairline grid, two slow drifting lights and a scan that lights the grid lines just above
  the app window every nine seconds.
- Springs: transforms use a damped spring written as a CSS `linear()` curve (about 1%
  overshoot); opacity uses the token ease-out.
- Scroll: sections reveal once; the walkthrough's steps run along a rail that fills as you
  read, with a node per step, beside a sticky frame that swaps screenshots; the lifted hero
  cards drift at their own pace where `animation-timeline` is supported.
- Pointer: screenshot cards tilt slightly; cards lift and show the luminous border.

## Where the pictures come from

- Every product picture in `src/shots/` is a screenshot of the running app on the owner's
  laptop (Windows 11, RTX 4080 Laptop GPU, Ollama with `gemma4:e4b`). The case, budget and
  decision were typed into the app for this page; no personal data is in them. They were
  taken on 19 December 2026 from `main` at f5292ee (the polished app with the LO mark) in a fresh
  data folder: desktop shots at 1440 x 900 and 2x, phone shots at 390 x 844 and 3x, and the
  receipt page at 1060 px wide. They were cropped and converted to AVIF and WebP with ffmpeg;
  nothing was painted over or edited.
- The receipt shows two calls from a second workspace set to "your own model endpoint": the
  case message, masked, sent to `gemma4:e4b` on the same laptop. Both calls returned Ok. The
  thread still marked "Reading your message" as Failed because the model's answer did not
  pass the app's check, so the app fell back to asking "Which one do you mean?"
- `public/og.jpg` is the logo, the headline and a crop of the desktop case screenshot,
  laid out at 1200 x 630 and rendered in a browser.
- The LO mark in the header, the closing card, the footer and `public/favicon.svg` is the
  owner's chosen logo.
- `public/film/lock.*` is a short abstract film of a lock, made with Higgsfield
  (`seedance_2_6`, one 5 s clip, turned into a 10 s loop). It is decoration in the privacy
  section, marked as such for screen readers, and never shown as the product. It does not
  play when the visitor prefers reduced motion; the poster frame shows instead. The hero
  field is CSS, not a generated picture.
- Icons are Phosphor (MIT), regular weight, in `public/icons.svg`.

## Where the numbers come from

| On the page | Source |
| --- | --- |
| 768 ms masked call | the receipt in the screenshots: two calls to `gemma4:e4b`, 1,025 ms first and 768 ms second |
| 5 of 5 valid screens, `gemma4:12b` | `docs/LOCAL-MODELS.md` |
| 124 tok/s, `gemma4:e4b` | `docs/LOCAL-MODELS.md` |
| 1,221 tests | `pnpm test`, 19 December 2026 |
| Version, sizes, checksums | `src/downloads.json`, written by `tools/release/stage-assets.mjs` |
| Platform details in the questions | `docs/RELEASE.md`, `docs/PROVEN.md` and `STATUS.md` |

Update a number here and on the page together, or not at all.

## Deploying later

The build output in `dist/` is a plain static folder with relative paths, so any static
host can serve it. Before a public deploy:

1. Change `og:image` to an absolute URL on the real domain.
2. Make the repository public and publish the release, or the download buttons and the
   GitHub links lead to a 404 for visitors.
3. Upload the macOS `.dmg` under the asset name in `src/downloads.json`, then record its size
   and checksum with `stage-assets.mjs`.
