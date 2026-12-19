# Life OS | UI and UX specification

This file says how Life OS looks, reads and behaves: the principles, the design tokens, the type, the layout, every component, every screen, the 17 workspaces, the main flows, the wording rules, accessibility, motion and private display.

**Status.** Nothing here has been built or rendered. This is a specification. Contrast figures in section 10 are calculated from the token values. They are not measured in a browser.

**Authority.**

- Screens, controls and the strings in quotation marks come from `00-context/00-full-plan.md` sections 04, 10, 16, 17, 20, 21, 23, 25, 27 and 30.
- Component names and groups come from `08-reference/module-index.md`. Records, routes, error codes and action names come from `02-TDD.md`.
- Where the plan fixes a string, this file uses it word for word. Any other string is written here and may be tuned in the module that builds the screen, as long as section 9 still holds.
- Where the plan does not define something, this file writes "to confirm" and names the module that decides. The full list is at the end.

Section numbers are cited from the module specs. Do not renumber them.

## 1. Principles

| # | Principle | What it means on screen |
|---|---|---|
| 1 | One thread, cards inside (replaced 19 Dec 2026, `docs/DECISIONS.md` D-chat-thread) | Was "No chat". The main surface is now one chat thread per conversation with a composer, live cards inside replies and a canvas panel (`docs/design/CHAT-UI.md`). The owner still acts through cards, forms and buttons for anything that writes or leaves the device: typed text approves nothing, and reply prose never carries a figure (D-reply-prose). The voice question is one question and one answer card |
| 2 | Code owns numbers | The model writes IDs and labels only. No component prop carries an amount. A view takes an ID and loads its own figures from the application core. Every amount on screen comes from code |
| 3 | Every value shows its label | Each value carries one of five labels: observed, owner-entered, estimated, missing, stale. The label is shown as a word and an icon. Colour is an extra signal, never the only one |
| 4 | The screen is never blank | When a generated screen is unavailable, the fixed Standard view shows the same data, with the words "Standard view" and the reason |
| 5 | Calm, dense, trustworthy | One clear next action on each card. Quiet surfaces, strong type, tabular figures. No decoration that carries no meaning |
| 6 | Nothing is staged | The app ships with no sample data. An empty state says what to do next. A lookup that is not configured says "not set up" and offers manual entry |
| 7 | Saving is local | Saving a decision sends nothing and buys nothing. An outside step is prepared, shown exactly, and handed to the owner's own app |
| 8 | Show what leaves | Before an outside call, the screen names the provider and the fields. After it, the Receipt has a row. The model does not write the Receipt |
| 9 | Works without a model, a key or a network | Capture, arithmetic, saved cases and every fixed view work with none of the three |

## 2. Design tokens

There are two looks. They never mix.

| Look | Used for | Source |
|---|---|---|
| The product look | Everything inside the app | Captured live from openui.com on 19 December 2026 |
| The event look | The video title card, the video end card and the README banner. Nowhere else | Captured live from burnthechat.com |

### 2.1 The product look, light theme (captured)

The first block keeps the site's own variable names, so each value can be traced. The second block gives the names the app uses.

```css
:root,
[data-theme="light"] {
  /* Site variables, as captured */
  --border-default: lab(0% 0 0 / .06);
  --border-interactive: lab(0% 0 0 / .1);
  --interactive-accent-default: lab(0% 0 0);
  --interactive-accent-hover: lab(0% 0 0 / .8);
  --inverted-background: lab(7.78% 0 0);
  --success-background: lab(58.83% -51.11 35.45);
  --danger-background: lab(48.79% 67.65 48.75);
  --alert-background: lab(84.33% 6.26 81.96);
  --info-background: lab(54.61% 8.76 -65.79);
  --purple-background: lab(52.81% 56.41 -68.89);
  --pink-background: lab(57.31% 67.94 -7.12);
  --text-success-primary: lab(46.84% -41.62 27.60);
  --text-danger-primary: lab(40.69% 59.76 43.72);
  --text-alert-primary: lab(38.82% 20.89 43.41);
  --text-info-primary: lab(30.73% 22.42 -63.89);
  --text-neutral-secondary: lab(0% 0 0 / .5);

  /* Surfaces and text */
  --lo-bg: oklch(0.97 0 89.876);
  --lo-ink: oklch(0.097 0 0);
  --lo-ink-2: oklch(0.097 0 0 / 0.6);
  --lo-ink-3: var(--text-neutral-secondary);

  /* Cards */
  --lo-card: rgb(255, 255, 255);
  --lo-card-border: 1px solid oklch(0.097 0 0 / 0.06);
  --lo-card-radius: 16px;
  --lo-card-radius-inner: 13px;
  --lo-card-shadow: oklch(0 0 0 / 0.05) 0 4px 4px -2px, oklch(0 0 0 / 0.04) 0 4px 8px;

  /* Muted panel and chip */
  --lo-muted: rgb(244, 244, 244);
  --lo-muted-radius: 19.5px;
  --lo-chip: oklch(0.097 0 0 / 0.08);
  --lo-chip-radius: 10px;

  /* Primary button */
  --lo-btn-radius: 9999px;
  --lo-btn-font: 500 16px/24px Inter, system-ui, sans-serif;
  --lo-btn-primary-bg: rgb(10, 10, 10);
  --lo-btn-primary-ink: rgb(255, 255, 255);
  --lo-btn-primary-border: 1px solid rgba(255, 255, 255, 0.12);
  --lo-btn-primary-shadow: rgba(0, 0, 0, 0.03) 0 1px 2px, rgba(0, 0, 0, 0.1) 0 12px 40px;

  /* Secondary button */
  --lo-btn-secondary-bg: rgba(10, 10, 10, 0.02);
  --lo-btn-secondary-ink: rgb(10, 10, 10);
  --lo-btn-secondary-border: 1px solid rgba(0, 0, 0, 0.08);

  /* Status families: a fill and an ink for each */
  --lo-success-fill: var(--success-background);
  --lo-success-ink: var(--text-success-primary);
  --lo-danger-fill: var(--danger-background);
  --lo-danger-ink: var(--text-danger-primary);
  --lo-alert-fill: var(--alert-background);
  --lo-alert-ink: var(--text-alert-primary);
  --lo-info-fill: var(--info-background);
  --lo-info-ink: var(--text-info-primary);
  --lo-purple-fill: var(--purple-background);
  --lo-purple-ink: lab(40% 56.41 -68.89);   /* derived: the site has no purple text colour */
  --lo-pink-fill: var(--pink-background);
  --lo-pink-ink: lab(42% 67.94 -7.12);      /* derived: the site has no pink text colour */

  /* The five value labels */
  --lo-label-observed: var(--lo-info-ink);
  --lo-label-owner-entered: var(--lo-ink);
  --lo-label-estimated: var(--lo-purple-ink);
  --lo-label-missing: var(--lo-pink-ink);
  --lo-label-stale: var(--lo-alert-ink);

  /* The five scenario states: ink for the icon, fill for the bar */
  --lo-state-fits: var(--lo-success-ink);
  --lo-state-fits-fill: var(--lo-success-fill);
  --lo-state-fits-tight: var(--lo-alert-ink);
  --lo-state-fits-tight-fill: var(--lo-alert-fill);
  --lo-state-shortfall: var(--lo-danger-ink);
  --lo-state-shortfall-fill: var(--lo-danger-fill);
  --lo-state-incomplete: var(--lo-pink-ink);
  --lo-state-incomplete-fill: var(--lo-pink-fill);
  --lo-state-stale: var(--lo-alert-ink);
  --lo-state-stale-fill: var(--lo-alert-fill);

  /* Focus ring (derived) */
  --lo-focus-ring: 0 0 0 2px var(--lo-card), 0 0 0 4px var(--interactive-accent-default);

  /* Spacing scale (derived, 4px base) */
  --lo-space-1: 4px;
  --lo-space-2: 8px;
  --lo-space-3: 12px;
  --lo-space-4: 16px;
  --lo-space-6: 24px;
  --lo-space-8: 32px;
  --lo-space-12: 48px;
  --lo-space-16: 64px;
}
```

Captured values are everything except the two lines marked "derived", the focus ring and the spacing scale.

### 2.2 The product look, dark theme (derived)

The dark theme is **derived, not captured**. Its page colour is the site's `--inverted-background`. Every other dark value was worked out for this spec and is checked in M08.

```css
[data-theme="dark"] {
  --lo-bg: var(--inverted-background);          /* lab(7.78% 0 0), captured */
  --lo-ink: oklch(0.97 0 89.876);
  --lo-ink-2: oklch(0.97 0 89.876 / 0.66);
  --lo-ink-3: oklch(0.97 0 89.876 / 0.5);

  --border-default: lab(100% 0 0 / .08);
  --border-interactive: lab(100% 0 0 / .14);
  --interactive-accent-default: oklch(0.97 0 89.876);
  --interactive-accent-hover: oklch(0.97 0 89.876 / 0.8);

  --lo-card: lab(12% 0 0);
  --lo-card-border: 1px solid lab(100% 0 0 / .08);
  --lo-card-shadow: none;
  --lo-muted: lab(16% 0 0);
  --lo-chip: oklch(0.97 0 0 / 0.1);

  --lo-btn-primary-bg: oklch(0.97 0 89.876);
  --lo-btn-primary-ink: rgb(10, 10, 10);
  --lo-btn-primary-border: 1px solid rgba(0, 0, 0, 0.12);
  --lo-btn-primary-shadow: none;
  --lo-btn-secondary-bg: rgba(255, 255, 255, 0.04);
  --lo-btn-secondary-ink: oklch(0.97 0 89.876);
  --lo-btn-secondary-border: 1px solid rgba(255, 255, 255, 0.12);

  /* Icon colours on dark surfaces. Three reuse the site's fill colours.
     Three are lightened so an icon keeps 3:1 on a dark chip. */
  --lo-success-ink: var(--success-background);
  --lo-alert-ink: var(--alert-background);
  --lo-pink-ink: var(--pink-background);
  --lo-danger-ink: lab(62% 67.65 48.75);
  --lo-info-ink: lab(64% 8.76 -65.79);
  --lo-purple-ink: lab(62% 56.41 -68.89);
}
```

Theme choice: the app follows the system setting at first. The owner can set light or dark in Settings. The choice is stored as a setting, and `data-theme` is set on the root element.

### 2.3 Tailwind theme

```ts
// apps/web/tailwind.config.ts
export default {
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    screens: { md: '768px', xl: '1440px' },   // base styles are the 375px layout
    extend: {
      colors: {
        bg: 'var(--lo-bg)',
        ink: { DEFAULT: 'var(--lo-ink)', 2: 'var(--lo-ink-2)', 3: 'var(--lo-ink-3)' },
        card: 'var(--lo-card)',
        muted: 'var(--lo-muted)',
        chip: 'var(--lo-chip)',
        line: { DEFAULT: 'var(--border-default)', strong: 'var(--border-interactive)' },
        accent: { DEFAULT: 'var(--interactive-accent-default)', hover: 'var(--interactive-accent-hover)' },
        success: { fill: 'var(--lo-success-fill)', ink: 'var(--lo-success-ink)' },
        danger: { fill: 'var(--lo-danger-fill)', ink: 'var(--lo-danger-ink)' },
        alert: { fill: 'var(--lo-alert-fill)', ink: 'var(--lo-alert-ink)' },
        info: { fill: 'var(--lo-info-fill)', ink: 'var(--lo-info-ink)' },
        purple: { fill: 'var(--lo-purple-fill)', ink: 'var(--lo-purple-ink)' },
        pink: { fill: 'var(--lo-pink-fill)', ink: 'var(--lo-pink-ink)' },
      },
      borderRadius: { card: '16px', inner: '13px', panel: '19.5px', chip: '10px', pill: '9999px' },
      boxShadow: {
        card: 'var(--lo-card-shadow)',
        button: 'var(--lo-btn-primary-shadow)',
        focus: 'var(--lo-focus-ring)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Inter Display"', 'Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        h1: ['60px', { lineHeight: '64px', letterSpacing: '-1px', fontWeight: '600' }],
        h2: ['40px', { lineHeight: '44px', letterSpacing: '-0.8px', fontWeight: '600' }],
        h3: ['24px', { lineHeight: '32px', letterSpacing: '-0.3px', fontWeight: '600' }],
        h4: ['18px', { lineHeight: '28px', fontWeight: '600' }],
        body: ['16px', { lineHeight: '24px', fontWeight: '400' }],
        small: ['14px', { lineHeight: '20px', fontWeight: '400' }],
        caption: ['12px', { lineHeight: '16px', fontWeight: '500' }],
      },
      spacing: { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 6: '24px', 8: '32px', 12: '48px', 16: '64px' },
      transitionDuration: { 1: 'var(--lo-dur-1)', 2: 'var(--lo-dur-2)', 3: 'var(--lo-dur-3)' },
      transitionTimingFunction: { out: 'var(--lo-ease-out)', 'in-out': 'var(--lo-ease-in-out)' },
    },
  },
};
```

