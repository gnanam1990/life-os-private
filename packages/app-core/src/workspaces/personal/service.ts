// Personal and documents (plan §21 #1). Identity numbers never enter a model
// prompt; the model route is states_only and ID documents use route none.

export type DocumentCaseState = 'open' | 'closed';

export function documentClosure(newDocumentAttached: boolean, markedLapsed: boolean): DocumentCaseState {
  return newDocumentAttached || markedLapsed ? 'closed' : 'open';
}

export function modelRouteForDocument(isIdentityDocument: boolean): 'states_only' | 'none' {
  return isIdentityDocument ? 'none' : 'states_only';
}

export function expiryApproaching(expiryDate: string, nowIso: string, windowDays: number): boolean {
  const diffMs = Date.parse(expiryDate) - Date.parse(nowIso);
  return diffMs >= 0 && diffMs <= windowDays * 86_400_000;
}
