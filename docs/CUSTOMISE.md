# Customising the look of Life OS

Everything visual comes from one token file and one component kit. Change a token and every screen, the desktop app and the phone apps follow. This page lists what to edit and how to check the result.

| What | Where |
|---|---|
| Colours, fonts, type sizes, radius, shadows, motion, widths | `apps/web/src/styles/tokens.css` |
| Components (buttons, cards, labels, dialogs, tables, envelope…) | `apps/web/src/components/ui/` |
| App frame (sidebar, rail, tab bar, top bar, page header, theme) | `apps/web/src/components/app-shell/` |
| Nav items and the screen list | `apps/web/src/app.tsx` (`NAV`, `SECONDARY_NAV`, `PHONE_TABS`). Being replaced by the conversation list and the Library group (`docs/DECISIONS.md` D-chat-nav, `docs/design/CHAT-UI.md`) |
| Design rules and why | `docs/design/DIRECTION.md`; visual references in `docs/design/references.md` |
| Live preview of every component | `http://localhost:5173/__gallery` while `pnpm dev` runs (development builds only) |

## See your change

1. `pnpm dev` (see `docs/LOCAL-CI.md` for the `DATA_DIR` it needs).
2. Open `http://localhost:5173/__gallery`. Each component shows in light and dark side by side. Use the Theme control in the sidebar (or More on a phone) to switch the page theme for dialogs, sheets and menus.
3. Resize the window to 375, 768 and 1440 wide. Below 768 the tab bar replaces the sidebar; from 768 to 1439 the sidebar is an 80px rail; from 1440 it is 240 wide with words.
4. Run `pnpm verify` before you commit. It runs lint, types, every test (including contrast and the anti-slop rules below), the no-sample scan, both builds and the end-to-end run.

## Colours

Open `tokens.css`. There are two blocks: `:root, [data-theme='light']` and `[data-theme='dark']`. Each colour is a `--lo-*` variable; Tailwind classes are generated from them in the `@theme inline` block further down, so `--lo-card` becomes `bg-card`, `--lo-ink-2` becomes `text-ink-2`, and so on.

- **Change a colour:** edit its value in both blocks. Keep text colours opaque (no alpha) so they keep their contrast on every surface.
- **The 60/30/10 split:** surfaces (`page`, `card`, `raised`, `muted`, `chip`) are the 60, ink (`ink`, `ink-2`, `ink-3`, primary button) the 30, and status colours (`success`, `danger`, `alert`, `info`, `purple`, `pink`) the 10. Status colours go on icons and envelope bars only, never on words.
- **Contrast is tested.** `components/ui/__tests__/design-rules.test.ts` recomputes every text pair from `tokens.css` (4.5:1 for text, 3:1 for icons). If your new colour fails, the test prints which pair and its ratio.
- **Add a colour:** add `--lo-name` to both theme blocks, then `--color-name: var(--lo-name);` in `@theme inline`. Use it as `bg-name` or `text-name`.
- Raw hex values, Tailwind palette classes (`bg-blue-500`), gradients and blur are refused by the anti-slop test inside `components/ui`, `components/app-shell` and `gallery`. Put the colour in `tokens.css` instead.

## Fonts

The fonts are bundled, so the app never fetches them from the network:

- Inter (variable, with optical sizes): `@fontsource-variable/inter`, imported as `@fontsource-variable/inter/opsz.css`.
- Geist Mono (variable): `@fontsource-variable/geist-mono`.

To change a family:

1. `pnpm --filter @lifeos/app-web add @fontsource-variable/<family>` (check the licence file in `node_modules/@fontsource-variable/<family>/`; it must allow bundling).
2. In `tokens.css`, replace the `@import` line at the top and the family name in `--font-sans` or `--font-mono`.
3. Check the gallery's Tokens section and the number columns (the `figures` class needs a font with tabular figures).

