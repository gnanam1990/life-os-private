import { EpisodeSchema, type Episode } from '@lifeos/contracts';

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

export function episodeTitle(episode: Episode): string {
  const alternatives = episode.alternatives.length > 0 ? episode.alternatives.join(' or ') : 'a decision';
  return `Decision: ${alternatives}`;
}

export function supersededFacts(episode: Episode): string[] {
  if (episode.firstChoice === null || episode.finalChoice === null || episode.firstChoice === episode.finalChoice) return [];
  const reason = episode.changeReason ?? 'No reason recorded';
  return [`First choice “${episode.firstChoice}” superseded by final choice “${episode.finalChoice}” — ${reason}`];
}

export function reviewIsDue(reviewDate: string | null | undefined, nowIso: string): boolean {
  if (reviewDate === null || reviewDate === undefined) return false;
  const reviewTime = Date.parse(reviewDate);
  const nowTime = Date.parse(nowIso);
  if (Number.isNaN(reviewTime) || Number.isNaN(nowTime)) return false;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  return reviewTime <= nowTime + sevenDaysMs;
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
