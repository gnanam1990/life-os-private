# Life OS UI direction

This is the one direction for rebuilding every screen of `apps/web`. It is binding for the builder. Where it differs from `docs/build-pack/04-UIUX-SPEC.md`, the difference is named and the reason given. Everything not mentioned here follows the spec, including all exact strings.

Inputs: the owner's skills (`unslop`, `ui-motion-library`, `frontend-studio`, `landing-page-focus`, `ui-ux-pro-max`, `palette-60-30-10`, `frontend-design-direction`, `make-interfaces-feel-better`), computed styles read live from openui.com on 19 Dec 2026, and the Mobbin references in `references.md`. Tokens are in `apps/web/src/styles/tokens.css`; how to change them is in `docs/CUSTOMISE.md`.

## 1. Direction (the unslop five lines)

- **Product.** A local-first desk where one person with many roles sees what each option does to the plans they protected, decides, and keeps a receipt of everything that left the device.
- **Character.** Exact, unhurried, accountable.
- **World.** A paper ledger and a sealed envelope. Figures in columns, every figure with its provenance, and a few things under seal that nobody else can alter.
- **Moments.** (1) The budget envelope: one bar per scenario, drawn around a zero line, with the remaining amount and the state word. It is the only place on any screen where colour is loud. (2) The sealed frame around the things the model can never touch: the Decide confirmation, the exact message in an Approval card, and the recovery key.
- **Signature.** The sealed frame. openui.com frames its product preview with a 6.5px white ring, a hairline and a long soft shadow (read live: radius 19.5px, `0 0 0 6.5px #fff, 0 0 0 7.5px rgba(0,0,0,.04), 0 16px 40px -7.5px rgba(0,0,0,.12)`). Life OS uses exactly that ring, and only on fixed, model-proof surfaces. A person learns: "if it is sealed, code wrote it and it will not change under me." It appears nowhere else. No other card gets a ring, a glow or a special border.

Why this direction: the spec mandates the openui.com product look (event sponsor), so the brand is fixed: warm-neutral grey page, white cards, near-black ink, black pill buttons, Inter. Unslop's rule for a real brand is to keep it and build the direction around it, and its warning is that a clean grey Inter screen is the next template. What keeps Life OS from being that template is (a) all colour concentrated in the envelope bars and the five label icons, where every hue is a fact, (b) the sealed frame as a signature with a product meaning, and (c) a provenance column on every figure. Monarch and Copilot (Mobbin, see references) show the opposite failure: greeting headlines, colour on every widget, charts nobody asked for.

## 2. Colour system

### 2.1 The 60/30/10 split

| Share | Role | Light | Dark | Where |
|---|---|---|---|---|
| 60 | Page and surfaces | page `#f5f5f5`, card `#ffffff`, raised `#f0f0f0`, muted panel `#f4f4f4` | page `#171717`, card `#1f1f1f`, raised `#282828`, muted `#1b1b1b` | Page, sidebar, cards, tables, inputs |
| 30 | Ink | `#0a0a0a`, `#5c5c5c`, `#6b6b6b` | `#f5f5f5`, `#b0b0b0`, `#999999` | All text, icons, primary buttons, active nav, focus ring, the lock banner |
| 10 | Meaning | success, danger, alert, info, purple, pink (fill + ink each) | lifted inks | Only: envelope bar fills and outlines, the five label icons, the five state icons, the alert row marker |

Decision: there is **no decorative accent hue**. openui.com's own accent is ink (`--interactive-accent-default: lab(0% 0 0)`), and in a decision app any saturated colour on a button reads as a verdict ("go"). The palette skill's 10% loud colour is therefore the status families, and they are spent only on facts. This is how the 10% stays under a tenth of the screen: on Today it is a handful of 16px label icons; on Plan impact it is the bars.

Rules:

- A status colour never colours text. Words are always `ink` or `ink-2` (spec 2.6). Errors are ink words with a danger icon.
- No gradients of any kind, except the stale bar fill at half strength (a single colour at 50%).
- Hairlines are `ink` at 6% (default) and 10% (inputs, hover). No coloured borders except the 1px state outline on bars.
- Light depth: the captured two-step card shadow. Dark depth: surface steps plus hairlines, `--lo-shadow-card: none`.
- No pure white page and no pure black page. The page is always `#f5f5f5` or `#171717`. White is for cards only.
- Theme is set on `<html data-theme>` before first paint (inline script reading the stored setting, falling back to `prefers-color-scheme`), so there is no flash in Electron or Capacitor.

### 2.2 Contrast, checked

Computed with the WCAG 2.x formula from the exact hex values in `tokens.css` The unit test `apps/web/src/components/ui/__tests__/design-rules.test.ts` recomputes every pair from `tokens.css` on each `pnpm verify`; chips are composited over the card before the check.

