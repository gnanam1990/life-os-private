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

## Motion

- Durations: `--lo-dur-1` (100ms), `--lo-dur-2` (160ms), `--lo-dur-3` (240ms). Easings: `--lo-ease-out`, `--lo-ease-in-out` (classes `ease-out`, `ease-in-out`).
- Animations: `animate-pop-in`, `animate-panel-in`, `animate-fade-in`, `animate-fade-out`, `animate-skeleton`.
- With the system's reduce-motion setting on, every duration drops to zero (the `prefers-reduced-motion` block after the dark theme). Keep that block.
- Name the properties that move (`transition-[background-color,color]`); `transition-all`, pulsing, bouncing and hover lifts are refused by the anti-slop test.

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
