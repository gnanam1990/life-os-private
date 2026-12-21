import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Episode } from '@lifeos/contracts';
import type { Transport } from '../../transport.js';
import { unwrapData } from '../../views/envelope.js';
import { Masked } from '../../components/ui/masked.js';
import {
  PERMISSION_KEYS,
  PERMISSION_LABELS,
  caseTitlesById,
  correctionBody,
  episodeTitle,
  exportPayload,
  mirrorLine,
  mirrorableEpisodes,
  parseEpisode,
  parseEpisodes,
  parseRevocationReport,
  reviewIsDue,
  supersededFacts,
  type PermissionKey,
  type RevocationReportData,
} from './memory-utils.js';

type CaseTitles = ReadonlyMap<string, string>;
type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'success'; episodes: Episode[]; caseTitles: CaseTitles };

const H1_CLASS = 'text-2xl font-semibold tracking-tight';
const H2_CLASS = 'text-lg font-semibold';

interface ForgottenState {
  episodeId: string;
  report: RevocationReportData;
}

function MemoryLoading() {
  return (
    <section aria-label="Memory" aria-busy="true">
      <h1 className={H1_CLASS}>Memory</h1>
      <span className="sr-only">Loading memory</span>
      <div data-testid="memory-skeleton" aria-hidden="true">
        <p />
        <p />
        <p />
      </div>
    </section>
  );
}

function MemoryError({ onRetry }: { onRetry: () => void }) {
  return (
    <section aria-label="Memory" className="grid gap-4">
      <h1 className={H1_CLASS}>Memory</h1>
      <p role="alert">Could not load memory. Your data is still on this device.</p>
      <button type="button" onClick={onRetry}>Try again</button>
    </section>
  );
}

function MirrorSummary({ count }: { count: number }) {
  return (
    <section aria-label="Mirror retrieval" className="grid gap-1">
      <h2 className={H2_CLASS}>Mirror retrieval</h2>
      <p>{mirrorLine(count)}</p>
    </section>
  );
}

function ForgottenNotice({ forgotten }: { forgotten: ForgottenState }) {
  const records = [...forgotten.report.indexesRemoved, ...forgotten.report.adapterRecordsTainted];
  return (
    <section aria-label="Forgotten episode" role="status" className="rounded-xl bg-muted p-3">
      <p>Forgotten. It will not be used again.</p>
      <p>{records.length > 0 ? `Records that depended on it: ${records.join(', ')}` : 'No dependent records were recorded.'}</p>
    </section>
  );
}