This is the form for a `tailwind.config` file. The Tailwind version is pinned in M08. If M08 pins a version that defines its theme in CSS, the same names and values go into that theme block. To confirm (M08).

The motion variables (`--lo-dur-*`, `--lo-ease-*`) are defined in section 11.

### 2.4 Buttons, cards, panels and chips

| Element | Rule |
|---|---|
| Primary button | Background `--lo-btn-primary-bg`, text `--lo-btn-primary-ink`, border `--lo-btn-primary-border`, shadow `--lo-btn-primary-shadow`, radius 9999px, font `--lo-btn-font`. Height 44px, side padding 20px. One primary button per card at most |
| Secondary button | Background `--lo-btn-secondary-bg`, text `--lo-btn-secondary-ink`, border `--lo-btn-secondary-border`, radius 9999px, the same font and height |
| Hover | A primary button uses `--interactive-accent-hover` as its background. A secondary button uses `--border-interactive` as its border colour |
| Disabled | Opacity 0.4, no shadow, `aria-disabled="true"`. The reason is given in text next to the button, not only in a tooltip |
| Destructive | A secondary button with a danger icon and a plain verb ("Stop", "Forget", "Revoke"). Never a red filled button. A second step confirms it |
| Card | Background `--lo-card`, border `--lo-card-border`, radius 16px, shadow `--lo-card-shadow`, padding 24px (16px on a phone). An element nested in a card uses radius 13px |
| Muted panel | Background `--lo-muted`, radius 19.5px, no shadow. Used for a group of cards, a "not sent" list, or a note |
| Chip | Background `--lo-chip`, radius 10px, height 28px, side padding 10px, 14px text in `--lo-ink`, a 16px icon on the left |
| Divider | 1px in `--border-default` |
| Input | Background `--lo-card`, border 1px in `--border-interactive`, radius 13px, height 44px, 16px text. The label sits above the field, never only inside it as a placeholder |

### 2.5 The five value labels

Each label has a word, an icon and a colour. The word is always visible and is always in `--lo-ink`. The icon carries the colour.

| Label (contract value) | Word shown | Icon shape | Colour token | Family |
|---|---|---|---|---|
| `observed` | Observed | An eye | `--lo-label-observed` | Info |
| `owner_entered` | Owner-entered | A pencil | `--lo-label-owner-entered` | Neutral ink |
| `estimated` | Estimated | An "about equal" sign | `--lo-label-estimated` | Purple |
| `missing` | Missing | A dashed empty circle | `--lo-label-missing` | Pink |
| `stale` | Stale | A clock | `--lo-label-stale` | Alert |

An observed or stale value also shows its time ("Observed 2 hours ago"). The icon set is chosen in M08. The shapes above must be kept. To confirm (M08).

### 2.6 The five scenario states

| State (contract value) | Word shown | Icon shape | Icon colour | Bar fill | Bar pattern |
|---|---|---|---|---|---|
| `fits` | Fits | A tick in a circle | `--lo-state-fits` | `--lo-state-fits-fill` | Solid |
| `fits_tight` | Fits, tight | A warning triangle | `--lo-state-fits-tight` | `--lo-state-fits-tight-fill` | Diagonal lines |
| `shortfall` | Shortfall | A minus in a circle | `--lo-state-shortfall` | `--lo-state-shortfall-fill` | Crossed lines |
| `incomplete` | Incomplete | A dashed empty circle | `--lo-state-incomplete` | `--lo-state-incomplete-fill` | Dashed outline, no fill |
| `stale` | Stale | A clock | `--lo-state-stale` | `--lo-state-stale-fill` | Solid at half strength |

Rules for the two tables:

- Every bar has a 1px outline in the matching ink colour, so it can be seen without its fill colour.
- "Stale" looks the same as a label and as a state, because it means the same thing. "Missing" and "Incomplete" share a family, because an incomplete total is caused by a missing part.
- "Fits, tight" and "Stale" share the alert family. Their icons and words differ.
- A status colour is never used for running text. Words are in `--lo-ink` or `--lo-ink-2`.

### 2.7 The event look (video cards and README banner only)

These values are used by M18 for three images: the video title card, the video end card and the README banner. They are never imported by `apps/web`. No screen of the app uses them.

```css
/* docs/submission only. Not part of the app. */
.event-card {
  --ev-red: rgb(226, 36, 27);
  --ev-ink: rgb(20, 13, 10);
  --ev-cream: rgb(255, 243, 225);
  --ev-yellow: rgb(255, 197, 49);
  --ev-font: "Bricolage Grotesque", system-ui, sans-serif;   /* weight 800 */
  --ev-display: Anton, Impact, sans-serif;                   /* uppercase */
  --ev-btn-border: 2px solid rgb(20, 13, 10);
  --ev-btn-radius: 12px;                                     /* the site uses 10px to 14px */
  --ev-btn-shadow: rgb(20, 13, 10) 3px 3px 0 0;
  --ev-card-radius: 22px;

  background-color: rgb(226, 36, 27);
  background-image: linear-gradient(rgb(20, 13, 10) 18%, rgba(20, 13, 10, 0) 55%);
  color: rgb(255, 243, 225);
}
```

Where the source files of these images live is to confirm (M18).

## 3. Typography

| Role | Family | Size and line height | Weight | Letter spacing | Source |
|---|---|---|---|---|---|
| Body | `Inter` | 16px / 24px | 400 | 0 | Captured |
| h1 | `"Inter Display"` | 60px / 64px | 600 | −1px | Size, weight and spacing captured. Line height derived |
| h2 | `"Inter Display"` | 40px / 44px | 600 | −0.8px | Size, weight and spacing captured. Line height derived |
| h3 | `"Inter Display"` | 24px / 32px | 600 | −0.3px | Derived |
| h4 | `Inter` | 18px / 28px | 600 | 0 | Derived |
| Small | `Inter` | 14px / 20px | 400 | 0 | Derived |
| Caption | `Inter` | 12px / 16px | 500 | 0 | Derived |
| Button | `Inter` | 16px / 24px | 500 | 0 | Captured |

Sizes on a phone (below 768px). These are derived.

| Role | Size and line height | Letter spacing |
|---|---|---|
| h1 | 36px / 40px | −0.6px |
| h2 | 28px / 34px | −0.4px |
| h3 | 20px / 28px | −0.2px |
| Body and smaller | Unchanged | Unchanged |

Rules:

- **Tabular figures for amounts.** Every amount, date column and count uses `font-variant-numeric: tabular-nums`. Amounts in a column are right-aligned.
- **The page formats nothing.** An amount is formatted by `formatMoney` in the core. The page never rounds, adds or converts.
- **A shortfall** is shown with a real minus sign and a word: "−150.00" and "Shortfall". It is never shown by colour alone.
- **Another currency.** An amount in another currency is shown in its own currency beside any conversion, with the conversion time. A foreign price is never shown as a local price.
- **Fonts are bundled with the app.** `Inter` and `Inter Display` ship as font files inside the app bundle and are declared with `@font-face` from local files. No font is loaded from a network. The outbound inspection (T25) would show a font request, and there must be none. The folder for the font files and the check of their licence file are to confirm (M08).
- **Fallback.** If a bundled font fails to load, the stack falls back to `system-ui`. Layout must still hold.
- **Text size.** The page must stay usable when the reader sets text to 200%. Nothing is clipped and nothing overlaps.
- **Line length.** Running text is at most 72 characters wide.
- The event fonts (`Bricolage Grotesque`, `Anton`) are used only inside the three images of section 2.7. They are not bundled with the app.

## 4. Layout and navigation

### 4.1 Three layouts

The layouts are tested at 375, 768 and 1440px (T27).

| Width | Name | Frame |
|---|---|---|
| Below 768px (designed at 375px) | Phone | One column. A top bar 56px high. A bottom bar 56px high plus the safe area. Side padding 16px |
| 768px to 1439px (designed at 768px) | Medium | A navigation rail 80px wide on the left, with an icon and a short text label for each item. A top bar. Content in one or two columns. Side padding 24px |
| 1440px and wider (designed at 1440px) | Wide | A sidebar 240px wide. A top bar. Content up to 1200px wide on a 12-column grid with 24px gutters |

### 4.2 Primary navigation

> Replaced 19 Dec 2026 by `docs/DECISIONS.md` D-chat-nav: the sidebar lists conversations grouped by workspace, and the screens below move to a "Library" group. There is no phone tab bar. The table is kept for the screen numbers it cites.

| Order | Item | Opens | Wide and medium | Phone |
|---|---|---|---|---|
| 1 | Today | Screen 1 | Sidebar | Bottom bar |
| 2 | Cases | Screen 9 | Sidebar | Bottom bar |
| 3 | Plans | Screen 11, the Planner. The mapping of "Plans" to the Planner is to confirm (M22) | Sidebar | More |
| 4 | Watchlist | Screen 7 | Sidebar | Bottom bar |
| 5 | Decisions | Screen 13 | Sidebar | More |
| 6 | Vaults | Screen 19 | Sidebar | More |

The phone bottom bar holds exactly four items: Today, Cases, Watchlist, More. Every item has an icon and a text label. The current item is marked with `aria-current="page"`, a filled icon and a 2px bar. It is never marked by colour alone.

### 4.3 Always reachable

These four controls sit in the top bar at every width, on every screen.

| Control | Shows | Does |
|---|---|---|
| Role switcher | The current role, in words. A display name is masked in private display | Opens the list of roles on this install. Changing to another person's profile needs that profile's local sign-in. Whether the list holds profiles, workspaces or both is to confirm (M08 with M21) |
| Private display toggle | A switch with the words "Private display" and its state, on or off | Section 12 |
| Approval inbox | An inbox icon, the word "Approvals" at wide width, and a count of items waiting. The count excludes workspaces the role cannot see | Opens screen 16 |
| Panic lock | A lock icon and the word "Lock" | Locks at once. Section 5.1 and screen 22 |

On a phone the top bar shows the four controls as icons. Each has an accessible name, and each is at least 44px by 44px.

### 4.4 Where the other screens are

| Screen | Reached from |
|---|---|
| Capture | "Add a decision" on Today and Cases |
| Compare, Plan impact, Opinions, Decide | Tabs inside a case, in that order |
| Receipt | The "Receipt" link in a case header, and the sidebar footer. On a phone: More |
| Memory, Scorecard | Tabs on the Decisions screen. To confirm (M30) |
| Agent progress | The "Progress" link in a case header |
| Voice question | The microphone button in the top bar of the Asset view and of a case. To confirm (M32) |
| Workspace set-up | "New workspace" on the Vaults screen |
| Settings and Connections | The sidebar footer. On a phone: More |
| Recovery | Settings, and the lock screen itself |

The phone "More" sheet lists: Plans, Decisions, Vaults, Receipt, Settings. The exact list is to confirm (M08).

### 4.5 Frame rules

- The first focusable element on every screen is a "Skip to content" link.
- Each screen has one `h1`. The browser or window title is the screen name. In private display the title carries no case name.
- A case header shows: the case title, the workspace, the state (`open`, `waiting`, `watching`, `done` as "Open", "Waiting", "Watching", "Done"), and the links "Receipt" and "Progress".
- A banner across the top reports one of these, when true: locked, offline, a key not set up. Only one banner shows at a time, in that order of priority.
- A dialog is used only to confirm a destructive step, to show a recovery key, and for the text preview before a draft. Everything else is a page or a panel.
- There is no floating button for a chat, an assistant or a prompt. The composer of the chat thread (D-chat-thread) is part of the thread column, not a floating control, and there is no command palette.

## 5. Components

### 5.1 Fixed components

These are ordinary React views. None of them is in the OpenUI library. The model cannot place, change or remove any of them.

#### ValueLabel

| | |
|---|---|
| Purpose | Shows the label of one value |
| Input | `label` (one of the five), an optional time, an optional evidence ID |
| Renders | The icon of section 2.5, the word, and the time when there is one. With an evidence ID the chip is a button that opens the source |
| Rule | The word is always visible. There is no icon-only form |
| Accessible name | "Observed, 2 hours ago", "Missing", and so on |
| Test | It renders text and an icon for all five labels (M08) |

#### Today lists

| | |
|---|---|
| Purpose | The four lists of the Today screen |
| Sections, in order | "Decisions" (at most three), "Waiting", "Watching", "Done" |
| One row shows | Workspace, case title, deadline, last check, the consequence of waiting, the next safe action |
| Row states | Normal. Stale: "Last checked 14 hours ago" with the stale label. Alert: "Target met, 150 short". The numbers in these two strings are the plan's examples. The real time and the real amount come from code |
| Row actions | Open. Snooze until a chosen time. Refresh |
| Rule | It renders with no model. The alert text is built in code |

#### ReceiptPanel