| Pair | Light | Dark | Minimum |
|---|---|---|---|
| ink on page / card / raised | 18.2 / 19.8 / 17.4 | 16.4 / 15.1 / 13.5 | 4.5 |
| ink-2 on page / card / chip | 6.1 / 6.7 / 5.9 | 8.3 / 7.6 / 6.1 | 4.5 |
| ink-3 on page / card / chip | 4.9 / 5.3 / 4.7 | 6.3 / 5.8 / 4.6 | 4.5 |
| Primary button text on fill | 19.8 (white on `#0a0a0a`) | 18.2 (`#0a0a0a` on `#f5f5f5`) | 4.5 |
| Success / danger / alert / info / purple / pink icon on chip | 4.4 / 5.7 / 6.0 / 7.7 / 6.1 / 5.3 | 4.4 / 4.3+ / 8.6 / 4.9 / 4.5 / 4.1 | 3.0 (non-text) |
| Bar fills on card: success / danger / info / purple / pink | 3.3 / 4.8 / 3.7 / 4.0 / 3.5 | 5.0 / 5.2 / 5.9 / 5.5 / 4.7 | 3.0 |
| Alert fill on card | 1.5, fails alone: every bar has a 1px ink outline (alert outline 6.9) | 10.8 | 3.0 |
| Focus ring (ink) on page | 18.2 | 16.4 | 3.0 |

Change from the spec: `--lo-ink-3` was ink at 50% alpha, 3.9:1 on white, which failed AA and forced a "large text only" rule. It is now opaque `#6b6b6b` at 5.3:1, so captions, timestamps and the "Last checked" line can use it. All text roles are opaque so they keep their ratio on any surface.

Change during the build: the contrast test found dark ink-3 (`#8f8f8f`) at 4.1:1 on a chip over a card; the first table had measured it over the page. Dark ink-3 is now `#999999` and dark ink-2 moved to `#b0b0b0` to keep the two steps apart.

## 3. Type