function EpisodeList({ episodes, caseTitles, selectedId, onSelect }: { episodes: readonly Episode[]; caseTitles: CaseTitles; selectedId: string | undefined; onSelect: (id: string) => void }) {
  return (
    <nav aria-label="Memory episodes" className="rounded-2xl border border-line bg-[var(--lo-card)] p-3 shadow-sm">
      <ul className="grid gap-2">
        {episodes.map((episode) => (
          <li key={episode.id}>
            <button
              type="button"
              className={`w-full rounded-xl px-3 py-2 text-left ${selectedId === episode.id ? 'bg-primary text-primary-ink' : 'bg-muted'}`}
              aria-current={selectedId === episode.id ? 'true' : undefined}
              onClick={() => onSelect(episode.id)}
            >
              <Masked>{episodeTitle(episode, caseTitles)}</Masked>
              <small className="block opacity-70">{episode.createdAt.slice(0, 10)}</small>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function PermissionSwitches({ episode, busy, onToggle }: { episode: Episode; busy: boolean; onToggle: (key: PermissionKey) => void }) {
  return (
    <section aria-label="Permissions" className="grid gap-2">
      <h2 className={H2_CLASS}>Permissions</h2>
      {PERMISSION_KEYS.map((key) => (
        <div key={key} className="grid gap-1">
          <button type="button" role="switch" aria-label={PERMISSION_LABELS[key]} aria-checked={episode.permissions[key]} disabled={busy} onClick={() => onToggle(key)} className="flex w-full items-center justify-between gap-3 bg-muted px-3 py-2 text-left">
            <span>{PERMISSION_LABELS[key]}</span>
            <span>{episode.permissions[key] ? 'On' : 'Off'}</span>
          </button>
          {key === 'training' ? <p className="text-sm opacity-70">No personal model is trained by this version. This permission is only recorded.</p> : null}
        </div>
      ))}
    </section>
  );
}

function PermissionControls({ episode, transport, onReplace, onError }: { episode: Episode; transport: Transport; onReplace: (episode: Episode) => void; onError: (message: string | null) => void }) {
  const [busy, setBusy] = useState(false);

  async function togglePermission(key: PermissionKey): Promise<void> {
    setBusy(true);
    onError(null);
    const permissions: Episode['permissions'] = { ...episode.permissions, [key]: !episode.permissions[key] };
    const res = await transport.patch(`/v1/memory/episodes/${episode.id}`, { permissions });
    const parsed = res.ok ? parseEpisode(unwrapData(res.value)) : null;
    if (!res.ok || parsed === null) {
      onError('The permission change could not be saved. Try again.');
    } else {
      onReplace(parsed);
    }
    setBusy(false);
  }

  return <PermissionSwitches episode={episode} busy={busy} onToggle={(key) => void togglePermission(key)} />;
}

function SupersededFacts({ episode }: { episode: Episode }) {
  const facts = supersededFacts(episode);
  return (
    <section aria-label="Superseded facts" className="grid gap-2">
      <h2 className={H2_CLASS}>Superseded facts</h2>
      {facts.length === 0 ? (
        <p>No superseded facts recorded.</p>
      ) : (
        <ul>
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function WeeklyReview({ episode, nowIso }: { episode: Episode; nowIso: string }) {
  const due = reviewIsDue(episode.reviewDate, nowIso);
  const outcomeRecorded = episode.observedOutcome !== null;
  return (
    <section aria-label="Weekly review" className="grid gap-2">
      <h2 className={H2_CLASS}>Weekly review</h2>
      {episode.reviewDate === null || episode.reviewDate === undefined ? <p>No review date set.</p> : null}
      {episode.reviewDate !== null && episode.reviewDate !== undefined && due && !outcomeRecorded ? <p>What happened? Record the outcome.</p> : null}
      {episode.reviewDate !== null && episode.reviewDate !== undefined && !due ? <p>Next review: {episode.reviewDate}</p> : null}
      {episode.reviewDate !== null && episode.reviewDate !== undefined && due && outcomeRecorded ? <p>Review date: {episode.reviewDate}</p> : null}
    </section>
  );
}

function WhyPanel({ episode }: { episode: Episode }) {
  if (!episode.permissions.retrieval || !episode.eligible) {
    return <p>This episode is not used for retrieval.</p>;
  }
  return (
    <div>
      <p>Retrieval is on, so comparable cases may use these saved facts:</p>
      <ul>
        <li>First choice: {episode.firstChoice ?? 'not recorded'}</li>
        <li>Final choice: {episode.finalChoice ?? 'not recorded'}</li>
        <li>Why it changed: {episode.changeReason ?? 'not recorded'}</li>
        <li>Expected outcome: {episode.expectedOutcome ?? 'not recorded'}</li>
        <li>Observed outcome: {episode.observedOutcome ?? 'not recorded'}</li>
      </ul>
    </div>
  );
}

function downloadEpisode(episode: Episode): void {
  const blob = new Blob([exportPayload(episode)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `memory-${episode.id}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function CorrectionForm({ episode, transport, onReplace, onError }: { episode: Episode; transport: Transport; onReplace: (episode: Episode) => void; onError: (message: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [expectedOutcome, setExpectedOutcome] = useState(episode.expectedOutcome ?? '');
  const [observedOutcome, setObservedOutcome] = useState(episode.observedOutcome ?? '');

  // Reset the fields only when the stored values really change. Running the
  // reset on mount raced with the owner's first keystroke when the passive
  // effect flushed late, wiping an unsaved correction.
  const synced = useRef({ expected: episode.expectedOutcome, observed: episode.observedOutcome });
  useEffect(() => {
    if (synced.current.expected === episode.expectedOutcome && synced.current.observed === episode.observedOutcome) return;
    synced.current = { expected: episode.expectedOutcome, observed: episode.observedOutcome };
    setExpectedOutcome(episode.expectedOutcome ?? '');
    setObservedOutcome(episode.observedOutcome ?? '');
  }, [episode.expectedOutcome, episode.observedOutcome]);

  async function saveCorrection(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const body = correctionBody(episode, expectedOutcome, observedOutcome);
    if (Object.keys(body).length === 0) {
      onError('No changes to save.');
      return;
    }
    setBusy(true);
    onError(null);
    const res = await transport.patch(`/v1/memory/episodes/${episode.id}`, body);
    const parsed = res.ok ? parseEpisode(unwrapData(res.value)) : null;
    if (!res.ok || parsed === null) onError('The correction could not be saved. Try again.');
    else onReplace(parsed);
    setBusy(false);
  }

  return (
    <section aria-label="Correct a fact" className="grid gap-2">
      <h2 className={H2_CLASS}>Correct a fact</h2>
      <form className="grid gap-3" onSubmit={(event) => void saveCorrection(event)}>
        <label className="grid gap-1 text-sm font-medium">
          Expected outcome
          <textarea className="min-h-20 w-full rounded-xl border border-line bg-card p-3 font-normal" value={expectedOutcome} onChange={(event) => setExpectedOutcome(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Observed outcome
          <textarea className="min-h-20 w-full rounded-xl border border-line bg-card p-3 font-normal" value={observedOutcome} onChange={(event) => setObservedOutcome(event.target.value)} />
        </label>
        <div><button type="submit" disabled={busy}>Save correction</button></div>
      </form>
    </section>
  );
}

function ExportControl({ episode, onError }: { episode: Episode; onError: (message: string | null) => void }) {
  function exportEpisode(): void {
    try {
      downloadEpisode(episode);
      onError(null);
    } catch {
      onError('The export could not be created on this device.');
    }
  }

  return (
    <>
      <button type="button" disabled={!episode.permissions.export} onClick={exportEpisode}>Export</button>
      {!episode.permissions.export ? <p>Turn on Export first.</p> : null}
    </>
  );
}

function ForgetControl({ episode, transport, onForgotten, onError }: { episode: Episode; transport: Transport; onForgotten: (id: string, report: RevocationReportData) => void; onError: (message: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [confirmingForget, setConfirmingForget] = useState(false);

  async function forgetEpisode(): Promise<void> {
    setBusy(true);
    onError(null);
    const res = await transport.post(`/v1/episodes/${episode.id}/revoke`, { permissions: ['retrieval'] });
    const data = res.ok ? unwrapData(res.value) : null;
    if (!res.ok || data === null) {
      onError('The episode could not be forgotten. Try again.');
      setBusy(false);
      return;
    }
    onForgotten(episode.id, parseRevocationReport(data));
    setBusy(false);
  }

  return (
    <>
      <button type="button" disabled={busy} onClick={() => setConfirmingForget(true)}>Forget</button>
      {confirmingForget ? (
        <section aria-label="Confirm forget">
          <p>Forget this episode? It is removed from retrieval now. This cannot be undone.</p>
          <button type="button" disabled={busy} onClick={() => void forgetEpisode()}>Forget this episode</button>
          <button type="button" disabled={busy} onClick={() => setConfirmingForget(false)}>Keep it</button>
        </section>
      ) : null}
    </>
  );
}

function EpisodeDetail({
  episode,
  caseTitles,
  transport,
  nowIso,
  onReplace,
  onForgotten,
}: {
  episode: Episode;
  caseTitles: CaseTitles;
  transport: Transport;
  nowIso: string;
  onReplace: (episode: Episode) => void;
  onForgotten: (id: string, report: RevocationReportData) => void;
}) {
  const [actionError, setActionError] = useState<string | null>(null);
  const [whyOpen, setWhyOpen] = useState(false);

  return (
    <article aria-label="Selected memory episode" className="grid gap-6 rounded-2xl border border-line bg-[var(--lo-card)] p-4 shadow-sm">
      <h2 className={H2_CLASS}><Masked>{episodeTitle(episode, caseTitles)}</Masked></h2>
      {actionError !== null ? <p role="alert">{actionError}</p> : null}
      <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr]">
        <dt className="font-medium">First choice</dt>
        <dd className="m-0">{episode.firstChoice ?? 'not recorded'}</dd>
        <dt className="font-medium">Final choice</dt>
        <dd className="m-0">{episode.finalChoice ?? 'not recorded'}</dd>
        <dt className="font-medium">Expected outcome</dt>
        <dd className="m-0">{episode.expectedOutcome ?? 'not recorded'}</dd>
        <dt className="font-medium">Observed outcome</dt>
        <dd className="m-0">{episode.observedOutcome ?? 'not recorded'}</dd>
      </dl>
      <PermissionControls episode={episode} transport={transport} onReplace={onReplace} onError={setActionError} />
      <SupersededFacts episode={episode} />
      <WeeklyReview episode={episode} nowIso={nowIso} />
      <CorrectionForm episode={episode} transport={transport} onReplace={onReplace} onError={setActionError} />
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-expanded={whyOpen} onClick={() => setWhyOpen((open) => !open)}>Why this suggestion</button>
        <ExportControl episode={episode} onError={setActionError} />
        <ForgetControl episode={episode} transport={transport} onForgotten={onForgotten} onError={setActionError} />
      </div>
      {whyOpen ? <section aria-label="Why this suggestion" className="rounded-xl bg-muted p-3"><WhyPanel episode={episode} /></section> : null}
    </article>
  );
}

function MemoryEmpty() {
  return (
    <section aria-label="Memory" className="grid gap-4">
      <h1 className={H1_CLASS}>Memory</h1>
      <p>Nothing is remembered yet. A confirmed decision can become a memory, with your permission.</p>
    </section>
  );
}

function MemorySuccessBody({
  episodes,
  caseTitles,
  selected,
  forgotten,
  transport,
  nowIso,
  onSelect,
  onReplace,
  onForgotten,
}: {
  episodes: readonly Episode[];
  caseTitles: CaseTitles;
  selected: Episode | undefined;
  forgotten: ForgottenState | null;
  transport: Transport;
  nowIso: string;
  onSelect: (id: string) => void;
  onReplace: (episode: Episode) => void;
  onForgotten: (id: string, report: RevocationReportData) => void;
}) {
  if (episodes.length === 0 && forgotten === null) return <MemoryEmpty />;
  return (
    <section aria-label="Memory" className="grid gap-4">
      <h1 className={H1_CLASS}>Memory</h1>
      <p>Never used for learning: health data, credentials, children's records, identity documents.</p>
      <MirrorSummary count={mirrorableEpisodes(episodes).length} />
      {forgotten !== null ? <ForgottenNotice forgotten={forgotten} /> : null}
      {episodes.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-1"><EpisodeList episodes={episodes} caseTitles={caseTitles} selectedId={selected?.id} onSelect={onSelect} /></div>
          <div className="lg:col-span-2">
            {selected !== undefined ? <EpisodeDetail key={selected.id} episode={selected} caseTitles={caseTitles} transport={transport} nowIso={nowIso} onReplace={onReplace} onForgotten={onForgotten} /> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function MemorySuccess({ initialEpisodes, caseTitles, transport, nowIso }: { initialEpisodes: readonly Episode[]; caseTitles: CaseTitles; transport: Transport; nowIso: string }) {
  const [episodes, setEpisodes] = useState<readonly Episode[]>(initialEpisodes);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [forgotten, setForgotten] = useState<ForgottenState | null>(null);
  const selected = episodes.find((episode) => episode.id === selectedId) ?? episodes[0];

  function replaceEpisode(next: Episode): void {
    setEpisodes((current) => current.map((episode) => (episode.id === next.id ? next : episode)));
  }

  function markForgotten(id: string, report: RevocationReportData): void {
    setForgotten({ episodeId: id, report });
    setEpisodes((current) => current.filter((episode) => episode.id !== id));
    setSelectedId(null);
  }

  return <MemorySuccessBody episodes={episodes} caseTitles={caseTitles} selected={selected} forgotten={forgotten} transport={transport} nowIso={nowIso} onSelect={setSelectedId} onReplace={replaceEpisode} onForgotten={markForgotten} />;
}

export function MemoryScreen({ transport, now }: { transport: Transport; now?: string }) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [retryCount, setRetryCount] = useState(0);
  const nowIso = now ?? new Date().toISOString();

  useEffect(() => {
    let active = true;
    setLoadState({ status: 'loading' });
    async function load(): Promise<void> {
      // The case list only supplies titles; if it fails the episodes still show.
      const [res, casesRes] = await Promise.all([
        transport.get('/v1/memory/episodes'),
        transport.get('/v1/cases').catch(() => ({ ok: false as const, error: 'network' })),
      ]);
      if (!active) return;
      if (!res.ok) {
        setLoadState({ status: 'error' });
        return;
      }
      const episodes = parseEpisodes(unwrapData(res.value));
      const caseList = casesRes.ok ? (unwrapData(casesRes.value) as { cases?: unknown } | null)?.cases : undefined;
      setLoadState(episodes === null ? { status: 'error' } : { status: 'success', episodes, caseTitles: caseTitlesById(caseList) });
    }
    load().catch(() => {
      if (active) setLoadState({ status: 'error' });
    });
    return () => {
      active = false;
    };
  }, [transport, retryCount]);

  if (loadState.status === 'loading') return <MemoryLoading />;
  if (loadState.status === 'error') return <MemoryError onRetry={() => setRetryCount((count) => count + 1)} />;
  return <MemorySuccess key={retryCount} initialEpisodes={loadState.episodes} caseTitles={loadState.caseTitles} transport={transport} nowIso={nowIso} />;
}