| | |
|---|---|
| Purpose | Shows what left the device and what did not |
| First list | One row for each outside call: provider and endpoint, the names of the fields sent, time, latency, billed cost, status |
| Second list, headed "Not sent" | Envelope, trip amounts, names, invoice image, calendar |
| Actions | Filter by case. Copy a row |
| Rule | Rows are written by the application at the moment of the call. A "fields sent" entry is a field name, never a value. Nothing in this panel can be edited |
| Private display | Whether the billed cost of a lookup is masked is to confirm (M08). It is a provider price, not a figure of the owner's |

#### Decide confirmation

| | |
|---|---|
| Purpose | The final step that records a choice |
| Shows | The chosen option, the reason, the check-in date, and the line "Saving does not send or buy anything." |
| Buttons | "Save decision" (primary). "Back" (secondary) |
| Rule | It is never inside a generated layout. Its tree contains no `Renderer` |

#### Approval card

| | |
|---|---|
| Purpose | One item in the Approval inbox |
| Shows | Recipient, item, quantity, amount, the exact message, permissions, validity (when the approval expires) |
| Buttons | "Approve", "Reject", "Edit" |
| States | Waiting. Changed: "This changed after you approved it. Review the new version." with before and after side by side. Expired: "This approval has expired." Used: "Already used." |
| Rule | An edit makes the approval invalid, and a new decision is needed. Never model-generated |

#### Standard view

| | |
|---|---|
| Purpose | The fixed layout of any case. It appears whenever a generated screen is unavailable |
| Tag | The words "Standard view" at the top, as text with an icon |
| Reason line | One of: "The generated view is unavailable." / "The model endpoint is not set up." / "The model endpoint could not be reached." / "The reply could not be used." / "This workspace uses fixed views only." |
| Layout, in order | Label legend. Options, each with its figures, labels and state. Plan: envelope and components, with locked and optional marked. Opinions: three columns with their coded reason text. Evidence list. Open questions. A "Decide" button |
| Rule | It reads the same data as the generated screen. Drafts are kept when it appears. It makes no model call |

The reason line maps to `FallbackReason` in this order: `generator_unavailable`, `not_set_up`, `endpoint_unreachable`, `invalid_twice`, `route_none`.

#### Connections form

| | |
|---|---|
| Purpose | Lets the owner type each key |
| One row | The service name, a status ("Set" or "Not set up"), a password field, "Save" and "Remove" |
| Rule | A saved key is written through the `SecretStore` port. The field empties after saving. A key is never shown again, never kept in page state, and never put in web storage. `GET /v1/connections` returns booleans only |
| Model row | Also shows the endpoint address and the model name, and the word "hosted" or "self-hosted". Never "on-device" |
| Rows | Monid. The model endpoint. The local model endpoint (optional) |

#### Private display mask

| | |
|---|---|
| Purpose | Hides amounts and names during screen sharing and recording |
| How | Every amount and every name is rendered through one mask wrapper. With private display on, the wrapper renders a fixed-width block and the hidden text "Hidden". The real text is not in the DOM and not in the accessibility tree |
| Rule | A masked value cannot be revealed by hover, focus, selection or copy. Section 12 has the full list |

The name of the wrapper is to confirm (M08).

#### Panic lock control

| | |
|---|---|
| Purpose | Stops new grants, outside operations and learning at once |
| Where | The top bar of every screen, at every width |
| Press | The lock is applied first. No confirmation dialog stands in the way. A banner then reads "Locked. Only saved data can be read." |
| While locked | Every control that reaches outside is disabled, with the reason "Locked" beside it. Local reads still work |
| Unlock | "Unlock" asks for local sign-in |

### 5.2 OpenUI library components

Rules for all 30 components:

- **Props are IDs and labels only.** No prop carries an amount, a price, a currency symbol or a person's name. A program with an argument that looks like an amount is rejected before it reaches the screen.
- **A view loads its own figures.** It takes the ID, asks the `DataClient` from React context, and renders what code returns.
- **Every ID is checked.** An ID that the server did not supply is rejected in validation. An unknown ID never reaches a view.
- **Actions.** A component may emit only these five: `decide`, `open_evidence`, `mark_opinion_not_useful`, `refresh_lookup`, `exclude_offer`. Anything else is dropped. No action name is added. A control that is not one of the five is owned by the component and calls the `DataClient` itself.
- **Each generation sees the core group and one extension.**

States every component has:

| State | What shows |
|---|---|
| Loading | A skeleton of the card's own shape. Hidden text: "Loading" |
| Loaded | The content |
| No data yet | The card's own empty line, given below |
| Load failed | "Could not load this card." and a "Try again" button. The rest of the screen stays |
| Stale | The stale label and the time of the last good value |
| Masked | Amounts and names hidden (section 12) |

Signatures: the eleven signatures marked "Plan" are from plan section 05. Every other signature is **proposed here** and is confirmed in the module named in the last column. A proposed signature may change. The rule "IDs and labels only" may not.

#### Core group

| Component | Signature the model writes | Loads by ID | Own states | Actions | Source |
|---|---|---|---|---|---|
| `Screen` (root) | `Screen(title, blocks)` | Nothing. It is the page frame, the heading and the label legend | Empty `blocks`: rejected in validation | None | Plan. M04 |
| `OpinionColumns` | `OpinionColumns(mirror, advisor, challenger)` | Nothing. Three fixed columns headed "Mirror", "Advisor", "Challenger". One column on a phone | None of its own | None | Plan. M04 |
| `Opinion` | `Opinion(stance, reasons, evidenceIds)` | The evidence named by `evidenceIds` | Abstained: "Not enough evidence". Mirror with too little history: "I need more comparable decisions". Marked not useful: dimmed, with "Marked not useful" | `mark_opinion_not_useful`, `open_evidence` | Plan. M04 |
| `EvidenceChip` | `EvidenceChip(sourceId, label, kind)` | The evidence record | Untrusted text: shown as quoted text with the note "Quoted from the source" | `open_evidence` | Plan. M04 |
| `DecisionBar` | `DecisionBar(caseId, optionIds)` | The options of the case that are still valid | An invalid option is disabled, with its reason in text | `decide` | Plan. M04 |
| `Timeline` | `Timeline(caseId)` | The dated events of the case | No events: "Nothing has happened yet." | `open_evidence` | Proposed. M04 |
| `OpenQuestion` | `OpenQuestion(label, evidenceIds)` | The evidence named | Answered: removed on the next generation | `open_evidence` | Proposed. M04 |

Notes on the core group:

- `Opinion.stance` is one of `repair`, `replace`, `wait`, `question`, `insufficient_history` in the first case. It must equal the stance computed in code. The stance set for the other templates is to confirm (M22).
- `Opinion.reasons` holds at most three short strings. They are model-written labels. They may not contain an amount or a name.
- `EvidenceChip.kind` is one of the five labels. The chip always shows the label stored with the evidence. What happens when `kind` differs from the stored label (a validation error, or the stored label wins silently) is to confirm (M04).
- `DecisionBar` opens the fixed Decide screen with the option preselected. It records nothing itself.
- `OpenQuestion.label` is a question in words. An unverified concern is always a question, never a statement.

#### Repair or replace

| Component | Signature the model writes | Loads by ID | Own states | Actions | Source |
|---|---|---|---|---|---|
| `BudgetEnvelope` | `BudgetEnvelope(caseId)` | The scenarios of the case: remaining and state for each | One bar per scenario with the state word. Withdrawn scenario: its reason in text. Currency mismatch: no bar, and the offer shown apart in its own currency | None. It owns the price slider, the upgrade toggle, the trip-date lock and undo. All four recalculate in the page | Plan. M04 |
| `OfferCard` | `OfferCard(offerId)` | Price, currency, store, condition, rating, time observed, source, labels | Incomplete: "Incomplete" and "Not ranked". Excluded: collapsed, with "Excluded" and "Include again". Possible match: "Different variant". Used or refurbished: the condition word is always shown | `open_evidence`, `exclude_offer`, `refresh_lookup` | Plan. M04 |
| `RepairShopCard` | `RepairShopCard(shopId)` | Name, rating, review count, distance | It always carries the line "A rating is not a quote." | `open_evidence` | Plan. M04 |
| `TripCostCard` | `TripCostCard(caseId)` | The trip components, each marked "Locked" or "Optional" with a word and an icon | An optional part past its refund date: "Refund ended on {date}" | None | Plan. M04 |
| `TripMap` | `TripMap(caseId)` | The route and the repair shops | Not loaded: a panel that names the tile provider and says "Loading the map sends tile coordinates.", with a "Load map" button. Offline: "The map is unavailable offline." | `open_evidence` | Plan. M04 |
| `WatchCard` | `WatchCard(watchId)` | The watch and its real observations | First day: "tracking since today". Paused, stopped, capped. Manual change. Gap | `refresh_lookup` | Plan. M04 |
| `AssetCard` | `AssetCard(assetId)` | Brand, model number, purchase date, evidence | Not confirmed: "Confirm the model number to continue." | `open_evidence` | Proposed. M22 |
| `DowntimeCard` | `DowntimeCard(caseId)` | The low, base and high downtime cost | No daily figure from the operator: "Add the loss per day to see downtime cost." | None | Proposed. M22 |
| `FitCheck` | `FitCheck(caseId)` | The clearance on each axis | A measurement is unknown: "Unknown fit" | None | Proposed. M22 |

Notes:

- The "Different variant" and "Include again" controls on `OfferCard` are not among the five actions. The card calls `PATCH /v1/cases/{id}/offers/{offerId}` through the `DataClient` for both.
- The tile provider for `TripMap` is to confirm (M10). Every tile request is written to the Receipt.
- `WatchCard` belongs to this group in M04 and to "Buy or wait" in the plan's group table. It is one component.

#### Buy or wait

This group reuses `OfferCard`, `WatchCard` and `BudgetEnvelope` exactly as above. It adds no component. For this template the bars of `BudgetEnvelope` show the options buy, wait, watch and drop. To confirm (M22).

#### Renew or cancel

| Component | Signature the model writes | Loads by ID | Own states | Actions | Source |
|---|---|---|---|---|---|
| `RenewalCard` | `RenewalCard(caseId)` | Renewal date, price, term, usage evidence if any | No usage evidence: "No usage evidence. Email silence does not prove the plan is unused." | `open_evidence` | Proposed. M22 |
| `CostTimeline` | `CostTimeline(caseId)` | The subscription cost over the chosen horizon, the next renewal date, the term | No horizon chosen: "Choose a period to see the cost." | None | Proposed. M22 |
| `OfficialLink` | `OfficialLink(evidenceId, label)` | The link the owner supplied | No link: "Add the provider's official page." | `open_evidence` | Proposed. M22 |

`OfficialLink` never takes an address from the model. The address comes from the evidence record. The label is words only.

#### Recover money

| Component | Signature the model writes | Loads by ID | Own states | Actions | Source |
|---|---|---|---|---|---|
| `LedgerMatch` | `LedgerMatch(obligationId)` | The obligation, its allocations and its candidate rows | A candidate is called "Possible match", never "Match", until a reference confirms it. A repeated charge is "Possible duplicate". The word fraud is never used | `open_evidence` | Proposed. M22 |
| `OpenAmount` | `OpenAmount(obligationId)` | Amount due, allocated credits, open amount | Closed: one of "Verified", "Owner-reported", "Denied", "Withdrawn", "Unresolved" | None | Proposed. M22 |
| `FollowUpDraft` | `FollowUpDraft(caseId)` | Whether a draft exists and its state | No draft: "No draft yet." Paused: "Paused: a reply arrived. Review before you continue." Handed off: "Handed off on {date}. Not confirmed as sent." | None. "Open draft" opens the fixed draft editor | Proposed. M22 |

#### Book or hold

This group reuses `TripCostCard` and `TripMap`.

| Component | Signature the model writes | Loads by ID | Own states | Actions | Source |
|---|---|---|---|---|---|
| `ItineraryBoard` | `ItineraryBoard(caseId)` | Day cards, conflict markers, change history | A locked day shows "Locked" and cannot be dragged. A generated suggestion can never move it | None. Moving a day is the owner's own drag, or the "Move earlier" and "Move later" buttons | Proposed. M22 |
| `RefundTerms` | `RefundTerms(componentId)` | The refund terms of one component and their source | No terms stored: "No refund terms on file." Ended: "Refund ended on {date}" | `open_evidence` | Proposed. M22 |

#### Resolve a conflict

| Component | Signature the model writes | Loads by ID | Own states | Actions | Source |
|---|---|---|---|---|---|
| `ConflictCard` | `ConflictCard(caseId)` | The two commitments, who is affected, which one is locked | One side locked: "Locked" on that side | `open_evidence` | Proposed. M22 |
| `BusyBlocks` | `BusyBlocks(caseId)` | Busy intervals only | No calendar imported: "Import a calendar file to see busy times." Shared from another workspace: "Busy times only. Titles and attendees are not shared." | None | Proposed. M22 |

#### Review a judgement

