// macOS window chrome for the inset title bar and the sidebar material. The
// desktop host inserts this into the page on darwin only, so the web shell
// itself stays platform-free. It relies on the shell's landmarks: the top
// <header>, the Rail <nav>, the Sidebar <aside>, the column that holds <main>
// and the left drawer. A test in this package fails if they move.

const SHELL = '[data-testid="chat-shell"]';
const RAIL_TOP = 'nav[aria-label="Rail"] > div:first-child';
const SIDEBAR_TOP = 'aside[aria-label="Sidebar"] > div > div:first-child';
const DRAWER_TOP = '[data-vaul-drawer-direction="left"] > div > div:first-child';
const SIDEBAR = 'aside[aria-label="Sidebar"]';
const RAIL = 'nav[aria-label="Rail"]';
// The column beside the sidebar: top bar, banners and <main>.
const CONTENT = `${SHELL} > div:has(> main)`;
const DRAG_AREAS = [`${SHELL} header`, RAIL_TOP, SIDEBAR_TOP, DRAWER_TOP];
const CONTROLS = 'button, a, input, select, textarea, label, [role="button"], [role="switch"], [tabindex]:not([tabindex="-1"])';

// The traffic lights take 16px + 52px from the left edge; brand rows start after them.
const TRAFFIC_LIGHT_CLEARANCE = '84px';
// The content panel's inset from the window edge, and its corner (macOS 26 window radius family).
const PANEL_INSET = '8px';
const PANEL_RADIUS = '12px';

export const MAC_CHROME_CSS = `
${DRAG_AREAS.join(',\n')} {
  -webkit-app-region: drag;
  -webkit-user-select: none;
  user-select: none;
}
${DRAG_AREAS.map((area) => `${area} :is(${CONTROLS})`).join(',\n')} {
  -webkit-app-region: no-drag;
}
/* The traffic lights take the place of the brand mark at the top of the rail. */
${RAIL_TOP} > span[aria-hidden="true"] {
  visibility: hidden;
}
/* In the sidebar and the drawer, the product name starts after the traffic lights. */
${SIDEBAR_TOP},
${DRAWER_TOP} {
  padding-left: ${TRAFFIC_LIGHT_CLEARANCE};
}
${SIDEBAR_TOP} > span[aria-hidden="true"],
${DRAWER_TOP} > span[aria-hidden="true"] {
  display: none;
}
/*
 * The window is backed by the macOS sidebar material (see windowOptions). Once the
 * shell is on screen the sidebar and the rail let it show through; setup, lock and
 * error screens have no shell and keep their opaque page.
 */
html:has(${SHELL}),
html:has(${SHELL}) body,
${SHELL},
${SIDEBAR},
${RAIL} {
  background: transparent;
}
${SIDEBAR},
${RAIL} {
  border-right-color: transparent;
}
/* The content sits on an opaque panel that floats on the material. */
${CONTENT} {
  background: var(--lo-page);
  margin: ${PANEL_INSET} ${PANEL_INSET} ${PANEL_INSET} 0;
  border: 1px solid var(--lo-line-strong);
  border-radius: ${PANEL_RADIUS};
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.05), 0 12px 32px -16px rgb(0 0 0 / 0.22);
  overflow: hidden;
}
`;

// Full screen hides the traffic lights and has no window edge to inset from.
// The host inserts this sheet on entering full screen and removes it on leaving
// (display-mode: fullscreen does not match an Electron full-screen window).
// revert-layer hands the brand rows back to the shell's own styles.
export const MAC_FULLSCREEN_CSS = `
${CONTENT} {
  margin: 0;
  border-width: 0 0 0 1px;
  border-radius: 0;
  box-shadow: none;
}
${RAIL_TOP} > span[aria-hidden="true"],
${SIDEBAR_TOP} > span[aria-hidden="true"],
${DRAWER_TOP} > span[aria-hidden="true"] {
  visibility: revert-layer;
  display: revert-layer;
}
${SIDEBAR_TOP},
${DRAWER_TOP} {
  padding-left: revert-layer;
}
`;