Type sizes are `--text-title`, `--text-section`, `--text-figure`, `--text-card-title`, `--text-body`, `--text-small`, `--text-caption`, `--text-code`, each with its line height and weight. Edit those; do not add sizes in components.

## Radius, depth and spacing

- Radius: `--radius-tag` (6), `--radius-chip` (10), `--radius-input` (13), `--radius-card` (16), `--radius-panel` (19.5), `--radius-pill`. Keep the nesting rule: an outer radius equals the inner radius plus the gap between them (the sealed frame is 19.5 around 13 with a 6.5 gap).
- Shadows: `--shadow-card`, `--shadow-float` (menus, popovers), `--shadow-sealed` (the sealed frame only), `--shadow-focus`.
- Spacing uses Tailwind's 4px scale (`p-4` = 16). Content width is `--lo-content-max` (1200, class `max-w-content`), reading width `--container-prose` (72ch), dialogs `--container-dialog` (480).

### One spacing scale

Every padding, margin and gap is on one scale: 4, 8, 12, 16, 24, 32, 48 and 64 px (Tailwind steps 1, 2, 3, 4, 6, 8, 12, 16; `--lo-space-*` in `theme.css`). Step 10 (40 px) is kept only to clear an icon inside a field or row. Cards pad 12/16 (compact), 16 then 24 (standard), 16/24 then 24 (wide). The design-rules test refuses half steps (`gap-1.5`, `px-2.5`), odd steps and arbitrary pixel values in classes, and any off-scale `px` in `tokens.css` and `legacy.css`.

## Motion

Motion is CSS and the browser's View Transitions; there is no animation library (DECISIONS `D-motion`). Every token sits in `apps/web/src/styles/tokens.css`.

- Durations: `--lo-dur-1` 100ms (press, hover), `--lo-dur-2` 160ms (colour, menus), `--lo-dur-3` 240ms (cards, panels, route), `--lo-dur-4` 320ms (theme switch, canvas).
- Easings: `--lo-ease-out` (things arriving), `--lo-ease-in` (things leaving), `--lo-ease-in-out` (things moving), `--lo-ease-emphasis` (a small overshoot, choices only).
- Distances: `--lo-rise-sm` 4px, `--lo-rise` 8px, `--lo-slide` 24px. Press: `--lo-press-scale` 0.97. Stagger: `--lo-stagger` 40ms, capped at six steps (`stagger` utility with `--i`).
- Animations: `animate-rise-in` (a reply that arrives while a conversation is open), `animate-part-in` (each streamed part), `animate-choice-in` (choice buttons), `animate-route-in` (a new screen), `animate-dialog-in` / `animate-dialog-out`, `animate-pop-in` / `animate-pop-out` (menus, tooltips), `animate-slide-in-end` (the canvas over a narrow window), `animate-fade-in` / `animate-fade-out`, `animate-skeleton`.
- Hooks in `apps/web/src/motion/`: `useArrivals` (only messages that arrive after a thread opens animate), `useFlip` (the conversation list slides rows to their new place), `withViewTransition` (the theme cross-fades).
- Rules the tests hold: only `transform` and `opacity` move (no width, height, margin, top or left transitions); amounts never count between values; a sealed card never bounces; nothing waits for an animation before it takes input; no pulsing, glow, blur, parallax or gradients.
- With the system's reduce-motion setting on, every duration and the stagger drop to zero (the `prefers-reduced-motion` block after the dark theme). Keep that block.
- `pnpm e2e` checks the thread screen: CLS at most 0.02 when a conversation opens (T32) and no long task over 50 ms when a message is sent (T33).

## Card sizes

`Card` takes `size`: `compact` (item cards, 12×14 padding), `standard` (summary and form cards, up to 560px wide), `wide` (boards and settings groups). Inside the canvas (`data-canvas`) cards go flat and full width. A card that holds a control gains a stronger edge and a one-pixel top light on hover (`--lo-card-light`).

## Screens written before the kit