- **Interface family: Inter, variable, bundled.** `npm i @fontsource-variable/inter` and in `main.tsx`: `import '@fontsource-variable/inter/opsz.css'`. This is the full Inter 4 with the optical-size axis; with `font-optical-sizing: auto` the 32px title renders in the Inter Display cut and body text in the text cut, from one file. The spec's two families ("Inter" and "Inter Display") collapse into one bundled file with no network request (T25 stays clean). The OFL licence ships in the package folder, which closes the spec's M08 licence check. If the installed version has no `opsz.css`, use `@fontsource-variable/inter/index.css` plus `@fontsource/inter-display` (weights 500, 600) and set `--font-display` to `'Inter Display'`.
- **Partner: Geist Mono, variable, bundled.** `npm i @fontsource-variable/geist-mono`, `import '@fontsource-variable/geist-mono'`. Used for exactly four things: Receipt endpoints, field names sent, IDs (case, evidence, request), and absolute timestamps in tables. Never for amounts, labels, buttons or headings. This is the "ledger" voice and part of what makes the Receipt look like a real log (Stripe and ElevenLabs request logs in references).
- Weights: 400 and 500. 600 only for the one `h1` per screen (the captured openui.com heading weight, used once). Nothing above 600.
- Sentence case everywhere. No uppercase tracked labels (Origin's `NET WORTH` style in references is exactly what not to copy). No italic.
- `tabular-nums` (`figures` utility) on every amount, count, date column and timer. Amounts right-aligned in columns. A shortfall uses the real minus sign `−` and the word "Shortfall".
- `text-wrap: balance` on headings, `pretty` on short paragraphs. Running text max 72ch.
- Negative tracking only at 20px and up.

| Token (Tailwind) | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| `text-title` | 32 / 36 (phone 28 / 34) | 600 | −0.02em | The single `h1` per screen |
| `text-section` | 20 / 28 | 500 | −0.01em | Section headings ("Decisions", "Waiting"), dialog titles |
| `text-figure` | 28 / 32 | 500 | −0.01em | The one key figure on a card (remaining amount on the envelope, open amount) |
| `text-card-title` | 16 / 24 | 500 | 0 | Card titles, case titles in rows, table header cells are `text-small` 500 |
| `text-body` | 16 / 24 | 400 | 0 | Body, inputs, buttons (500) |
| `text-small` | 14 / 20 | 400 | 0 | Row meta, table cells, helper text |
| `text-caption` | 12 / 16 | 500 | 0 | Label words, counts, tab-bar labels |
| `text-code` (mono) | 13 / 20 | 400 | 0 | Endpoints, field names, IDs, timestamps |

The spec's 60px and 40px heading sizes are openui.com's marketing hero. Life OS has no landing page, so the in-app title tops out at 32px (unslop: page title 28 to 36). The two-tone heading from openui.com (first line ink, second line grey) is kept as the page header pattern: `Today` in ink followed by `Friday 19 December` in `ink-3`, same size, same line on desktop, wrapped on phone. It replaces every greeting.

## 4. Spacing, radius, elevation

**Spacing.** 4px grid; scale 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 (Tailwind default `--spacing: 4px` multiplier: `p-4` = 16). No arbitrary pixel values in class names.

| Context | Value |
|---|---|
| Page padding | phone 16, medium 24, wide 32 |
| Between sections on a page | 32 (phone 24) |
| Card padding | 24 (phone 16) |
| Between a section heading and its list | 12 |
| Rows inside a list | one height per list: 56 (two-line row), 44 (one-line row, also the touch target); 0 gap with a hairline divider |
| Inside controls | 8 to 12 |
| Sidebar nav rows | 36 tall, 2 gap, icon column 18 + 10 gap; section label 24 above, 8 below |
| Label pip (icon to word) | 4 |

**Radius.** Buttons and the switch: pill (captured). Cards 16. Inputs 13 (captured inner). Chips, nav rows, segmented items, table row highlight: 10. Keycaps and mask blocks: 6. Muted panel, sheets and the sealed frame outer: 19.5 with inner 13 (19.5 − 6.5 ring). Nothing else is a pill: search fields, chips and cards are not.

**Elevation.** Three levels only: flat (page, muted panel), card (`shadow-card`), float (`shadow-float`: popover, sheet, dialog). The sealed frame (`shadow-sealed`) is the signature, not a level.

## 5. Icons

`npm i @phosphor-icons/react`. One set, Regular weight at 1.5-equivalent stroke, Fill weight only for the active navigation item (the spec requires "a filled icon" for the current item, and Phosphor is the set that ships Regular and Fill of the same glyph; lucide has no fill). Also the set used throughout the owner's `ui-ux-pro-max` icon data.

Sizes: 16 in labels and chips, 18 in nav rows, table actions and buttons, 22 in the phone tab bar. Colour is the text role (`ink-2` in rows, `ink` in buttons); only label and state icons take a status ink.

Required glyph mapping (the spec's shapes):

| Meaning | Phosphor component |
|---|---|
| Observed | `Eye` |
| Owner-entered | `PencilSimpleLine` |
| Estimated | `ApproximateEquals` |
| Missing, Incomplete | `CircleDashed` |
| Stale | `Clock` |
| Fits | `CheckCircle` |
| Fits, tight | `Warning` |
| Shortfall | `MinusCircle` |
| Today / Cases / Plans / Watchlist / Decisions / Vaults | `CalendarCheck` / `Folders` / `MapTrifold` / `Binoculars` / `Scales` / `Vault` |
| Approvals / Lock / Private display / Receipt / Settings / More | `Tray` / `LockSimple` / `EyeSlash` / `Receipt` / `GearSix` / `DotsThree` |
| Standard view tag | `SquaresFour` |
| Locked component | `LockSimple` (with the word "Locked") |
| Evidence / source | `ArrowSquareOut` |

Never an emoji, never a sparkle, never a robot or brain.

## 6. Motion

Uses the spec's tokens and nothing else (spec section 11 is stricter than unslop and wins). One curve, `--lo-ease-out` `cubic-bezier(0.2, 0, 0, 1)`, for everything; `--lo-ease-in-out` only for a bar changing length.

| What | Duration | Property |
|---|---|---|
| Button press | 100ms | `transform: scale(0.98)` |
| Switch thumb | 100ms | `transform` |
| Hover on rows, buttons, nav | 160ms | `background-color`, `border-color`, `color` |
| Popover, dropdown, tooltip in | 160ms | `opacity` + `translateY(4px → 0)`; out 100ms opacity only |
| Sheet, dialog, side panel in | 240ms | `opacity` + `translateY(12px → 0)` (sheet from bottom on phone) |
| Envelope bar length after slider/toggle | 240ms | `transform: scaleX` on the bar (never `width`) |
| Tab panel switch | none | content swaps in place |
| Skeleton | one 1.6s linear opacity loop (1 → 0.6) | reduced motion: still block |
| "Checking…" | one slow spinner (Phosphor `CircleNotch`, 1s linear) | reduced motion: the word alone |

Rules: Tailwind classes name properties (`transition-colors`, `transition-[transform,opacity]`), never `transition-all`. No `hover:scale`, no bounce, no spring. No entrance animation on page load (a decision tool reopened 30 times a day should not perform). Numbers never tween: an amount changes in one frame, which rules out the catalog's Number Flow components. `prefers-reduced-motion` is handled by the token block plus `motion-reduce:` variants on the spinner and skeleton. No JS animation library is installed.

## 7. Component kit

Stack: shadcn/ui-style components generated into `apps/web/src/components/ui/` (Tailwind v4 + Radix, owned code, restyled to the tokens). Lovable uses the same stack (TypeScript + Tailwind + shadcn/ui), so anything later prototyped there ports directly.

Install:

```
npm i radix-ui @phosphor-icons/react @tanstack/react-table sonner vaul
npm i class-variance-authority clsx tailwind-merge
npm i @fontsource-variable/inter @fontsource-variable/geist-mono
```

Not installed, on purpose: `cmdk` (the only text field for instructions is the chat composer, `docs/DECISIONS.md` D-chat-thread; a command palette would be a second one, and the sidebar is a searchable conversation list), `framer-motion`/`motion` (CSS covers every motion above), a chart library (the two charts are hand-drawn SVG so patterns, outlines and accessible tables are exact), a date-picker library (native `<input type="date">` works in Electron and Capacitor and is accessible), any "animated" catalog component (Halo, Gooey, Shiny, Ripple, Number Flow).

| Spec component / need | Build from | Notes |
|---|---|---|
| Button (primary, secondary, destructive) | `cva` button | Pill, 44 tall, 20 side padding, 16/500. Primary `#0a0a0a`, 1px white/12% border; secondary ink/2% fill, black/8% border. Destructive = secondary with `MinusCircle` danger icon, never red fill. Disabled 0.4 opacity + reason text beside it. Phone: 44 min hit area |
| Card | plain `div` + tokens | 16 radius, 1px line, `shadow-card`, 24/16 padding. No cards inside cards: nested groups use a muted panel or a hairline |
| Muted panel | plain | `bg-muted rounded-panel`, no shadow ("Not sent", standing notes) |
| ValueLabel | own component | Two forms. Inline (rows, tables): 16 icon + caption word + time in ink-3, no fill. Chip (only when it has an evidence ID, so it is a button): `bg-chip rounded-chip h-7 px-2.5`, 44 hit area on phone. Accessible name "Observed, 2 hours ago" |
| Mask wrapper (`<Masked>`) | own component | 64×1em block, `bg-mask rounded-tag`, `<span class="sr-only">Hidden</span>`, real text not rendered |
| Tabs inside a case (Compare, Plan impact, Opinions, Decide) | `radix-ui` Tabs | Segmented look: `bg-raised` track radius 13, active item `bg-card shadow-card rounded-chip`. One tab stop, arrows move. On phone the track scrolls horizontally, never wraps |
| Approval card, Decide confirmation, recovery key dialog | own + sealed frame | `rounded-panel shadow-sealed`, inner content radius 13. The only users of the frame |
| Dialog (destructive confirm, recovery key, text preview) | `radix-ui` AlertDialog / Dialog | Max 480 wide, `shadow-float`, focus trap, Escape where allowed, focus returns |
| Phone sheets (More, filters, Private display off confirm) | `vaul` Drawer | Bottom sheet, top radius 19.5, drag handle 36×4 ink-3, safe-area padding |
| Desktop side panel (Watchlist observations, Receipt row detail) | grid column, not overlay | Selection opens a right column; no drawer on desktop |
| Toasts ("Saved.", "Copied", "Decision saved. Nothing was sent or bought.") | `sonner` | Bottom-centre on phone above the tab bar, bottom-right on desktop; ink surface (inverted), 14px, no icon colour except state icon; `aria-live="polite"`. Errors are inline, not toasts |
| Tables (Cases, Watchlist, Receipt, Agent progress, Scorecard) | `@tanstack/react-table` + semantic `<table>` | Header `text-small` 500 ink-2 on card, rows 44, hairline dividers, hover `bg-raised`, selected row `bg-raised` + 2px ink bar at left, focus ring on the row. Numbers right, mono for IDs/endpoints. Below 768 each row becomes a card |
| Switch (Private display, permissions, "Keep this recording") | `radix-ui` Switch | 36×20 pill, ink track when on; label in words with state ("Private display, on") |
| Radio group (Decide options) | `radix-ui` RadioGroup | Each option is a full-width 56 row with the option, its remaining figure and state; disabled options keep their reason line |
| Slider (Replacement price) | `radix-ui` Slider + number `<input>` | Track 4px raised, range ink, thumb 20 white with line-strong ring; arrow keys; announcement on pause |
| Toggle ("Keep the upgrade"), lock ("Lock trip dates") | `radix-ui` Switch / Toggle | Lock shows `LockSimple` + "Locked" |
| Dropdown (role switcher, row actions, snooze) | `radix-ui` DropdownMenu | `shadow-float`, radius 13, items 36 |
| Tooltip | `radix-ui` Tooltip | Only for the exact time behind a relative time. Never the sole carrier of a reason |
| Collapsible (Today phone sections) | `radix-ui` Collapsible | Header row shows section name + count in ink-3 |
| Visually hidden | `radix-ui` VisuallyHidden | "Loading your decisions", "Hidden" |
| BudgetEnvelope bars | own SVG | See section 8, Plan impact |
| Watch observations plot | own SVG | 1px ink-2 line, ink dots per real observation, target as a dashed ink-3 rule, muted mono axis labels; "Show as table" toggles to the table |
| Skeleton | own | `bg-raised` blocks shaped like the final card, radius matches |
| Keycap | own | 20 tall, `rounded-tag`, 1px line-strong, mono 12 (only if a shortcut is shown) |

The catalog check (`ui-motion-library`): the only patterns adopted are the plain primitives (Tabs, Drawer, Toast, Skeleton, Switch, Empty) from SmoothUI/Radix-style sources, rebuilt locally. The decorative catalog entries are rejected because each would add motion with no comprehension job.

## 8. App frame and per-screen layout

### 8.1 Frame

> The nav rows and the phone tab bar below are replaced by the conversation list of `docs/DECISIONS.md` D-chat-nav (layout in `docs/design/CHAT-UI.md` section 1). Tokens, top bar, banner and page header rules below still hold.

| Width | Frame |
|---|---|
| 375 to 767 (phone) | Top bar 56: screen title left (16/500), then four 44×44 icon buttons right: role (avatar initial in a 28 circle), Private display (`EyeSlash`/`Eye`), Approvals (`Tray` with count dot showing the number, 12/500 tabular), Lock. Bottom tab bar 56 + safe area: Today, Cases, Watchlist, More; 22px icon over a 12/500 label; active = Fill icon, ink label, 2px ink bar on the top edge of the item, `aria-current="page"`; inactive ink-3. Bar is `bg-card` with a top hairline, no blur, no floating pill. Content padding 16; scroll area padded by both bars |
| 768 to 1439 (medium) | 80px rail on the left (`bg-page`, right hairline): 44 icon over 12 label per item, active item `bg-card` radius 10 + Fill icon + 2px left bar. Top bar 56 with the h1 left, controls right as icon + word where they fit. Content one or two columns, padding 24 |
| 1440+ (wide) | Sidebar 240 (`bg-page`, right hairline): wordmark "Life OS" 16/600 + a flat 20px square mark in ink (no gradient tile), then nav rows, then footer rows Receipt and Settings pinned to the bottom. Top bar 56 inside the content column with the four controls right-aligned as icon + word ("Private display" switch, "Approvals 2", "Lock"). Content max 1200, 12-column grid, 24 gutters, padding 32 |

Banner (locked, offline, not set up; one at a time): full-width 40px strip directly under the top bar. Locked uses the inverted surface (`bg-banner text-banner-ink`, `LockSimple`), the only inverted strip in the product. Offline and Not set up use `bg-muted` with an ink icon and the spec's text plus its action link.

Page header on every screen: `h1` in `text-title`, optional grey second part (date, workspace or count), primary and secondary actions right-aligned on the same baseline; on phone the actions move under the title, primary first, full width when there is only one.

### 8.2 Screens

**Today** (fixed). Desktop: header `Today` + date in ink-3; actions "Add a decision" (primary) and "Refresh" (secondary). Left 8 columns: "Decisions", at most three cards stacked with 12 between. Each decision card: row 1 workspace name (small, ink-2) and deadline right (small, figures); row 2 case title (`text-card-title`); row 3 the consequence of waiting (body, ink); row 4 the last-check line with its ValueLabel inline (stale rows get the `Clock` alert icon and "Last checked 14 hours ago"); footer: next safe action as one secondary button left, snooze and refresh as 36 icon buttons right. An alert row ("Target met, 150 short") gets a 2px danger left edge inside the card and the `MinusCircle` icon before the text; nothing else turns red. Right 4 columns: three compact lists "Waiting", "Watching", "Done" in one card separated by hairlines, rows 44 with title and a meta line, count beside each heading in ink-3. Phone: one column; Decisions cards full width; the three lists become Collapsibles, closed, with counts. Reference: the Workable inbox density and Deel's "Action required" title, not the Monarch widget grid.

**Open a case / Capture** (fixed form). Desktop: two columns 7/5. Left: the file in a card, regions read drawn as 1px ink rectangles with a 10% ink fill and a small mono tag per region; a low-confidence character gets an alert outline. Right: the form in field groups with `text-section` group headings ("The item", "The quote", "Budget envelope", "Trip"), labels above inputs, helper/error text below, the observed/owner-entered ValueLabel to the right of each field label. "Confirm the model number to continue." sits under the field until confirmed; later groups are disabled with that reason visible. The trip components are a repeating row (name, amount, Locked switch, Refundable until) with "Add a component" as a text button. "Open the case" primary at the bottom of the form, sticky on phone. Phone: "Take a photo" and "Choose a file" as two secondary buttons side by side, the preview in a Collapsible, then the form.

**Case** (generated, with tabs). Case header: title (`text-title`, masked in private display), then a meta line: workspace, state as a chip with its word, links "Receipt" and "Progress" as text links with `ArrowSquareOut`. Below, the segmented Tabs: Compare, Plan impact, Opinions, Decide. Generated blocks render inside the tab panel on the 12-column grid: normal cards 4 columns (three across), wide blocks (BudgetEnvelope, OpinionColumns, TripMap, Timeline, DecisionBar) 12 columns. Phone: header, then tabs as a horizontally scrolling segmented track, then blocks in program order, one column. Standard view: the tag "Standard view" (`SquaresFour` + caption) and the reason line sit in a muted panel at the top of the panel, then the fixed order from the spec.

- **Compare.** OfferCard: store and condition (small, ink-2) top, price as `text-figure` with currency, ValueLabel + time under it, rating and source as a meta row, actions "Refresh price" and the overflow menu (Exclude, Different variant). "Incomplete" and "Not ranked" replace the price emphasis: the figure drops to ink-2 and the `CircleDashed` pink icon leads. Before the first lookup a muted panel states "Sends: model number, market. Does not send: …" with the cost cap as a figure, and the "Look up prices" primary. Disagreeing sources sit side by side with times, neither highlighted. Reference: v0's compare table (calm, hairline rows), not Synthesia's coloured columns.
- **Plan impact (the moment).** BudgetEnvelope full width. One row per scenario, 56 tall: scenario name left (card text), the bar in the middle drawn as SVG on a shared scale with a zero line (1px ink), the remaining figure right (`text-figure` on desktop, card-size on phone, `figures`, true minus), then the state icon + word. Positive remaining draws right of zero, shortfall draws left of zero in the danger fill with the crossed-line pattern. Fits solid success, Fits tight diagonal lines on the alert fill, Incomplete dashed outline no fill, Stale success or alert at half strength. Every bar has a 1px outline in its state ink. Bars animate `scaleX` from the zero line (240ms in-out). Controls under the bars in one row on desktop: "Replacement price" slider with its number field, "Keep the upgrade" switch, "Lock trip dates" toggle, "Undo" secondary. A what-if price reads "What-if price" beside the figure. Below, two columns: TripCostCard (rows with Locked/Optional word + icon) and TripMap (consent panel until "Load map", text list of stops beside it). Phone: bars stacked full width, remaining figure above each bar instead of beside it, then controls, then trip, then map.
- **Opinions.** Three equal columns in one card divided by vertical hairlines (not three cards): heading Mirror, Advisor, Challenger (`text-section`), stance tag as chip with word, up to three reasons as a short list, evidence chips at the bottom, "Not useful" as a text button. Abstain and "I need more comparable decisions" render in ink-2 with `CircleDashed`. Phone: one column in that order, hairlines between.
- **Decide (sealed).** One sealed frame, 6 columns centred (phone full width): options as the radio group with each remaining figure and state, "Reason" textarea, "Check-in date" native date field, watch setting as a 3-item segmented control (Pause, Keep, Stop), then the line "Saving does not send or buy anything." in ink-2 with `LockSimple`, then "Back" (secondary) and "Save decision" (primary) right-aligned. Phone: "Save decision" sticks to the bottom above the tab bar.

**Cases** (fixed). Desktop: header `Cases` + total in ink-3; a row of state counts as quiet text ("Open 4 · Waiting 2 · Watching 3 · Done 11", each a filter button); filter bar (role, state) as two dropdown buttons with a "Clear filters" text link; then the table: case, workspace, state (chip + word), deadline (right, figures), last change (right, ink-3). Row click opens the case; archive in the row menu. Phone: the counts become one horizontally scrolling segmented control, filters open in a vaul sheet, rows become 72 tall cards (title, workspace · state, deadline right). Reference: Melio's Approvals tab table, minus the colour.

**Plans** (Planner, generated placement). Desktop: left 8 columns a week strip (7 day columns, today outlined in ink) over day cards listing components with Locked/Optional; conflict markers are `Warning` alert icons on the day header with the conflict text in the card. Right 4 columns: the map card then the change history list (mono times). Moving a day opens an inline preview bar under the strip: "This change affects 3 items." with "Apply" primary and "Undo". "Move earlier"/"Move later" are icon buttons on each day card. Phone: day cards in a vertical list, then map, then history.

**Watchlist** (fixed). Desktop: table 8 columns (model mono, market, condition, target right, last check with ValueLabel, next attempt, cost spent right); selecting a row opens a 4-column right panel with the observations plot, "Show as table", and actions (Change target, Pause, Stop, Check now). "tracking since today" shows as a ValueLabel-like caption with `Clock`. Before enabling: a muted panel with "Sends: model number, market." and "Estimated cost: … a day. Cap: …". Phone: cards; opening one expands its plot and actions below it in place.

**Decisions** (fixed). Desktop: list 4 columns (title, decided date, outcome word) and detail 8 columns: a two-column definition list with "First choice" and "Final choice" as separate fields side by side (never merged), then reason, expected result, observed outcome (Verified / Owner-reported / Unknown as a word + icon), review date. When a review is due, a muted panel at the top of the detail: "What happened? Record the outcome." with the three options as a segmented control. Phone: list, then a pushed detail screen with a back button.

**Vaults** (fixed). Desktop: list 4 columns (vault name, review status word), detail 8 columns in stacked sections divided by hairlines: Grants (each grant a row: "Share {field} with {workspace} for {purpose} until {date}" and "Revoke" destructive secondary), Connectors, Last successful check, Stored fields (mono field names), Vault review status. "New workspace" primary in the header. Revoke opens the AlertDialog with the spec text; the result lists invalidated items and "Copies that already left this device:". Phone: list then pushed detail.

**Approvals** (fixed). Desktop: 8 columns of Approval cards, 16 between, right 4 columns empty on purpose at 1440 (reading measure) with nothing filling it. Each card is sealed: header row recipient (masked when private) and validity ("Expires 18:40", figures, ink-2); a definition list for item, quantity, amount; the exact message in a `bg-muted` block radius 13 in body text, preserving line breaks; permissions as plain list; actions "Reject" and "Edit" secondary, "Approve" primary, right-aligned. Changed state: before/after side by side in two muted blocks with "This changed after you approved it. Review the new version." as the card's first line and `Warning`. Expired and Used: card drops to `ink-2` text, actions removed, the state sentence remains. Phone: cards full width, actions as a full-width row (Approve primary last, on the right). Reference: Workable's expanded request (exact fields in a nested block) and 7shifts' paired Approve/Decline.

**Receipt** (fixed). Desktop: filter by case (dropdown) and a quiet line "Every call this device made, written at the time of the call." Table: provider and endpoint (provider in small 500, endpoint under it in mono ink-2), fields sent (mono names separated by commas, never values), time (mono, ink-3, right), latency (figures right), billed cost (figures right), status (word + icon). Row hover shows a "Copy" icon button. Model rows carry "States, IDs and labels. No amounts." under the endpoint. Below the table, the muted panel "Not sent" with its list as rows with `EyeSlash` icons. Phone: one card per call with the same fields stacked (endpoint in mono can wrap anywhere), then the Not sent panel. Reference: Stripe Workbench request log and ElevenLabs request log for the log grammar.

**Settings and Connections** (fixed). Desktop: content 8 columns; left 4 columns a sticky in-page index ("Settings", "Connections") as quiet text links. Settings is one card with form rows: label and help left (5 columns), control right (7), hairline between rows: timezone, market, currency, tight margin, Mirror threshold, cost cap, model route per workspace (segmented: States only, Text with preview, Local, None; Health locked to None with the reason line), theme (System, Light, Dark segmented), "Start in the tray at login" switch (desktop only). Connections is one card with one row per service (Monid, model endpoint, local model endpoint): service name 500 + status word with icon ("Set" `CheckCircle` / "Not set up" `CircleDashed`), password field, "Save" primary small and "Remove" secondary; the model row adds endpoint address (mono) and "hosted" or "self-hosted". First run: a muted panel at the top "Pick your timezone, market and currency." and "Nothing is connected. No sample case is added." Phone: one column, label above control. Reference: Sana's connected-integrations table rhythm and Relevance AI's split between keys and integrations, without the upsell cards.

**Private display.** The top-bar switch with words. When on: every amount and name renders the mask block; the window title drops case names; a small persistent caption "Private display, on" with `EyeSlash` sits in the top bar next to the switch. Turning it off on phone uses a vaul sheet, on desktop an AlertDialog: "Show amounts and names?" with "Keep hidden" (primary, the safe choice) and "Show" (secondary).

**Recovery** (fixed). Desktop: three cards in one row (4 columns each): Lock, Back up, Restore, each with one sentence, its state line and one primary action. The recovery key dialog is sealed: key in mono 16, grouped in blocks of four, with "Copy" and the checkbox "I have saved the key"; the close button is disabled until ticked. The lock screen itself: page background, a centred 400-wide sealed card with "Locked. Only saved data can be read." and "Unlock". Phone: the three cards stacked.

## 9. Empty, loading and error patterns

Empty (every list and card): the card keeps its normal frame and height; inside, left-aligned, one sentence from the spec in body ink, optionally one supporting line in ink-2, then exactly one action (primary if it is the screen's main next step, otherwise secondary). No illustration, no icon tile, no "Get started" checklist with progress bars (Monarch/Origin pattern rejected: it stages work that Life OS forbids staging). First run is Settings with the muted panel; Today then shows "No open decisions. Add one." with "Add a decision".

Loading: skeleton blocks in the exact shape of the loaded card (same paddings and row heights so nothing shifts), `bg-raised`, the one slow opacity loop, plus the visually hidden text. Generated screens show the frame, the skeleton and the visible line "Preparing this view…" in ink-2 at the top of the panel. A card waiting on a lookup shows "Checking…" with the spinner in place of its figure.

Error: inline in the card that failed: `Warning` icon (danger ink) + the spec sentence in ink + "Try again" secondary; the rest of the screen stays. Field errors sit under the field with an icon, are tied by `aria-describedby`, and focus moves to the first one. Screen-level failures use the same pattern inside the content area, never a full-page takeover. "Not set up" is never styled as an error: muted panel, `CircleDashed`, "Enter a figure by hand" and "Open Connections".

Stale and masked states follow the spec words; stale always shows the `Clock` alert icon and the time of the last good value.

## 10. Anti-slop checklist (the builder must pass every line)

From `unslop` (checklist and signs), `palette-60-30-10`, `make-interfaces-feel-better` and `frontend-design-direction`, made specific to Life OS. Run it at 375, 768 and 1440, light and dark, and with reduced motion.

Colour and surfaces
- [ ] Only token colours in TSX; no hex, no Tailwind palette class (`bg-blue-500`), no arbitrary colour.
- [ ] No gradient anywhere, no gradient text, no glow, no coloured shadow, no blob, no glass or blur on bars.
- [ ] Status hues appear only on label/state icons, envelope bars and the alert row edge. No status colour on any word.
- [ ] Exactly one inverted surface: the lock banner (and the toast). Primary buttons are ink.
- [ ] The sealed frame appears only on Decide, Approval cards, the recovery key dialog and the lock card.

Type and copy
- [ ] One `h1` per screen at `text-title`, weight 600; nothing else above 500.
- [ ] No uppercase tracked labels, no italic, no negative tracking under 20px.
- [ ] Every amount, count and date column uses `figures`; amounts right-aligned; real minus sign; one money format from `formatMoney`.
- [ ] No greeting ("Good evening", "Welcome back"); titles name the screen; the grey second part names the date or context.
- [ ] No exclamation marks; no trailing period on labels, buttons, headings; no hype words; no "AI", "assistant", "Ask", "prompt" anywhere; "handed off", never "sent".
- [ ] Every value shows its label word; no icon-only label.

Icons
- [ ] Phosphor only; Regular everywhere except the active nav item (Fill); sizes 16/18/22 only; no emoji, no sparkle.
- [ ] Icon columns align: every row in a list uses the same icon box width and gap.

Spacing and layout
- [ ] Every spacing value is a step of the 4px scale; same things have the same size (one row height per list, one card padding per row of cards).
- [ ] Space inside a group is smaller than between groups (12 under a heading, 32 between sections).
- [ ] Sidebar rows 36 with 2 gap; no phone tab bar (D-chat-nav), the conversation drawer opens from a 44×44 menu button; every phone target at least 44×44.
- [ ] No cards inside cards; grouped content inside a card uses hairlines or a muted panel.
- [ ] Wide layout uses real app proportions (240 sidebar, content to 1200); phone has no horizontal scroll except the segmented tab track; text at 200% does not clip.

Details
- [ ] Nested radius adds up (sealed 19.5 → inner 13; card 16; inputs 13; chips 10; buttons pill only).
- [ ] Table states read apart: header, hover, selected (2px ink bar), keyboard focus (ring).
- [ ] Focus ring visible on every focusable element in both themes; "Skip to content" first.
- [ ] No stat card with a sparkline; the only charts are the envelope bars and the watch plot, each with a text or table equivalent.

Motion
- [ ] No `transition-all`, no `hover:scale`, no `animate-pulse`/`animate-ping` (the skeleton uses its own token loop), no entrance animation on load, no number tween.
- [ ] Only `--lo-dur-1/2/3` and `--lo-ease-out` (bars: `--lo-ease-in-out`); with reduced motion nothing moves and every state still has its word.

Template check
- [ ] Swap "Life OS" for another product name: if the screen still fits, push harder on the envelope moment, the provenance column and the sealed frame until it does not.

Credit: the unslop passes and checklist are from unslop by Damir Sokolovsky (@heydamir), CC BY 4.0.
