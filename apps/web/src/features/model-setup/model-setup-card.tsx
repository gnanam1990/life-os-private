// The local model setup card, desktop app only. Life OS runs its three agents on small models
// trained for it (lifeos-read, lifeos-screen, lifeos-draft) inside the owner's Ollama. When some
// are missing, this card names what will be downloaded and from where, and nothing is fetched
// until the owner clicks Set up (UIUX principle 8). It appears in Connections and, on launch,
// as a prompt that "Not now" closes for this run and "Don't ask again" closes for good.

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { CheckCircleIcon, CircleDashedIcon, DownloadSimpleIcon, WarningIcon } from '@phosphor-icons/react';
import { Button } from '../../components/ui/button.js';
import { Card } from '../../components/ui/card.js';
import { Chip } from '../../components/ui/chip.js';
import { Progress } from '../../components/ui/progress.js';

export const OLLAMA_DOWNLOAD_URL = 'https://ollama.com/download';
export const PROMPT_SETTING_KEY = 'lifeos.modelSetupPrompt';

/** One download the setup made, as the main process logs it. */
export interface DownloadLogEntry {
  at: string;
  url: string;
  bytes: number;
  status: 'ok' | 'failed';
}

/** Mirrors ModelSetupView in apps/desktop/src/model-setup/controller.ts. */
export interface ModelSetupView {
  ollama: boolean;
  missing: string[];
  downloadBytes: number;
  source: string;
  running: boolean;
  log: DownloadLogEntry[];
}

/** Mirrors SetupProgress in apps/desktop/src/model-setup/setup.ts. */
export interface SetupProgress {
  model: string;
  index: number;
  count: number;
  step: 'download' | 'verify' | 'register';
  done: number;
  total: number;
}

export type SetupResult = { ok: true; created: string[] } | { ok: false; message: string };

/** The desktop preload's `lifeosBridge.models`. */
export interface ModelsBridge {
  status(): Promise<{ ok: true; value: ModelSetupView } | { ok: false }>;
  setup(): Promise<SetupResult>;
  onProgress(listener: (progress: SetupProgress) => void): () => void;
}

export function modelsBridge(): ModelsBridge | null {
  return (globalThis as { lifeosBridge?: { models?: ModelsBridge } }).lifeosBridge?.models ?? null;
}

const gb = (bytes: number): string => `${(bytes / 1e9).toFixed(1)} GB`;

const STEP_WORDS: Record<SetupProgress['step'], string> = {
  download: 'Downloading',
  verify: 'Checking',
  register: 'Adding to Ollama',
};

type Phase = { kind: 'idle' } | { kind: 'running' } | { kind: 'failed'; message: string } | { kind: 'done' };

/** Status, progress and the one setup action, shared by both places the card appears. */
function useModelSetup(bridge: ModelsBridge) {
  const [view, setView] = useState<ModelSetupView | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [progress, setProgress] = useState<SetupProgress | null>(null);

  const refresh = useCallback(async () => {
    const res = await bridge.status().catch(() => ({ ok: false as const }));
    if (res.ok) {
      setView(res.value);
      if (res.value.running) setPhase({ kind: 'running' });
    }
  }, [bridge]);

  useEffect(() => {
    void refresh();
    return bridge.onProgress((p) => {
      setProgress(p);
      setPhase((prev) => (prev.kind === 'running' ? prev : { kind: 'running' }));
    });
  }, [bridge, refresh]);

  const start = useCallback(async () => {
    setPhase({ kind: 'running' });
    setProgress(null);
    const result = await bridge.setup().catch((): SetupResult => ({ ok: false, message: 'The desktop app could not start the setup. Restart Life OS and try again.' }));
    setPhase(result.ok ? { kind: 'done' } : { kind: 'failed', message: result.message });
    await refresh();
  }, [bridge, refresh]);

  return { view, phase, progress, start, refresh };
}

function ProgressLine({ progress }: { progress: SetupProgress | null }) {
  if (progress === null) return <p role="status" className="m-0 text-small text-ink-2">Starting the setup…</p>;
  const label = `${STEP_WORDS[progress.step]} ${progress.model} (${progress.index} of ${progress.count})`;
  return <Progress value={progress.done} max={progress.total} label={label} valueText={`${gb(progress.done)} of ${gb(progress.total)}`} />;
}

function NoOllama({ onCheck }: { onCheck: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 flex items-start gap-2">
        <WarningIcon aria-hidden="true" className="mt-1 shrink-0 text-label-missing" />
        <span>Ollama is not installed or not running, so the local models cannot be set up. Install Ollama, start it, then check again.</span>
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="primary">
          <a href={OLLAMA_DOWNLOAD_URL} target="_blank" rel="noreferrer">
            Get Ollama
          </a>
        </Button>
        <Button onClick={onCheck}>Check again</Button>
      </div>
    </div>
  );
}