| Component | Signature the model writes | Loads by ID | Own states | Actions | Source |
|---|---|---|---|---|---|
| `DiffSummary` | `DiffSummary(caseId)` | The proposal and the changed files of a read-only repository | No repository chosen: "Choose a local repository. It is read only." | `open_evidence` | Proposed. M22 |
| `Contradictions` | `Contradictions(caseId)` | Pairs of evidence that disagree | None found: "No contradiction found in the stored evidence." | `open_evidence` | Proposed. M22 |
| `ThesisCard` | `ThesisCard(caseId)` | The owner's written thesis, its conditions, and which are met, with the source time of each price | No thesis: "Write your thesis and its conditions first." | `open_evidence` | Proposed. M22 |
| `CashScenario` | `CashScenario(caseId)` | Available cash, runway, the period and its rows | No period chosen: "Choose a period to see runway." Outstanding invoices are listed apart under "Not counted as cash" | None | Proposed. M22 |

`ThesisCard` uses no buy or sell wording and has no order control. It reports which of the owner's own written conditions are met.

## 6. Screens

Screens 1 to 8 are the first case (plan section 04). Screens 9 to 22 are the whole product (plan section 23).

Rules for every screen:

- Each screen has four states: empty, loading, error and success. All four are built and tested.
- A string in quotation marks is exact. A word in braces, such as `{date}`, is filled in by code.
- "Fixed" means an ordinary view with no model. "Generated" means the model composes the screen from the library, and the Standard view stands in when it cannot.
- A generated screen in its loading state shows the page frame, a skeleton and the text "Preparing this view…". When generation ends, the screen shows the generated layout or the Standard view. How long the app waits is to confirm (M06).
- When the app is locked, every screen shows the banner "Locked. Only saved data can be read." and disables its outside controls.
- Every control below has a route in `02-TDD.md` section 6. Snooze and archive are edits through `PATCH /v1/cases/{id}`. "Not useful" is `POST /v1/cases/{id}/opinions/{role}/feedback`. Exclude, "Include again" and "Different variant" are `PATCH /v1/cases/{id}/offers/{offerId}`. A key is saved or removed with `PUT` and `DELETE /v1/connections/{service}`. The Approval inbox lists with `GET /v1/actions?state={state}`. A voice question is `POST /v1/voice/questions`. This spec invents no route. If a control needs one that is not in that section, it is added by the contract change rule in `WORK-SPLIT.md`.

### 6.1 Shared strings

**A lookup.** The text depends on `LookupResult.status`.

| Status | Text | From |
|---|---|---|
| `ok` | The value, labelled "Observed", with its time | Plan |
| Still running | "Checking…" | Plan |
| `no_result` | "No result from this source" | Plan |
| `blocked_cap` | "Paused at your spending cap" | Plan |
| `above_cost_cap` | "Not run: above the cost cap" | Plan |
| `not_set_up` | "Price lookup is not set up" | Plan |
| `credit_used_up` | "Lookup credit used up" | Plan |
| `timeout_stale` | "Source timed out" | Plan |
| `failed` | "Source unavailable" | Plan |
| `rate_limited` | "Too many requests. Try again in {seconds} seconds." | This spec |
| `endpoint_retired` | "Source unavailable". To confirm (M07) | This spec |
| The device is offline | "Unavailable offline" | This spec |

After any status other than `ok`, the last dated value stays on screen with the stale label, and the card offers "Enter a figure by hand". A failed lookup is never shown as "all clear". With `not_set_up`, the card also links to "Open Connections". No canned result ever appears.

**An error code.**

| Code | Text | Behaviour |
|---|---|---|
| `VALIDATION_FAILED` | A line under each wrong field, such as "Enter a model number." | Focus moves to the first wrong field |
| `CONFLICT_STALE_REVISION` | "This changed while you were editing. Reloaded. Check what changed." | The record reloads and the changed fields are marked |
| `NOT_FOUND` | "Not found." | The same text whether or not the record exists somewhere else |
| `SCOPE_DENIED` | "Your role does not allow this." | Nothing about the record is shown |
| `NOT_SET_UP` | "Not set up." | Manual entry and a link to Connections |
| `SOURCE_UNAVAILABLE` | "Source unavailable" | The last dated value stays, as stale |
| `RATE_LIMITED` | "Too many requests. Try again in {seconds} seconds." | The control re-enables after that time |
| `COST_CAP_EXCEEDED` | "Not run: above the cost cap" and "Cap: {cap}. Estimate: {estimate}." | Nothing ran. Nothing was charged |
| `CURRENCY_MISMATCH` | "This offer is in another currency. It is shown in its own currency and is not compared." | The offer sits outside the comparison |
| `MODEL_ROUTE_NONE` | "This workspace uses fixed views only." | The Standard view or a fixed view |
| `LOCKED` | "Locked. Only saved data can be read." | Outside controls are disabled |
| `APPROVAL_INVALID` | "This changed after you approved it. Review the new version." | The new preview is shown |
| `INTERNAL` | "Something went wrong. Details are in the local log on this device." | No private value is in the message |

### Screen 1. Today

| | |
|---|---|
| Purpose | Show up to three decisions that need the owner now, then what is Waiting, Watching and Done |
| Kind | Fixed. It renders with no model |
| Desktop | A header with the `h1` "Today", a primary button "Add a decision" and a secondary button "Refresh". Left, 8 of 12 columns: the "Decisions" cards. Right, 4 of 12 columns: the "Waiting", "Watching" and "Done" lists |
| Phone | One column. "Decisions" first. The other three sections follow as collapsed lists with their counts |

| State | What shows |
|---|---|
| Empty | "No open decisions. Add one." and the button "Add a decision" |
| Loading | Skeleton rows. Hidden text: "Loading your decisions" |
| Error | "Could not load your decisions. Your data is still on this device." and "Try again" |
| Success | The lists. Each row: workspace, case title, deadline, last check, the consequence of waiting, the next safe action |

Row variants in the success state:

- Stale: "Last checked 14 hours ago", with the stale label. The number is the plan's example. The real time comes from code.
- Alert: "Target met, 150 short". Opening the case shows the full line "Target met. Replacing now leaves you 150.00 short." The amount is whatever `formatMoney` returns. The good price and the shortfall are always shown together. No button offers to buy.
- A gap: "No checks between {time} and {time}. The device was asleep or off."

Actions: open a case. Snooze until a chosen time. Refresh. Add a decision.

### Screen 2. Capture

| | |
|---|---|
| Purpose | Get the appliance and the figures in |
| Kind | Fixed form. Reading runs on the device |
| Desktop | Two columns. Left: the file, with the regions that were read drawn over it. Right: the form |
| Phone | One column. A "Take a photo" button and a "Choose a file" button. The file preview can be folded away. The form follows |

Fields, in order: "Brand", "Model number", "Purchase date", "Amount paid". Then "Repair quote", "Quote valid until", "What the quote includes". Then "Budget envelope". Then the trip components, each with a name, an amount, a "Locked" or "Optional" switch, and "Refundable until".

A value read from the file carries the label "Observed" and its region. A value the owner types or corrects carries "Owner-entered". To confirm (M10 with M12).

| State | What shows |
|---|---|
| Empty | Desktop: "Drop a PDF or a photo of the invoice here, or type the model number." Phone: "Take a photo of the invoice, choose a file, or type the model number." |
| Loading | "Reading the invoice on this device…" |
| Error | Reading is not set up: "Type the model number", with the note "Invoice reading is not set up on this device." The file cannot be read: "This file could not be read. Type the fields instead." |
| Success | The fields are filled. A low-confidence character is highlighted, with "Check the highlighted characters." Once the owner confirms: "Model number confirmed." and the primary button "Open the case" |

Rule: until the model number is confirmed, the line "Confirm the model number to continue." shows under the field, and every later step is disabled. Typed entry is always available.

Actions: drop, choose or photograph a file. Confirm or correct each field. Add or remove a trip component. Lock a component. Open the case.

### Screen 3. Compare

| | |
|---|---|
| Purpose | Put repair, replace and resale side by side |
| Kind | Generated. The model chooses which cards and evidence to show, and their order, from IDs the server gave it |
| Desktop | The page frame, then the blocks in the program's order. Cards flow three across. A wide block (`BudgetEnvelope`, `OpinionColumns`, `TripMap`, `Timeline`, `DecisionBar`) spans the full width |
| Phone | One column, in the program's order |

What the cards show: Replace is the live offer, with store, price, currency, condition, rating, time observed and source. Repair is the owner's quote, plus nearby repair shops with their ratings. Resale is sold prices for the same model, with the word "Used". Which component carries the resale prices is to confirm (M10).

| State | What shows |
|---|---|
| Empty | "No offers yet. Run a price lookup, or enter a figure by hand." with the buttons "Look up prices" and "Enter a figure" |
| Loading | "Preparing this view…" over a skeleton. A card that is waiting on a lookup shows "Checking…" |
| Error | The Standard view, with its tag and its reason line. A lookup that failed shows its text from section 6.1 on its own card |
| Success | The generated layout |

Rules on this screen:

- Before the first lookup, a panel names what will be sent: "Sends: model number, market. Does not send: your budget, your trip, names, the invoice." and the cost cap.
- An offer with a missing delivered total reads "Incomplete" and "Not ranked". It is never marked cheapest.
- A different model or condition is excluded, or carries "Different variant". It is never swapped in.
- When two sources disagree, both are shown with their times. Neither is marked preferred.

Actions: open the source (`open_evidence`). Exclude an offer (`exclude_offer`). Refresh a price (`refresh_lookup`). Mark an offer as a different variant (a control of the card).

### Screen 4. Plan impact

| | |
|---|---|
| Purpose | Show the effect of each option on the trip and the envelope |
| Kind | The block is placed by the model. Its contents and its arithmetic are code |
| Desktop | `BudgetEnvelope` across the full width: one bar per scenario, with the remaining amount and the state word. Below, two columns: `TripCostCard` and `TripMap` |
| Phone | One column: the bars stacked, then the controls, then the trip costs, then the map |

| State | What shows |
|---|---|
| Empty | "Add your envelope and your trip costs to see the effect." and the button "Go to Capture" |
| Loading | Skeleton bars |
| Error | Currency mismatch: "This offer is in another currency. It is shown in its own currency and is not compared." Any other failure: the Standard view |
| Success | One bar for each scenario: repair, replace, replace without the upgrade |

Variants in the success state:

- A withdrawn scenario: "Withdrawn: the upgrade refund ended on {date}."
- A stale quote: the repair bar reads "Stale", with "The quote ended on {date}."
- A price that changed since the saved preview: the tag "Out of date" and the line "Prices changed. Recalculated."

Controls, all owned by `BudgetEnvelope`:

| Control | Label | Behaviour |
|---|---|---|
| Slider | "Replacement price" | Recalculates in the page. No model call. No outside call. The figure reads "What-if price" while it differs from the observed price. Which of the five labels a what-if figure carries is to confirm (M03 with M10) |
| Toggle | "Keep the upgrade" | The same |
| Lock | "Lock trip dates" | A locked component can never be removed by a suggestion |
| Button | "Undo" | Restores exactly the saved plan |

The slider can also be moved with the arrow keys and has a number field beside it.

### Screen 5. Opinions

| | |
|---|---|
| Purpose | Show three separate opinions: Mirror, Advisor, Challenger |
| Kind | Generated wording over stances that code computes |
| Desktop | Three equal columns |
| Phone | One column, in the order Mirror, Advisor, Challenger |

Each column shows a stance tag, up to three reasons, and the evidence it used.

| Stance | Tag text |
|---|---|
| `repair` | "Repair" |
| `replace` | "Replace" |
| `wait` | "Wait" |
| `question` | "Question" |
| `insufficient_history` | "I need more comparable decisions" |

| State | What shows |
|---|---|
| Empty | "Confirm the model number and add a quote to see opinions." |
| Loading | "Preparing this view…" over three skeleton columns |
| Error | The Standard view. Each column shows its coded reason text in place of the generated wording |
| Success | Three columns |

Rules:

- Any opinion can say "Not enough evidence".
- The Mirror reads "I need more comparable decisions" until real history exists. When it uses history it says how much: "Based on {count} of your past decisions."
- The Challenger never states a fee that is not in the evidence. An unverified concern is written as a question.
- In evaluation mode this screen stays closed until the first choice is saved (screen 15).

Actions: open any evidence chip (`open_evidence`). Mark an opinion "Not useful" (`mark_opinion_not_useful`).

### Screen 6. Decide

| | |
|---|---|
| Purpose | Record the choice, the reason and a check-in date |
| Kind | Fixed. It is never part of a generated layout. Its tree contains no `Renderer` |
| Desktop | One card, 6 of 12 columns, centred. The options as a radio group. "Reason" as a plain text area. "Check-in date" as a date field. The watch setting. The line "Saving does not send or buy anything." The buttons |
| Phone | One column. "Save decision" stays in view at the bottom |

