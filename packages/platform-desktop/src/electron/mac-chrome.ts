// macOS window chrome for the inset title bar. The desktop host inserts this
// into the page on darwin only, so the web shell itself stays platform-free.
// It relies on the shell's landmarks: the top <header>, the Rail <nav>, the
// Sidebar <aside> and the left drawer. A test in this package fails if they move.

const SHELL = '[data-testid="chat-shell"]';
const RAIL_TOP = 'nav[aria-label="Rail"] > div:first-child';
const SIDEBAR_TOP = 'aside[aria-label="Sidebar"] > div > div:first-child';
const DRAWER_TOP = '[data-vaul-drawer-direction="left"] > div > div:first-child';
const DRAG_AREAS = [`${SHELL} header`, RAIL_TOP, SIDEBAR_TOP, DRAWER_TOP];
const CONTROLS = 'button, a, input, select, textarea, label, [role="button"], [role="switch"], [tabindex]:not([tabindex="-1"])';

// The traffic lights take 16px + 52px from the left edge; brand rows start after them.
const TRAFFIC_LIGHT_CLEARANCE = '84px';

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
`;
