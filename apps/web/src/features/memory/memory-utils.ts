import { EpisodeSchema, type Episode } from '@lifeos/contracts';
import { caseTitle } from '@lifeos/core';

export const PERMISSION_KEYS = ['retrieval', 'evaluation', 'training', 'export', 'action_evidence'] as const;
export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  retrieval: 'Retrieval',
  evaluation: 'Evaluation',
  training: 'Training',
  export: 'Export',
  action_evidence: 'Action evidence',
};

export interface RevocationReportData {
  indexesRemoved: string[];
  adapterRecordsTainted: string[];
}

export function parseEpisodes(data: unknown): Episode[] | null {
  if (!Array.isArray(data)) return null;
  const episodes: Episode[] = [];
  for (const item of data) {
    const parsed = EpisodeSchema.safeParse(item);
    if (!parsed.success) return null;
    episodes.push(parsed.data);
  }
  return episodes;
}

export function parseEpisode(data: unknown): Episode | null {
  const parsed = EpisodeSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export function mirrorableEpisodes(episodes: readonly Episode[]): Episode[] {
  return episodes.filter((episode) => episode.revokedAt === null && episode.eligible && episode.permissions.retrieval && episode.finalChoice !== null);
}

export function mirrorLine(count: number): string {
  if (count === 0) return 'I need more comparable decisions';
  return `Based on ${count} of your past decisions.`;
}

// Case id -> the case's short title (from its objective, the same helper the threads use).
// Rows that are not well formed are skipped, so a bad reply only loses titles.
export function caseTitlesById(cases: unknown): ReadonlyMap<string, string> {
  const titles = new Map<string, string>();
  if (!Array.isArray(cases)) return titles;
  for (const row of cases) {
    if (typeof row !== 'object' || row === null) continue;
    const { id, objective } = row as { id?: unknown; objective?: unknown };
    if (typeof id === 'string' && typeof objective === 'string' && objective.trim() !== '') titles.set(id, caseTitle(objective));
  }
  return titles;
}

export function episodeTitle(episode: Pick<Episode, 'caseId' | 'alternatives'>, caseTitles?: ReadonlyMap<string, string>): string {
  const fromCase = caseTitles?.get(episode.caseId);
  if (fromCase !== undefined) return fromCase;
  return episode.alternatives.length > 0 ? `Decision: ${episode.alternatives.join(' or ')}` : 'Decision';
}

export function supersededFacts(episode: Episode): string[] {
  if (episode.firstChoice === null || episode.finalChoice === null || episode.firstChoice === episode.finalChoice) return [];
  const reason = episode.changeReason ?? 'No reason recorded';
  return [`First choice “${episode.firstChoice}” superseded by final choice “${episode.finalChoice}” — ${reason}`];
}

function zonedDateParts(epochMs: number, timeZone: string): { year: number; month: number; day: number } | null {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(epochMs));
  const values = new Map(parts.map((part) => [part.type, part.value]));
  const year = Number(values.get('year'));
  const month = Number(values.get('month'));
  const day = Number(values.get('day'));
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
  return { year, month, day };
}

export function reviewIsDue(reviewDate: string | null | undefined, nowIso: string, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone): boolean {
  if (reviewDate === null || reviewDate === undefined) return false;
  const nowTime = Date.parse(nowIso);
  if (Number.isNaN(nowTime)) return false;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(reviewDate);
  if (dateOnly !== null) {
    const nowParts = zonedDateParts(nowTime, timeZone);
    if (nowParts === null) return false;
    const reviewYear = Number(dateOnly[1]);
    const reviewMonth = Number(dateOnly[2]);
    const reviewDay = Number(dateOnly[3]);
    if (nowParts.year !== reviewYear) return nowParts.year > reviewYear;
    if (nowParts.month !== reviewMonth) return nowParts.month > reviewMonth;
    return nowParts.day >= reviewDay;
  }
  const reviewTime = Date.parse(reviewDate);
  if (Number.isNaN(reviewTime)) return false;
  return reviewTime <= nowTime;
}

export function correctionBody(episode: Episode, expectedOutcome: string, observedOutcome: string): Record<string, string> {
  const body: Record<string, string> = {};
  const expected = expectedOutcome.trim();
  const observed = observedOutcome.trim();
  if (expected.length > 0 && expected !== episode.expectedOutcome) body['expectedOutcome'] = expected;
  if (observed.length > 0 && observed !== episode.observedOutcome) body['observedOutcome'] = observed;
  return body;
}

export function parseRevocationReport(data: unknown): RevocationReportData {
  if (typeof data !== 'object' || data === null) return { indexesRemoved: [], adapterRecordsTainted: [] };
  const value = data as { indexesRemoved?: unknown; adapterRecordsTainted?: unknown };
  return {
    indexesRemoved: Array.isArray(value.indexesRemoved) ? value.indexesRemoved.filter((x): x is string => typeof x === 'string') : [],
    adapterRecordsTainted: Array.isArray(value.adapterRecordsTainted) ? value.adapterRecordsTainted.filter((x): x is string => typeof x === 'string') : [],
  };
}

export function exportPayload(episode: Episode): string {
  return JSON.stringify({ format: 'life-os-memory-episode-v1', episode }, null, 2);
}