| State | What shows |
|---|---|
| Empty | "No option is ready. Add a quote or an offer first." |
| Loading | While saving: "Saving…" on the button, which is disabled |
| Error | "Choose an option." "Pick a check-in date." Or the stale-revision text of section 6.1 |
| Success | "Decision saved. Nothing was sent or bought." |

An option that is no longer valid stays in the list, disabled, with its reason: "Repair: the quote ended on {date}." or "Replace: the delivery cost is missing."

Actions: choose "Repair", "Replace" or "Wait". "Save decision". "Create a draft quote request", which opens the draft editor and can only copy the text or open the owner's mail app. Set the watch: "Pause", "Keep" or "Stop".

The "Reason" field is a record for the owner. It has no send button and it is not sent anywhere.

### Screen 7. Watchlist

| | |
|---|---|
| Purpose | Show each saved watch and its real observations |
| Kind | A fixed list that reuses the `WatchCard` view directly. To confirm (M10) |
| Desktop | A table: model, market, condition, target, last check, next attempt, cost spent. Selecting a row opens its observations beside it |
| Phone | A list of cards. Opening one shows its observations below |

| State | What shows |
|---|---|
| Empty | "No watches yet. Set one from a case." |
| Loading | Skeleton rows |
| Error | "Could not load your watches. Your data is still on this device." and "Try again" |
| Success | The watches. For each: model, market, condition, target, last check, next attempt, observations with their times, and the cost spent on checks |

Variants in the success state:

- First day: "tracking since today". Only real observations are plotted. Nothing is drawn as a forecast.
- A target met because the owner edited the threshold: the tag "Manual change".
- Paused at the cap: "Paused at your spending cap".
- A gap: "No checks between {time} and {time}. The device was asleep or off."
- On a phone: "Next attempt: when the phone allows a background check."

Before a watch is switched on, the card shows: "Sends: model number, market." and "Estimated cost: {amount} a day. Cap: {cap}."

Actions: change the target. Pause. Stop. "Check now".

### Screen 8. Receipt

| | |
|---|---|
| Purpose | Show what left the device and what did not |
| Kind | Fixed. `ReceiptPanel` |
| Desktop | A filter by case. A table: provider and endpoint, fields sent, time, latency, billed cost, status. Below it, a muted panel headed "Not sent" |
| Phone | One card per call. The "Not sent" panel follows |

| State | What shows |
|---|---|
| Empty | "No outside calls yet. Nothing has left this device for this case." |
| Loading | Skeleton rows |
| Error | "Could not load the receipt." and "Try again" |
| Success | One row for each outside call, and the "Not sent" list |

A row for the model endpoint says what it carried: "States, IDs and labels. No amounts." A row for map tiles reads "Tile coordinates".

Actions: filter by case. Copy a row.

### Screen 9. Cases

| | |
|---|---|
| Purpose | List every case the current role may see |
| Kind | Fixed |
| Desktop | A filter bar (role, state). A table: case, workspace, state, deadline, last change. Counts by state above the table |
| Phone | A list of cards. The filters open in a sheet |

| State | What shows |
|---|---|
| Empty | "No cases yet. Add one." With filters set: "No cases match these filters." and "Clear filters" |
| Loading | Skeleton rows |
| Error | "Could not load your cases. Your data is still on this device." and "Try again" |
| Success | The cases |

Rule: a case from a workspace the current role cannot see is absent. There is no greyed row and no "hidden" marker. The counts leave it out too.

Actions: filter by role and state. Open. Archive.

### Screen 10. Case

| | |
|---|---|
| Purpose | The overview of one case |
| Kind | Generated |
| Desktop | The case header, then the generated blocks: timeline, alternatives, quoted constraints, source chips, open questions |
| Phone | One column, in the program's order |

Inside a case of the first kind, the tabs are Compare, Plan impact, Opinions and Decide. Which tabs the other six templates show is to confirm (M22).

| State | What shows |
|---|---|
| Empty | "This case has no evidence yet. Add a file or a figure." |
| Loading | "Preparing this view…" |
| Error | The Standard view, with its reason line |
| Success | The generated layout |

Rule: correcting one field refreshes only the results that depend on it. The screen then says "Updated {count} results that depend on this field."

Actions: compare a quote. Open the exact source. Lock an assumption. "Recompute".

### Screen 11. Planner

| | |
|---|---|
| Purpose | Show a plan across days, and let the owner move one day and see the effect |
| Kind | Generated placement, coded contents |
| Desktop | Left: a calendar and the day cards. Right: the route map and the change history. Conflict markers sit on the days they affect |
| Phone | One column: day cards first, then the map, then the history |

| State | What shows |
|---|---|
| Empty | "No plan yet. Add dates to a case to start one." |
| Loading | Skeleton day cards |
| Error | The Standard view |
| Success | The plan |

Rules:

- A locked day cannot be moved by a suggestion. If the owner tries to drag it: "This day is locked. Unlock it first."
- Moving a day shows a preview first: "This change affects {count} items." with "Apply" and "Undo". The budget effect is computed in code.
- Every drag has a keyboard equal: "Move earlier" and "Move later".

Actions: move one day. Check dependencies. Preview the budget effect.

### Screen 12. Asset view

| | |
|---|---|
| Purpose | Show one asset and what is known about it |
| Kind | Generated |
| Desktop | The item card, then service history, dimensions, part options and coverage evidence |
| Phone | One column |

| State | What shows |
|---|---|
| Empty | "No assets yet. Add an invoice to register one." |
| Loading | "Preparing this view…" |
| Error | The Standard view |
| Success | The asset |

Rule: coverage is shown only with its written terms and its region. Without them: "No written coverage terms on file. Coverage is not shown."

Actions: identify one asset. Inspect coverage. "Start a repair or replace case".

### Screen 13. Decisions

| | |
|---|---|
| Purpose | Keep past decisions, their reasons and what happened |
| Kind | Fixed |
| Desktop | A list on the left. On the right, the selected decision: first choice, final choice, reason, expected result, observed outcome, review date |
| Phone | A list. Opening a decision shows its detail |

| State | What shows |
|---|---|
| Empty | "No decisions yet. A saved decision appears here." |
| Loading | Skeleton rows |
| Error | "Could not load your decisions. Your data is still on this device." and "Try again" |
| Success | The decisions |

Rules:

- The first choice and the final choice are shown in two separate fields. They are never merged.
- When a review date arrives: "What happened? Record the outcome." The outcome is one of "Verified", "Owner-reported" or "Unknown".

Actions: record an outcome. Switch on "This was an exception". Set a review date.

### Screen 14. Memory

| | |
|---|---|
| Purpose | Show what the app remembers, and let the owner correct or forget any of it |
| Kind | Fixed |
| Desktop | An episode list on the left. On the right, the selected episode with a switch for each permission, its superseded facts, and the weekly review |
| Phone | A list. Opening an episode shows its detail |

The permission switches are "Retrieval", "Evaluation", "Training", "Export" and "Action evidence". Each is separate. Beside "Training": "No personal model is trained by this version. This permission is only recorded."

| State | What shows |
|---|---|
| Empty | "Nothing is remembered yet. A confirmed decision can become a memory, with your permission." |
| Loading | Skeleton rows |
| Error | "Could not load memory. Your data is still on this device." and "Try again" |
| Success | The episodes |

Rules:

- Forgetting asks once: "Forget this episode? It is removed from retrieval now. This cannot be undone." Then: "Forgotten. It will not be used again.", with the list of records that depended on it.
- A standing note: "Never used for learning: health data, credentials, children's records, identity documents."

Actions: "Why this suggestion". Correct a fact. Export. Forget.

### Screen 15. Evaluation mode and Scorecard

| | |
|---|---|
| Purpose | Measure how well the app predicts the owner's choice, without leaking the prediction |
| Kind | Fixed |
| Desktop | Evaluation mode changes the order of a case's tabs. The Scorecard is a table |
| Phone | The same, in one column |

Evaluation mode, step by step:

| Step | What shows |
|---|---|
| 1. A prediction is sealed before Decide is built | "A prediction is sealed. Choose first. The opinions appear after your first choice." |
| 2. The owner makes a first choice on Decide | The Opinions tab is closed until then |
| 3. The first choice is saved | "Prediction revealed." and the three opinions open |
| The prediction was shown before the choice | "No credit: the prediction was shown before your choice." |
| The prediction was skipped, late or leaked | "Not scored: skipped." "Not scored: late." "Not scored: leaked." |

The owner is never made to wait for a prediction. If sealing is not ready, Decide opens anyway and the prediction is marked late. Where evaluation mode is switched on is to confirm (M30).

Scorecard states:

| State | What shows |
|---|---|
| Empty | "insufficient history", with "The scorecard needs 30 effective sealed judgements in a family. This family has {count}." |
| Loading | Skeleton rows |
| Error | "Could not load the scorecard." and "Try again" |
| Success | One row per measure: prediction against first choice, final-choice changes, unresolved outcomes, useful disagreement, unanswered cases, time spent, lookup time |

Rules: every rate is shown with its raw count, its effective count and its interval. A rate never appears alone. Abstentions are shown beside accuracy.

### Screen 16. Approval inbox

| | |
|---|---|
| Purpose | Let the owner approve, reject or edit one exact action |
| Kind | Fixed. Never model-generated. Its tree contains no `Renderer` |
| Desktop | A list of Approval cards, 8 of 12 columns |
| Phone | One card per row, full width |

Each card shows: recipient, item, quantity, amount, the exact message, permissions and validity.

| State | What shows |
|---|---|
| Empty | "Nothing is waiting for your approval." |
| Loading | Skeleton cards |
| Error | "Could not load approvals." and "Try again" |
| Success | The cards |

After each action:

| Action | What shows |
|---|---|
| "Approve" | "Approved. This approval can be used once and expires at {time}." |
| "Reject" | "Rejected. Nothing was sent." |
| "Edit" | Before editing: "Editing makes this approval invalid. You will be asked again." |
| The thing changed after approval | "This changed after you approved it. Review the new version." Before and after are shown side by side. A new decision is needed |

An approval never sends by itself. The next step is the hand-off of section 8.4.

### Screen 17. Agent progress

| | |
|---|---|
| Purpose | Show where work stands, without a stream of intermediate steps |
| Kind | Fixed |
| Desktop | A table: step, owner, source, checked time, cost, blocked reason |
| Phone | One card per step |

| State | What shows |
|---|---|
| Empty | "No work is in progress." |
| Loading | Skeleton rows |
| Error | "Could not load progress." and "Try again" |
| Success | One row for each step, showing its current status only |

Rules: model scratch work is never shown. A blocked step reads "Blocked: {reason}" and offers "Add the missing field" or "Retry". Only a safe read can be retried. A step in an unknown state reads "Result unknown. Checking by reference." and offers no retry.

Actions: retry a safe read. Supply a missing field.

### Screen 18. Voice question

| | |
|---|---|
| Purpose | Answer one spoken question about a document in the vault |
| Kind | Fixed. One question and one answer card. It is not a conversation. English only |
| Desktop | One card, 6 of 12 columns, centred: the "Speak" button, the recognised question, then the answer card |
| Phone | The same, full width |

| State | What shows |
|---|---|
| Empty | "Ask one question about a document in this vault. English only." and the "Speak" button |
| Loading | "Listening…" then "Working out what you said…" |
| Error | Speech is not set up: "Speech is not set up. Open the Asset view to find the same answer." Nothing was recognised: "That was not clear. Speak again." |
| Success | The recognised question, for the owner to confirm. Then the document region that was used. Then one answer card with its highlighted source, any missing registration condition, and "Set a reminder" |

Rules:

- A new question replaces the last one. No thread and no history is kept on this screen.
- An ambiguous amount or date is read back: "Did you mean {first} or {second}?"
- The standing line: "A spoken instruction never approves anything."
- "Audio is deleted after the answer." A switch, off by default, reads "Keep this recording".
- "Correct" lets the owner speak again, or fix the model and the date with the same pickers the Asset view uses. Whether the recognised words may also be edited by typing is to confirm (M32). If they may, the field edits that one question only and keeps no history.

Actions: speak. Confirm. Correct.

### Screen 19. Vaults

| | |
|---|---|
| Purpose | Show each vault and what it shares |
| Kind | Fixed |
| Desktop | A list of vaults on the left. On the right, the selected vault: grants, connectors, last successful check, stored fields, and its vault review status |
| Phone | A list. Opening a vault shows its detail |

| State | What shows |
|---|---|
| Empty | A vault with nothing shared: "Nothing is shared from this vault." No connector: "No connectors. Your own files are the working path." |
| Loading | Skeleton rows |
| Error | "Could not load your vaults. Your data is still on this device." and "Try again" |
| Success | The vaults |

Rules:

- Revoking asks once: "Revoke this grant? Plans and alerts that used it will be marked invalid." Then: "Revoked. {count} plans and alerts were marked invalid.", with the list. Then "Copies that already left this device:", with the list, or "None".
- Vault review status reads "Vault review: passed on {date}" or "Vault review: not passed yet. Do not add real family, finance or health records."