function SetupBody({ view, phase, progress, start, extra }: ReturnType<typeof useModelSetup> & { view: ModelSetupView; extra?: ReactNode | undefined }) {
  if (phase.kind === 'running') {
    return (
      <div className="flex flex-col gap-3">
        <ProgressLine progress={progress} />
        <p className="m-0 text-small text-ink-2">You can keep using Life OS while this runs.</p>
        {extra !== undefined ? <div className="flex flex-wrap items-center gap-3">{extra}</div> : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-small text-ink-2">
        {gb(view.downloadBytes)} download from {view.source}
      </p>
      <p className="m-0">
        Life OS reads messages, drafts replies and builds screens with three small models trained for it. Setting up downloads{' '}
        {view.missing.join(', ')} and adds {view.missing.length === 1 ? 'it' : 'them'} to Ollama on this device. Nothing from your vault is sent.
      </p>
      {phase.kind === 'failed' ? (
        <p role="alert" className="m-0 text-small text-ink">
          {phase.message}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" icon={<DownloadSimpleIcon aria-hidden="true" />} onClick={() => void start()}>
          {phase.kind === 'failed' ? 'Try the setup again' : 'Set up the local models'}
        </Button>
        {extra}
      </div>
    </div>
  );
}

function DownloadLog({ log }: { log: DownloadLogEntry[] }) {
  if (log.length === 0) return null;
  return (
    <details className="text-small text-ink-2">
      <summary>Downloads made by the setup ({log.length})</summary>
      <ul className="m-0 mt-2 flex list-none flex-col gap-1 p-0">
        {log
          .slice()
          .reverse()
          .map((e) => (
            <li key={`${e.at}${e.url}`} className="figures">
              {new Date(e.at).toLocaleString()} · GET {e.url} · {gb(e.bytes)} · {e.status === 'ok' ? 'done' : 'stopped'}
            </li>
          ))}
      </ul>
    </details>
  );
}

/** The Connections section: always shows where the local models stand. */
export function ModelSetupSection({ bridge }: { bridge: ModelsBridge }) {
  const setup = useModelSetup(bridge);
  const { view, phase } = setup;
  if (view === null) return null;
  const ready = view.ollama && view.missing.length === 0 && phase.kind !== 'running';
  return (
    <div className="flex flex-col gap-3" data-testid="model-setup">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>Local models</span>
        {ready ? (
          <Chip icon={<CheckCircleIcon weight="fill" aria-hidden="true" className="text-state-fits" />}>Set up</Chip>
        ) : (
          <Chip icon={<CircleDashedIcon aria-hidden="true" className="text-label-missing" />}>Not set up</Chip>
        )}
      </div>
      {!view.ollama ? <NoOllama onCheck={() => void setup.refresh()} /> : null}
      {view.ollama && ready ? (
        <p role={phase.kind === 'done' ? 'status' : undefined} className="m-0 text-small text-ink-2">
          {phase.kind === 'done' ? 'The local models are ready. Life OS uses them now.' : 'lifeos-read, lifeos-screen and lifeos-draft are in Ollama on this device.'}
        </p>
      ) : null}
      {view.ollama && !ready ? <SetupBody {...setup} view={view} /> : null}
      <DownloadLog log={view.log} />
    </div>
  );
}

/** The launch prompt: shown while models are missing, until set up or "Don't ask again". */
export function ModelSetupPrompt({ bridge }: { bridge: ModelsBridge }) {
  const setup = useModelSetup(bridge);
  const [closed, setClosed] = useState(() => localStorage.getItem(PROMPT_SETTING_KEY) === 'never');
  const { view, phase } = setup;
  if (closed || view === null) return null;
  const needed = !view.ollama || view.missing.length > 0 || phase.kind === 'running' || phase.kind === 'done';
  if (!needed) return null;
  const never = (): void => {
    localStorage.setItem(PROMPT_SETTING_KEY, 'never');
    setClosed(true);
  };
  const notNow = (
    <>
      <Button variant="text" size="sm" onClick={() => setClosed(true)}>
        Not now
      </Button>
      <Button variant="text" size="sm" onClick={never}>
        Don’t ask again
      </Button>
    </>
  );
  return (
    <Card as="section" size="standard" aria-labelledby="model-setup-prompt" className="fixed right-4 bottom-4 z-50 flex max-w-md flex-col gap-3" data-testid="model-setup-prompt">
      <h2 id="model-setup-prompt" className="m-0 text-card-title">
        Set up the local models
      </h2>
      {!view.ollama ? (
        <>
          <NoOllama onCheck={() => void setup.refresh()} />
          <div className="flex gap-3">{notNow}</div>
        </>
      ) : phase.kind === 'done' ? (
        <>
          <p role="status" className="m-0">
            The local models are ready. Life OS uses them now.
          </p>
          <div>
            <Button onClick={() => setClosed(true)}>Close</Button>
          </div>
        </>
      ) : (
        <SetupBody {...setup} view={view} extra={notNow} />
      )}
    </Card>
  );
}

/** Mounts the launch prompt in its own root beside the app (desktop only; main.tsx loads this lazily). */
export function mountModelSetupPrompt(): void {
  const bridge = modelsBridge();
  if (bridge === null) return;
  const host = document.createElement('div');
  document.body.append(host);
  createRoot(host).render(<ModelSetupPrompt bridge={bridge} />);
}
