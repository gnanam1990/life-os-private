import { useEffect, useState } from 'react';

// Hash routes: every screen and every case tab has its own address, which
// works the same in the browser, the desktop shell and the phone web view.
export const CASE_TABS = ['capture', 'compare', 'plan', 'opinions', 'decide', 'receipt', 'outcome'] as const;
export type CaseTab = (typeof CASE_TABS)[number];
export const DECISION_TABS = ['records', 'memory', 'scorecard'] as const;
export type DecisionTab = (typeof DECISION_TABS)[number];

export type Route =
  | { name: 'new' }
  | { name: 'thread'; id: string; board: CaseTab | null }
  | { name: 'today' | 'cases' | 'open-case' | 'plans' | 'watchlist' | 'vaults' | 'approvals' | 'settings' | 'recovery' | 'voice' | 'workspaces' | 'workspace-new' | 'standard' }
  | { name: 'case'; id: string; tab: CaseTab }
  | { name: 'decisions'; tab: DecisionTab }
  | { name: 'workspace'; id: string }
  | { name: 'receipt'; caseId: string | null };

const SIMPLE = new Set(['today', 'cases', 'open-case', 'plans', 'watchlist', 'vaults', 'approvals', 'settings', 'recovery', 'voice', 'workspaces', 'standard']);
const ID = /^[a-z]+_[0-9A-HJKMNP-TV-Z]{26}$/;

function isOneOf<T extends string>(list: readonly T[], value: string | undefined): value is T {
  return value !== undefined && (list as readonly string[]).includes(value);
}

export function parseRoute(hash: string, fallback: Route = { name: 'today' }): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter((p) => p.length > 0);
  const [head, second, third] = parts;
  if (head === undefined) return fallback;
  if (head === 'new') return { name: 'new' };
  if (head === 't' && second !== undefined && /^thr_[0-9A-HJKMNP-TV-Z]{26}$/.test(second)) {
    const tab = parts[3];
    return { name: 'thread', id: second, board: third === 'board' ? (isOneOf(CASE_TABS, tab) ? tab : 'compare') : null };
  }
  if (head === 'cases' && second !== undefined && ID.test(second)) {
    return { name: 'case', id: second, tab: isOneOf(CASE_TABS, third) ? third : 'capture' };
  }
  if (head === 'decisions') return { name: 'decisions', tab: isOneOf(DECISION_TABS, second) ? second : 'records' };
  if (head === 'workspaces' && second === 'new') return { name: 'workspace-new' };
  if (head === 'workspaces' && second !== undefined && ID.test(second)) return { name: 'workspace', id: second };
  if (head === 'receipt') return { name: 'receipt', caseId: second !== undefined && ID.test(second) ? second : null };
  if (SIMPLE.has(head)) return { name: head } as Route;
  return fallback;
}

export function routeHref(route: Route): string {
  switch (route.name) {
    case 'new':
      return '#/new';
    case 'thread':
      return route.board === null ? `#/t/${route.id}` : `#/t/${route.id}/board/${route.board}`;
    case 'case':
      return `#/cases/${route.id}/${route.tab}`;
    case 'decisions':
      return route.tab === 'records' ? '#/decisions' : `#/decisions/${route.tab}`;
    case 'workspace':
      return `#/workspaces/${route.id}`;
    case 'workspace-new':
      return '#/workspaces/new';
    case 'receipt':
      return route.caseId === null ? '#/receipt' : `#/receipt/${route.caseId}`;
    default:
      return `#/${route.name}`;
  }
}

export function go(route: Route): void {
  window.location.hash = routeHref(route);
}

/** Routes start with "#/"; any other non-empty hash points at an element on the page. */
export function isInPageAnchor(hash: string): boolean {
  return hash.length > 1 && !hash.startsWith('#/');
}

export function useRoute(fallback: Route): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash, fallback));
  useEffect(() => {
    const onChange = (): void => {
      const hash = window.location.hash;
      // "#some-id" is an in-page anchor such as a skip link, not a route: stay put.
      if (isInPageAnchor(hash)) return;
      setRoute(parseRoute(hash, fallback));
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [fallback]);
  return route;
}