Actions: grant. Revoke. Export. Back up. "New workspace".

### Screen 20. Workspace set-up

| | |
|---|---|
| Purpose | Create a workspace from a template, one decision at a time |
| Kind | Fixed |
| Desktop | Steps down the page: name and template, proposed schema, proposed monitors, shared fields, retention, participants and connectors |
| Phone | One step per screen, with "Back" and "Next" |

| State | What shows |
|---|---|
| Empty | "Name the workspace and pick the closest template." |
| Loading | "Preparing the proposal…" |
| Error | "Could not create the workspace. Nothing was changed." |
| Success | "Workspace created. It is empty. Nothing is shared." |

Rules:

- Nothing is granted by default. Each grant has its own "Accept" and "Refuse". There is no "Accept all".
- Each proposed monitor starts off, with outside calls off.
- When the model worded the proposal: "This wording was drafted by the model. The fields come from a fixed list." With route `none`, the wording is the template's own.
- A new workspace starts empty.

Actions: accept or refuse each grant. "Create workspace".

### Screen 21. Settings and Connections

| | |
|---|---|
| Purpose | Hold the owner's settings and keys |
| Kind | Fixed |
| Desktop | Two sections: "Settings" and "Connections" |
| Phone | Two sections, one column |

Settings: timezone, market, currency, tight margin, Mirror threshold, the default cost cap per lookup, the model route of each workspace, theme, and on desktop "Start in the tray at login". Connections: the Connections form of section 5.1.

| State | What shows |
|---|---|
| Empty | First run: "Pick your timezone, market and currency." Below it: "Nothing is connected. No sample case is added." In Connections, each row reads "Not set up" |
| Loading | While saving: "Saving…" |
| Error | "Could not save. Nothing was changed." |
| Success | "Saved." |

Rules:

- The model route of a workspace is one of "States only", "Text with preview", "Local" or "None". Health reads "None" and cannot be changed: "Health uses no model. This cannot be changed."
- A remote model is described as "hosted" or "self-hosted". Never "on-device".
- A key field is a password field. It is empty after saving.
- First run creates one private workspace with an empty local vault. Whether first run is its own route or this screen is to confirm (M08).

### Screen 22. Recovery (lock, backup, restore)

| | |
|---|---|
| Purpose | Lock the app at once, back up a vault, and restore it on any device |
| Kind | Fixed |
| Desktop | Three cards: "Lock", "Back up", "Restore" |
| Phone | The same three cards, one column |

| State | What shows |
|---|---|
| Empty | "No backup has been made of this vault." |
| Loading | "Making the backup…" or "Restoring…" |
| Error | A wrong key: "This key does not open this backup." A wrong file: "This is not a Life OS backup file." |
| Success | After a backup: the recovery key dialog. After a restore: "Restored into a new profile. Permissions were applied. Revocations were applied before any connector was switched on." |

Lock:

- While locked, the screen reads "Locked. Only saved data can be read." and offers "Unlock", which asks for local sign-in.
- After unlocking: "Review {count} items that were in flight." This opens Agent progress.

Backup:

- The recovery key is shown once, in a dialog: "This is your recovery key. It is shown once. Without it the backup cannot be read. It is not stored in the backup file."
- The dialog cannot be closed until the owner ticks "I have saved the key".
- The key is never shown again and is never written to a log.

Restore:

- The owner chooses the backup file and types the recovery key. The restore runs into a new profile.
- The same file restores on any platform.

Actions: "Lock". "Unlock". "Back up this vault". "Restore from a backup".

## 7. Workspace screens

One block for each of the 17 workspaces, in the order of plan section 21. The screens, actions, monitors and limits are the plan's.

Rules for every workspace:

- A workspace starts empty. Nothing is shared until a grant is accepted.
- Each screen has its four states and works at 375px.
- A case in a workspace uses one of the seven templates. Its generated screens use the core group and that template's extension.
- A chip for a file-based monitor always shows the date of its last import: "Last import: {date}". When the import is older than the owner's interval: "This import is from {date}. Add a newer file to check again." It never says "all clear".
- A statement import cannot continue until the owner confirms the columns: "Confirm which column is money out, and the currency."
- A draft is handed off. It is never sent by the app.

### 1. Personal and documents

| | |
|---|---|
| Template | Renew or cancel |
| Model route | States only. Identity documents: no model |
| Built in | M26 |
| Screens | Renewal timeline. Missing document list. Reminder |
| Actions | Add a PDF or a photo of a bill, a contract or an ID. Confirm the dates. Add the official renewal page. Set a reminder. Mark a document as lapsed |
| Monitor | Other roles |
| Closes when | The new document is attached, or the owner marks it lapsed |
| Limits | The original page is always referenced. An identity number is masked on screen and never enters a model prompt. An identity document shows only fixed views |

### 2. Family

| | |
|---|---|
| Template | Buy or wait. Resolve a conflict |
| Model route | States only |
| Built in | M24 |
| Screens | Needs against wants. Contribution plan. Per-person visibility. Shopping shortlist |
| Actions | Add a goal, a contribution or a fee. Add a wishlist entry. Import an `.ics` file for busy times. Set what each person can see |
| Monitor | Household |
| Closes when | A contribution is matched to a statement row, or confirmed by the owner |
| Limits | "Promised" and "Received" are two separate columns. Only received money raises the available figure. Only permitted details are shared. A child profile has no financial control and no outside action |

### 3. Finance and recovery

| | |
|---|---|
| Template | Recover money |
| Model route | States only |
| Built in | M24 |
| Screens | Statement import with column confirmation. Evidence match. Timeline. Duplicate review. Follow-up draft. Reconciliation |
| Actions | Import a statement PDF or CSV, or a receipt. Confirm the columns. Match a credit. Review a possible duplicate. Open a follow-up draft. Close the case |
| Monitor | Charge mismatch. Refund |
| Closes when | "Verified", "Owner-reported", "Denied", "Withdrawn" or "Unresolved" |
| Limits | "Pending", "Posted", "Reversed" and "Refunded" stay apart. A similar charge is a "Possible duplicate". The word fraud is never used. A matching amount alone cannot close a case. A refund is never promised |

### 4. Subscriptions

| | |
|---|---|
| Template | Renew or cancel |
| Model route | States only |
| Built in | M24 |
| Screens | Cost timeline. Alternatives. Reminder. Official cancellation link |
| Actions | Add the renewal notice as a file. Add the provider's official cancellation link. Choose keep, downgrade or cancel. Attach the provider's confirmation |
| Monitor | Renewal |
| Closes when | The provider's confirmation is attached |
| Limits | "Email silence does not prove the plan is unused." The app opens the provider's own page. It cancels nothing itself |

### 5. Shopping and procurement

| | |
|---|---|
| Template | Buy or wait |
| Model route | States only |
| Built in | M24 |
| Screens | Compare offers. Watch. Quote request draft |
| Actions | Compare. Wait. Set a watch. Request a quote. "Open the merchant's checkout", which opens the merchant's own page in the browser |
| Monitor | Price watch |
| Closes when | An order confirmation is attached, or the item is dropped |
| Limits | Ranking needs the same model, condition, warranty, currency and fees. Anything else reads "Not ranked". The app records no purchase |

### 6. Home assets and repair

| | |
|---|---|
| Template | Repair or replace |
| Model route | States only |
| Built in | M10 (the first case) and M22 (the Asset view) |
| Screens | Screens 2 to 8 of section 6. The Asset view |
| Actions | Those of screens 2 to 8 |
| Monitor | Price watch. Asset |
| Closes when | The invoice is attached and the outcome is checked |
| Limits | "A photo is a clue." No diagnosis is certified. No hazardous repair is suggested |

### 7. Office

| | |
|---|---|
| Template | Recover money. Resolve a conflict |
| Model route | Text with preview, for reply drafts |
| Built in | M26 |
| Screens | Today board. Editable reply. Meeting conflict. Reimbursement tracker |
| Actions | Import chosen `.eml` files, `.ics` calendars and claim files. Draft a reply after the text preview. Resolve a conflict. Hand off a draft |
| Monitor | Office |
| Closes when | A reply is filed, or a payment is matched |
| Limits | Other roles see free and busy times only: "Busy times only. Titles and attendees are not shared." The employer's controls are respected |

### 8. Startup and founder

| | |
|---|---|
| Template | Recover money. Review a judgement |
| Model route | States only. Text with preview, for reminders |
| Built in | M26 |
| Screens | Cash scenarios. Overdue invoice queue. Vendor comparison. Milestone decision |
| Actions | Import issued invoices and a statement CSV. Enter payroll dates and amounts. Draft a reminder. Record a decision |
| Monitor | Receivables |
| Closes when | The settlement is matched to a statement row |
| Limits | No revenue is invented. Outstanding invoices sit under "Not counted as cash". Payroll is released outside the app |

### 9. Industry

| | |
|---|---|
| Template | Repair or replace |
| Model route | States only |
| Built in | M26 |
| Screens | Parts shortlist. Quote request draft. Downtime calculator. Numeric fit check. Service schedule. Sign-off |
| Actions | Import the asset register, stock, quotes, the maintenance log and readings. Enter the loss per day. Enter measurements. Record a sign-off by a qualified person |
| Monitor | Factory |
| Closes when | A qualified person signs off the installation |
| Limits | A reading with an old time or the wrong unit reads "Uncertain reading. Ask for an inspection." "A qualified person checks compatibility." There is no control that commands a machine. An unknown measurement gives "Unknown fit" |

### 10. Trading and investments

| | |
|---|---|
| Template | Review a judgement |
| Model route | States only |
| Built in | M26 |
| Screens | Exposure. Profit and loss. Journal. Alerts. Original thesis against outcome |
| Actions | Import holdings as a read-only CSV. Write a thesis and its conditions. Enter a price or refresh the CSV. Record a thesis review |
| Monitor | Portfolio |
| Closes when | The thesis review is recorded |
| Limits | No buy or sell wording anywhere on these screens. No order control. No link to a broker's order page. The Advisor column reports which of the owner's own written conditions are met, with the source time of each price. An alert shows the source time and the original thesis. Reasoning accuracy is tracked apart from return |

### 11. Travel

| | |
|---|---|
| Template | Book or hold. Resolve a conflict |
| Model route | States only |
| Built in | M24 |
| Screens | Map. Draggable itinerary. Budget split. Leave request draft. Cancellation checklist |
| Actions | Add booking PDFs, dates and an `.ics` file. Move a day. Lock a booking. Refresh availability. Draft a leave request. Attach confirmation documents |
| Monitor | Trip |
| Closes when | The confirmation documents are attached |
| Limits | "Refresh availability before you act." A locked booking is never repriced. When dates change after an approval, the screen lists exactly which commitments became invalid. Entry requirements come from the official source. Unknowns are shown as unknown. An approved plan books nothing |

### 12. Property

| | |
|---|---|
| Template | Repair or replace. Renew or cancel |
| Model route | States only. Text with preview, for notices |
| Built in | M26 |
| Screens | Property calendar. Rent ledger. Repair case. Draft notice |
| Actions | Add the lease, rent receipts and statement rows. Match rent. Open a repair case. Draft a notice and hand it off |
| Monitor | Other roles |
| Closes when | Rent is matched, or the notice is handed to the owner |
| Limits | No legal notice is automated. The app makes no judgement about a tenant |

### 13. Vehicles

| | |
|---|---|
| Template | Repair or replace. Renew or cancel |
| Model route | States only |
| Built in | M26 |
| Screens | Running cost. Service comparison. Reminder. Booking draft |
| Actions | Add the insurance document and service records. Enter the odometer reading and fuel. Compare service options. Draft a booking |
| Monitor | Other roles |
| Closes when | The service invoice is attached |
| Limits | "Confirm the actual mileage." The provider's terms are shown from the document |

### 14. Health

| | |
|---|---|
| Template | Resolve a conflict, shown through fixed views only |
| Model route | None |
| Built in | M26 |
| Screens | Private appointment timeline. Document checklist. Reminders |
| Actions | Enter an appointment. Tick a document. Set a reminder. Mark an item done |
| Monitor | Other roles |
| Closes when | The owner marks it done |
| Limits | Fixed views only. No generated screen and no model call on any Health screen. Everything is owner-entered. No prescribing and no medical inference. Never used for learning. The workspace is optional and isolated. The standing line: "Health uses no model and no outside lookup." |

### 15. Education

| | |
|---|---|
| Template | Book or hold |
| Model route | States only |
| Built in | M26 |
| Screens | Calendar. Study blocks. Comparison. Funding plan |
| Actions | Add fee notices, course details and exam dates. Compare courses. Plan funding. Attach a fee receipt |
| Monitor | Other roles |
| Closes when | The fee receipt is attached |
| Limits | "Confirm dates with the source." Student records stay private |

### 16. Events and long-term plans