Plain HTML screens (case tabs, Library pages) take the kit's look from `.lo-legacy` in `apps/web/src/styles/legacy.css`: forms are one card and go two columns from 440px of room, fieldsets are grouped panels with choice rows, tables sit in a card, section links are a segmented control, and empty lists show one dashed note.

## Brand

The mark lives in `assets/brand` (`mark.svg` in currentColor, `icon.svg` on the ink tile). In the app it is `BrandMark` / `BrandTile` (`apps/web/src/components/brand-mark.tsx`). After changing the SVG run `pnpm brand:icons`: it renders the favicons, the desktop `.ico` and 1024 PNG, the Android launcher, round and adaptive icons and splashes, and the iOS icon and splash.
## Light, dark and system

The theme setting lives in `components/app-shell/theme.ts` (stored on this device under `lifeos.theme`). `index.html` applies it before the first paint so Electron and Capacitor never flash. If you change the storage key, change it in both files.

## Add or edit a component

1. Create `apps/web/src/components/ui/<name>.tsx`. Start from a close neighbour: `button.tsx` for a control, `card.tsx` for a surface, `dialog.tsx` for an overlay. Use Radix (`radix-ui`) for anything with focus or keyboard behaviour; it handles roles, focus trapping and Escape.
2. Style with token classes only, and merge caller classes with `cn()` from `./cn.js`.
3. Requirements for every component: a visible focus ring (the global `:focus-visible` rule gives one; do not remove outlines), an accessible name for anything clickable, at least 44px hit areas on touch (`pointer-coarse:` variants), words next to any status icon, and reduced-motion respected.
4. Export it from `components/ui/index.ts`. The project typechecks `.tsx` files only through a `.ts` import, so a component missing from the barrel is not typechecked.
5. Add a specimen to the matching `apps/web/src/gallery/section-*.tsx` file, with every state.
6. Add a test in `components/ui/__tests__/` with `// @vitest-environment jsdom` on the first line and `import './dom-setup.js';` next. Test the keyboard path and run `axe` (see `kit-basics.test.tsx`).
7. Do not write sample, mock or placeholder words in product code; `pnpm scan:no-sample` refuses them outside tests.

## Add a screen and a nav item

> After the chat shell lands (D-chat-nav), a new screen goes into the Library group rather than the main nav. Until then the steps below apply.

In `apps/web/src/app.tsx`:

1. Add the screen id to the `View` type and to `VIEWS`.
2. Add a nav entry: `{ id: 'my-screen', label: 'My screen', icon: SomeIcon }` to `NAV` (main list) or `SECONDARY_NAV` (bottom of the sidebar, under More on a phone). Icons come from `@phosphor-icons/react`; use the `…Icon` names (the active item switches to the Fill weight by itself).
3. To put it in the phone tab bar, add its id to `PHONE_TABS` (three tabs plus More; More lists everything else).
4. Mount the screen where the other views are mounted, and start it with `<PageHeader title="My screen" context="…" actions={…} />` from `components/app-shell`.

Lay screens out with the kit and the per-screen notes in `docs/design/DIRECTION.md` section 8.2: one `PageHeader`, `Section` for each group, `Card` for each unit, and `ValueLabel` next to every value.

## Change copy

Screen text lives in the screen files under `apps/web/src/`; shell words (Skip to content, More, Private display, Approvals, Lock, Theme) are in `components/app-shell/`. Words for value labels and scenario states are in `components/ui/labels.ts` (`VALUE_LABELS`, `SCENARIO_STATES`), so one edit changes them everywhere. Keep to the copy rules in DIRECTION section 10: no exclamation marks, no trailing period on buttons or headings, no greetings, no "AI" or "assistant".

## Check before you commit

```
pnpm verify
```

All steps must pass. For a quick loop while styling: `pnpm vitest run apps/web/src/components apps/web/src/gallery` (component, contrast and anti-slop tests) and the gallery page.
