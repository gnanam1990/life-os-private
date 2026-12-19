// The macOS window chrome stylesheet. The window uses the inset title bar, so
// the page runs under the traffic lights; main.ts injects this sheet into the
// page on macOS only. It reaches the shell through the selectors below, which
// apps/desktop's tests check against the web shell's source.
//
// Motion follows docs/build-pack/04-UIUX-SPEC.md section 11: only the --lo-*
// tokens, a fade of at most --lo-dur-2, and nothing at all under reduced motion.

export const MAC_CHROME_SELECTORS = {
  shell: '[data-testid="chat-shell"]',
  header: '[data-testid="chat-shell"] > div > header',
  rail: '[data-testid="chat-shell"] > nav[aria-label="Rail"]',
  sidebarHead: '[data-testid="chat-shell"] > aside[aria-label="Sidebar"] > div > div:first-child',
  main: '#main',
} as const;

const S = MAC_CHROME_SELECTORS;

export function macChromeCss(state: { fullScreen: boolean }): string {
  const lightsClearance = state.fullScreen
    ? ''
    : `
/* The traffic lights take the first 88px of the sidebar head. */
${S.sidebarHead} { padding-left: 88px; }
${S.sidebarHead} > span[aria-hidden="true"] { display: none; }
/* In the rail the lights take the place of the brand mark. */
${S.rail} > div:first-child > span { visibility: hidden; }
`;

  return `
html { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }

/* Window drag regions: the top bar, the rail head and the sidebar head move
   the window like a title bar; every control inside stays clickable. */
${S.header}, ${S.rail} > div:first-child, ${S.sidebarHead} {
  -webkit-app-region: drag;
  -webkit-user-select: none;
  user-select: none;
}
${S.header} :is(a, button, input, select, textarea, [role="button"], [tabindex]),
${S.sidebarHead} :is(a, button, input, [role="button"]) {
  -webkit-app-region: no-drag;
}
/* Navigation chrome is not text to select, as in a native sidebar. */
${S.rail}, ${S.shell} > aside[aria-label="Sidebar"] nav { -webkit-user-select: none; user-select: none; }
${lightsClearance}
/* A screen fades in when it opens, so a change of screen reads as one step. */
@keyframes lo-mac-screen-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
}
${S.main} > .overflow-y-auto > div > *,
${S.main} > :not(.overflow-y-auto) {
  animation: lo-mac-screen-in var(--lo-dur-2) var(--lo-ease-out) both;
}
@media (prefers-reduced-motion: reduce) {
  ${S.main} > .overflow-y-auto > div > *,
  ${S.main} > :not(.overflow-y-auto) { animation: none; }
}
`;
}