| | |
|---|---|
| Template | Buy or wait. Book or hold |
| Model route | States only |
| Built in | M26 |
| Screens | Milestones. Vendor quotes. Capacity. Dependencies. Scenarios |
| Actions | Add quote files, contracts and milestones. Compare vendor quotes. Lock a commitment. Attach a signed contract |
| Monitor | Other roles |
| Closes when | A signed contract replaces the estimate |
| Limits | "Estimate" and "Contract" are tracked apart, and each carries its label. A locked commitment is kept |

### 17. Developer and research

| | |
|---|---|
| Template | Review a judgement |
| Model route | Text with preview, or the local model |
| Built in | M26 |
| Screens | Diff summary. Judgement capture. Contradiction list. Staged draft pull request |
| Actions | Choose a local repository, read only. Capture a proposal before the verdict. Record a verdict. Check the outcome later |
| Monitor | None at first |
| Closes when | The owner's verdict is recorded and its outcome is checked |
| Limits | Read only at first. The draft pull request is a draft the owner opens. The app opens none itself. A prediction is sealed before the verdict (screen 15) |

### A custom workspace

The owner opens "New workspace", types a name and picks the closest template. Screen 20 then runs. The new workspace uses the screens of its template and the rules above.

## 8. Flows

### 8.1 The first five minutes

From plan section 20. Nothing is connected by default, and no sample case is offered.

| Step | The owner does | The screen | What must be true |
|---|---|---|---|
| 1 | Picks a timezone, a market and a currency | Settings, first run (screen 21) | A private workspace is created with an empty local vault. Today reads "No open decisions. Add one." |
| 2 | Adds one real goal with a deadline and a protected minimum | Capture (screen 2): the budget envelope and the trip components, with the dates locked | Every figure carries "Owner-entered" |
| 3 | Chooses one file or photograph. Confirms the item, model, date and amount beside the highlighted evidence | Capture | Uncertain values stay editable. Nothing later runs until the model number is confirmed |
| 4 | Enters a watch condition, a time limit, an acceptable condition and a lookup budget | The watch card (screen 7) | The screen shows the exact fields that will leave the device. A quote entered by hand works with no outside call |
| 5 | Reviews the comparison. Saves a decision, a reminder or a draft | Compare, Plan impact, Decide (screens 3, 4, 6) | Reopening the app restores the same case and its evidence |

The plan's goal of a first comparison within five minutes is something to measure with testers. It is not a claim.

### 8.2 The first case, end to end

| Step | Screen | What happens | Outside call |
|---|---|---|---|
| 1 | Today | The owner presses "Add a decision" | None |
| 2 | Capture | The owner drops the invoice. The fields are read on the device. The owner confirms the model number | None |
| 3 | Capture | The owner enters the repair quote and its valid-until date, the envelope and the trip components, and locks the dates | None |
| 4 | Compare | A panel names what will be sent. The owner presses "Look up prices". Offers arrive, labelled "Observed", with source and time | Monid, under the cost cap. One Receipt row for each call |
| 5 | Compare | The screen is generated. If it cannot be, the Standard view appears with its reason | The model endpoint. One Receipt row. No amounts in the request |
| 6 | Plan impact | The owner moves the slider, switches the upgrade and presses "Undo". The bars follow at once | None. No model call |
| 7 | Opinions | Three columns. The Mirror reads "I need more comparable decisions" until real history exists | The model endpoint, for wording only |
| 8 | Decide | The owner chooses, writes a reason, sets a check-in date and saves. "Decision saved. Nothing was sent or bought." | None |
| 9 | Watchlist | The watch is kept, paused or stopped. First day: "tracking since today" | Monid, on schedule, under the watch's limits |
| 10 | Receipt | One row for each outside call. The "Not sent" list | None |
| 11 | Any | The owner closes and reopens the app. The case, the choice and the watch return | None is repeated |

### 8.3 A watch alert

| Step | Where | What happens |
|---|---|---|
| 1 | Background | A scheduled check stores a real observation. The delivered price is at or below the target, for the exact model, in the wanted condition, in stock |
| 2 | The system notification | Title "Life OS". Body "A watch reached its target." The body carries no amount and no name, on the lock screen or anywhere else |
| 3 | Today | The row reads "Target met, 150 short" (the plan's example). It sits in "Decisions" |
| 4 | The case | The full line: "Target met. Replacing now leaves you 150.00 short." The price and the plan state are side by side |
| 5 | Plan impact | The bars are recalculated with the observed price. No button offers to buy |
| 6 | Decide | The owner chooses. The watch is set to "Pause", "Keep" or "Stop" |

Rules: one crossing raises one alert. A repeat is grouped under the same case. If the device was asleep, the app catches up once and shows the gap. If the target was met because the owner edited the threshold, the alert carries "Manual change". On a phone, the check runs when the operating system grants a background slot, and the Watchlist says so.

### 8.4 Hand-off of a draft

| Step | Screen | What happens |
|---|---|---|
| 1 | Decide, or a workspace screen | The owner presses "Create a draft" |
| 2 | Text preview (a dialog) | It names the endpoint and shows the exact text that would go to the model: "This text will be sent to the {hosted or self-hosted} model at {endpoint}." Buttons: "Use the model" and "Write it myself" |
| 3 | Draft editor | With "Use the model": the drafted text appears in a plain editor. With "Write it myself": nothing is sent, and the editor opens empty. The editor always works |
| 4 | Approval inbox | The exact message, the recipient and the validity are shown. The owner approves. An edit after this makes the approval invalid |
| 5 | Hand-off | Desktop: "Copy", "Open in mail app", "Save as .eml". Phone: "Share", "Open in mail app" |
| 6 | The case | It reads "Handed off on {date}. Not confirmed as sent." It moves to "Waiting" |
| 7 | The case | The owner adds evidence: the sent message file, a confirmation document or a statement row. Only then does the case show what the evidence shows |

Rules:

- The app never sends the message itself. The word is "handed off", never "sent".
- An identity number or a secret in the source text is masked before the preview. The preview shows the masked text, because that is what would be sent.
- Text that came from a message or a listing cannot change the recipient.
- If a reply arrives while a follow-up is queued: "Paused: a reply arrived. Review before you continue."
- In the first case, before the Approval inbox exists, step 4 is skipped: the draft quote request is only copied or opened in the owner's mail app (M10). The approval step is added with M29 and M32.

### 8.5 Grant and revoke

| Step | Screen | What happens |
|---|---|---|
| 1 | Vaults, or Workspace set-up | A grant is proposed. It names one field, the purpose and an expiry: "Share {field} with {workspace} for {purpose} until {date}." |
| 2 | The same | The owner presses "Accept" or "Refuse". Each grant is decided on its own |
| 3 | The receiving workspace | It shows only the granted field, with the note "Shared from {workspace} until {date}." A calendar grant shows busy times only |
| 4 | Vaults | The owner presses "Revoke" and confirms once |
| 5 | Vaults | "Revoked. {count} plans and alerts were marked invalid.", with the list. Then "Copies that already left this device:", with the list, or "None" |
| 6 | The receiving workspace | The field is gone. A plan or alert that used it carries "Invalid: the grant was revoked." |

An expired grant behaves exactly like no grant. A role that cannot see a workspace sees nothing of it: no row, no count, no search hit and no notification.

### 8.6 Backup on desktop and restore on a phone

| Step | Device | Screen | What happens |
|---|---|---|---|
| 1 | Desktop | Recovery | The owner presses "Back up this vault" |
| 2 | Desktop | Recovery key dialog | The key is shown once. The owner ticks "I have saved the key" |
| 3 | Desktop | Save dialog | The owner saves the backup file. The key is not in the file |
| 4 | Either | Outside the app | The owner moves the file to the phone by a means they choose. The app does not move it |
| 5 | Phone | Recovery | The owner presses "Restore from a backup", chooses the file and types the recovery key |
| 6 | Phone | Recovery | "Restoring…" then "Restored into a new profile. Permissions were applied. Revocations were applied before any connector was switched on." |
| 7 | Phone | Today | The cases and watches of the vault are there. A watch shows its real next attempt on this device |

A wrong key reads "This key does not open this backup." and nothing is restored. A phone is its own install. Data moves between devices only through this file.

## 9. Microcopy rules

### 9.1 Rules

1. **Plain words.** Short sentences. Sentence case. No exclamation marks. No jokes.
2. **Say what happened, then what to do.** "Source timed out. Enter a figure by hand."
3. **Never blame the owner.** "This file could not be read", not "You uploaded a bad file".
4. **Every number comes from code.** No string in the app contains a typed-in amount. The examples in this file ("150 short", "14 hours ago") are patterns.
5. **Name the label.** A value is never shown without one of the five label words.
6. **"Hosted" or "self-hosted".** A remote model is called one of these in every string. It is never called "on-device". A model on the owner's own machine is called "local".
7. **"Handed off", not "sent".** The app says "sent" only when the owner has added evidence that a message was sent.
8. **An unverified concern is a question.** "Does the quote include a return visit?" It is never "The quote excludes a return visit" unless the evidence says so.
9. **No advice wording in Trading or Health.** Trading never says buy, sell, hold, should or recommend. Health never diagnoses, prescribes or infers.
10. **"Verified" needs evidence.** The word appears only when an independent source or a document confirms the outcome. Otherwise: "Owner-reported", "Unknown" or "Not confirmed".
11. **Silence is not success.** A failed or old check is never "all clear". It is "Stale", "Unknown" or "Source unavailable".
12. **An observation is not a forecast.** No string predicts a price.
13. **"Not set up" is the phrase** for a missing key, endpoint or worker. It always comes with a way forward: manual entry, and a link to Connections.
14. **"Possible" until confirmed.** "Possible match", "Possible duplicate". Never "fraud".
15. **Saving promises nothing.** No string implies a purchase, a message or a booking.
16. **No chat words.** No "Ask me anything", "Reply to the assistant", "Prompt" or "Type a question". The chat thread (D-chat-thread) keeps this rule: the composer says "Describe a decision, or add an invoice" and the app never names itself an assistant. "Message" may name a thread message in system strings ("Not delivered", "Updated since this message"). Nothing in the app speaks as "I", except the Mirror's fixed line "I need more comparable decisions", which is the plan's.
17. **Dates and times** are shown in the owner's timezone. A relative time ("2 hours ago") always has the exact time available on focus and to a screen reader.
18. **English only** in this version.

### 9.2 Words to use and words to avoid

| Use | Do not use | Why |
|---|---|---|
| Handed off | Sent, delivered | The app sends nothing |
| Hosted model, self-hosted model, local model | On-device, private AI | Only a model on this machine is local |
| Observed | Live, real-time, current | An observation has a time and can be old |
| Stale | Expired data, old | One label word, used everywhere |
| Not set up | Error, unavailable (for a missing key) | It is a state, not a failure |
| Possible match | Match, confirmed | Until a reference confirms it |
| Shortfall, {amount} short | Over budget, can't afford | States the figure, not a judgement |
| Fits, tight | Risky, warning | States the figure |
| Standard view | Fallback, basic mode, safe mode | The plan's phrase |
| Which of your conditions are met | Buy, sell, recommendation | Trading gives no advice |
| A qualified person checks this | Compatible, safe to install | The app certifies nothing |
| tracking since today | No data, forecast | Only real observations are shown |
| Decision saved. Nothing was sent or bought. | Done, order placed | Saving is local |

## 10. Accessibility

The target is WCAG 2.2 level AA on every screen, on every platform build.

### 10.1 Keyboard

- Everything can be done with the keyboard alone. This is tested at 375, 768 and 1440px (T27).
- Focus order: the "Skip to content" link, the four top-bar controls (role switcher, private display, approvals, lock), the navigation, then the content in reading order. On a phone the bottom bar comes last.
- Inside a case, the tabs are one stop. The arrow keys move between tabs. Tab moves into the panel.
- In a card, the fields come first and the primary action comes last.
- A dialog traps focus, closes with Escape where closing is allowed, and returns focus to the control that opened it.
- Dragging always has another way. The itinerary has "Move earlier" and "Move later". The price slider takes the arrow keys and has a number field.
- A sticky bar never covers the focused element. The scroll area keeps a margin for the top bar and the bottom bar.
- No action depends on hover.

### 10.2 Focus rings

- Every focusable element shows `--lo-focus-ring` when focused from the keyboard: a 2px gap in the surface colour, then a 2px ring in `--interactive-accent-default`.
- The ring is never removed. An element with its own outline keeps the ring outside it.
- In the dark theme the ring uses the dark value of `--interactive-accent-default`.

### 10.3 Touch targets

- On a phone, every target is at least 44px by 44px, with at least 8px between targets.
- On desktop, every target is at least 24px by 24px. Buttons and inputs are 44px high at every width.
- A chip that is a button has a 44px tall hit area on a phone, even though it is drawn 28px tall.

### 10.4 Screen-reader names

| Element | Name it must give |
|---|---|
| A value with a label | The value, then the label word, then the time: "640.00 US dollars, Observed, 2 hours ago" |
| A masked value | "Hidden", then the label word |
| A scenario bar | The option, the remaining amount and the state word: "Replace, remaining minus 150.00, Shortfall" |
| A stance tag | The opinion and the stance: "Advisor: Repair" |
| An icon-only control | Its action: "Lock", "Private display, off", "Approvals, 2 waiting" |
| A disabled option | The option and the reason: "Repair, unavailable, the quote ended on {date}" |
| A locked item | The item and the word "Locked" |
| The Standard view tag | "Standard view", then the reason line |
| The observations plot | A short summary, with a "Show as table" control that lists every observation and its time |
| The map | A list of the route stops and the repair shops, as text, beside the map |

Other rules:

- `lang="en"` is set on the root element.
- One `h1` per screen. Headings do not skip levels.
- A status change is announced politely: "Checking…", "Decision saved. Nothing was sent or bought.", "Saved." An error is announced at once.
- While the slider moves, the new remaining amounts are announced after the owner pauses, not on every step.
- A field's error text is tied to the field. The error is in words, with an icon. It is never shown by a red border alone.
- A form never asks for something the owner already gave in the same flow.
- The local sign-in used for unlock and for switching profile must not depend on a memory test or a puzzle. Its method is to confirm (M33).

### 10.5 Reduced motion

When the system asks for reduced motion, nothing moves. Section 11 has the rule and the tokens.

### 10.6 Contrast, checked for the tokens above

The figures below are **calculated** from the token values. Lab and OKLCH lightness were turned into relative luminance, and the ratio was worked out by the WCAG formula. They are not measured in a browser, and a browser may map a colour slightly differently. M08 holds a unit test that recalculates every pair and fails below the minimum.

Light theme:

| Pair | Calculated ratio, about | Minimum |
|---|---|---|
| `--lo-ink` on `--lo-bg` | 18.9 to 1 | 4.5 to 1 |
| `--lo-ink` on `--lo-card` | 20.6 to 1 | 4.5 to 1 |
| `--lo-ink` on `--lo-muted` | 18.8 to 1 | 4.5 to 1 |
| `--lo-ink` on a chip over a card | 17.3 to 1 | 4.5 to 1 |
| `--lo-ink-2` on `--lo-bg` | 5.4 to 1 | 4.5 to 1 |
| `--lo-ink-2` on `--lo-card` | 5.6 to 1 | 4.5 to 1 |
| `--lo-ink-2` on `--lo-muted` | 5.4 to 1 | 4.5 to 1 |
| `--lo-ink-3` on `--lo-card` | 4.0 to 1 | 3 to 1. See the rule below |
| Primary button text on its background | 19.8 to 1 | 4.5 to 1 |
| `--lo-success-ink` icon on a chip over a card | 4.2 to 1 | 3 to 1 |
| `--lo-danger-ink` icon on a chip over a card | 5.3 to 1 | 3 to 1 |
| `--lo-alert-ink` icon on a chip over a card | 5.7 to 1 | 3 to 1 |
| `--lo-info-ink` icon on a chip over a card | 7.6 to 1 | 3 to 1 |
| `--lo-purple-ink` icon on a chip over a card | 5.4 to 1 | 3 to 1 |
| `--lo-pink-ink` icon on a chip over a card | 5.0 to 1 | 3 to 1 |
| Bar fills on `--lo-card`: success, danger, info, purple, pink | 3.3, 4.7, 3.8, 4.1, 3.5 to 1 | 3 to 1 |
| Alert bar outline (`--lo-alert-ink`) on `--lo-card` | 6.8 to 1 | 3 to 1 |
| Focus ring on `--lo-card` and on `--lo-bg` | 20.6 and 18.9 to 1 | 3 to 1 |

The alert fill by itself is only about 1.5 to 1 on a card. It is not in the table as a passing pair. This is why every bar carries a 1px outline in its ink colour, and why the test checks the outline for the alert bar.

Dark theme (derived):

| Pair | Calculated ratio, about | Minimum |
|---|---|---|
| `--lo-ink` on `--lo-bg` | 16.4 to 1 | 4.5 to 1 |
| `--lo-ink` on `--lo-card` | 15.0 to 1 | 4.5 to 1 |
| `--lo-ink` on `--lo-muted` | 13.6 to 1 | 4.5 to 1 |
| `--lo-ink-2` on `--lo-bg` | 7.7 to 1 | 4.5 to 1 |
| `--lo-ink-2` on `--lo-card` | 7.2 to 1 | 4.5 to 1 |
| `--lo-ink-3` on `--lo-card` | 4.8 to 1 | 4.5 to 1 |
| Primary button text on its background | 18.2 to 1 | 4.5 to 1 |
| Icons on a chip over a card: success, danger, alert, info, purple, pink | 3.7, 4.1, 8.2, 4.4, 4.1, 3.5 to 1 | 3 to 1 |
| Bar fills on `--lo-card`: success, danger, alert, info, purple, pink | 5.0, 3.5, 10.9, 4.3, 4.0, 4.7 to 1 | 3 to 1 |

Rules that follow from the figures:

- `--lo-ink-3` in the light theme is below 4.5 to 1. It is used only for large text (24px and up, or 18.66px bold and up) and for text that is not needed to use the screen. It is never used for a value, a label, an error or a control.
- A status colour is used for icons, bars and outlines. It is not used for running text. So no word depends on a status colour for its contrast.
- A placeholder is never the only label of a field.
- Any new pair of colours is added to both tables and to the M08 test before it is used.

### 10.7 Checks

| Check | How | Where |
|---|---|---|
| Automated rules | axe on every page and every view: no violation | M08, M10, M22, M24, M26, M30 |
| Keyboard only | The journeys at 375, 768 and 1440px | T27 |
| Contrast | The unit test of section 10.6 | M08 |
| Screen reader | A person runs the first case with a screen reader. Which reader on which platform is to confirm (M16) | M16, M36 |
| Text at 200% | A person checks each first-case screen | M16 |

An automated pass is not the whole check. The keyboard and screen-reader passes are done by a person.

## 11. Motion

Motion is short and functional. It shows that something changed and where. It never decorates.

```css
:root {
  --lo-dur-1: 100ms;   /* a press, a switch */
  --lo-dur-2: 160ms;   /* hover, a fade, a chip appearing */
  --lo-dur-3: 240ms;   /* a panel, a sheet, a bar changing length */
  --lo-ease-out: cubic-bezier(0.2, 0, 0, 1);
  --lo-ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --lo-dur-1: 0ms;
    --lo-dur-2: 0ms;
    --lo-dur-3: 0ms;
  }
  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
```

| What moves | Duration | Easing | With reduced motion |
|---|---|---|---|
| A button press, a switch | `--lo-dur-1` | `--lo-ease-out` | Instant |
| Hover, a fade, a chip appearing | `--lo-dur-2` | `--lo-ease-out` | Instant |
| A bar changing length after the slider or the toggle | `--lo-dur-3` | `--lo-ease-in-out` | The bar jumps to its new length |
| A sheet or a panel opening | `--lo-dur-3` | `--lo-ease-out` | It appears in place |
| A skeleton shimmer | One slow loop | Linear | A still grey block |
| The "Checking…" indicator | One slow loop | Linear | The word alone, with no spinner |
| The map moving to a route | The map library's own move | The library's | The map jumps |

Rules:

- Nothing moves when `prefers-reduced-motion` is set. The meaning of every state is still clear, because each state has a word.
- No motion is longer than 240ms, except the two slow loops above.
- Nothing bounces, flashes or slides across the page. Nothing flashes more than three times in a second.
- Nothing plays by itself. No auto-advancing panel, no moving background.
- A number never counts up or down. An amount changes in one step, so a half-way figure is never on screen.
- A dragged day card follows the pointer directly.
- The durations and easings above are the only ones. A new one is added here first.

## 12. Private display mode

Private display hides amounts and names, so the owner can share or record the screen.

### 12.1 What is masked

| Masked | Examples |
|---|---|
| Amounts | The envelope, quotes, offers, trip costs, remaining amounts, ledger entries, open amounts, cash, runway, contribution figures, position values |
| Names | Profile display names, counterparties, family members, tenants, clients, trip component names the owner typed, case titles the owner typed |
| File names | The name of an invoice, a statement, a mail file or a backup |
| Links | Any private address: a renewal page, a cancellation link, a booking link, an access link |
| Message text | The body and the preview of an imported message, and a draft |

Always masked, with private display on or off: identity numbers, keys and tokens.

Not masked: label words, state words ("Fits", "Shortfall"), stance tags, dates, the model number of an appliance, and the names of public sources. Whether the billed cost of a lookup on the Receipt is masked is to confirm (M08).

A masked value is a fixed-width block with the hidden text "Hidden". Its width does not depend on the real value, so the size of an amount cannot be read from it. The real text is not in the DOM and not in the accessibility tree.

### 12.2 Where it applies

| Surface | Rule |
|---|---|
| Every screen | All 22 screens, every workspace screen, every dialog, every tooltip, and the window title |
| Generated screens | The mask is inside each view. The model cannot switch it off, because no component takes a prop for it |
| Notifications | A notification never carries an amount or a name, with private display on or off |
| Copy | Copying a masked value copies "Hidden". Copying a Receipt row copies what is shown |
| Exports | An export never carries a secret, an identity number, a private link or a message preview. With private display on, amounts and names are masked in it too. The export's file name carries no case title and no name. Its pattern is to confirm (M34) |
| Screenshots and recordings | A screenshot or a recording of the app shows only the masks, because the real text is not drawn |
| Error messages and traces | Redacted in every mode |
| The voice answer | The answer card masks amounts and names. Whether a read-back is spoken aloud is to confirm (M32). If it is, it is silent in private display |

### 12.3 The switch

- The switch is in the top bar of every screen (section 4.3). It shows its state in words: "Private display, on" or "Private display, off".
- Switching it on is instant.
- Switching it off asks once: "Show amounts and names?" with "Show" and "Keep hidden". This guards against a stray click during a screen share.
- The state is saved for the profile and survives a restart. If it was on when the app closed, it is on when the app opens.
- The app does not detect screen sharing. The owner switches private display on.

### 12.4 How it is tested

| Test | What it proves | How |
|---|---|---|
| T26 | With private display on, amounts and names are hidden on every screen of the first case | A component test in M08 for Today, Receipt and the Standard view. A journey in M16 over every first-case screen. Planted marker values are searched for in the DOM and the accessibility tree. On the phone build in M20 |
| W13 | With private display on, during a screen recording and in exports, no secret, identifier, private link or inbox preview is on any shared surface | A journey in M34 and M36: private display on, the screen recorded, each export made, then all of them searched for the markers |

The markers are the planted values of `03-TEST-PLAN.md` section 1.9. A test fails if a marker is found anywhere it must not be, including in a tooltip, a title, a copied string or a file name.

## To confirm

Everything this spec could not settle from the pack, with the module that decides.

| Item | Decided in |
|---|---|
| The Tailwind version, and so the form of the theme block | M08 |
| The icon set | M08 |
| The folder for the bundled font files, and the check of their licence file | M08 |
| The dark theme values, checked against the contrast test | M08 |
| The phone "More" list | M08 |
| The name of the mask wrapper | M08 |
| Whether the billed cost of a lookup is masked on the Receipt | M08 |
| Whether first run is its own route | M08 |
| Whether the role switcher lists profiles, workspaces or both | M08 with M21 |
| The request and reply fields of the routes added for these controls (snooze, archive, "Not useful", offer changes, saving a key, the approvals list, a voice question) | M01 for the first case, then M29 and M32 |
| Where the source files of the three event-look images live | M18 |
| The signatures of `Timeline` and `OpenQuestion` | M04 |
| What happens when `EvidenceChip.kind` differs from the stored label | M04 |
| How long the app waits for a generated screen | M06 |
| The text for `endpoint_retired` | M07 |
| Which of the five labels a what-if slider figure carries | M03 with M10 |
| The label of a value read from the invoice | M10 with M12 |
| The tile provider of `TripMap` | M10 |
| Which component carries the resale prices on Compare | M10 |
| Whether the Watchlist is a fixed list that reuses `WatchCard` | M10 |
| A screen-reader pass: which reader on which platform | M16 |
| That "Plans" in the navigation opens the Planner | M22 |
| The signatures of the 17 template components | M22 |
| The stance set of `Opinion` for the six other templates | M22 |
| The bars of `BudgetEnvelope` in a buy-or-wait case | M22 |
| Which tabs a case of each template shows | M22 |
| Where Memory and the Scorecard sit in the navigation | M30 |
| Where evaluation mode is switched on | M30 |
| Where the Voice question opens from | M32 |
| Whether the recognised question may be edited by typing | M32 |
| Whether a read-back is spoken aloud | M32 |
| The method of local sign-in | M33 |
| The file name pattern of an export | M34 |
