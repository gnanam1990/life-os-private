// The main process's side of the model setup card: status for the page, one setup run at a time,
// progress for the page, and a small log of the downloads (what was fetched from where, when) kept
// in the app's data folder and shown on the Connections screen. No Electron import, so it is tested
// in Node; main.ts wires it to IPC.

import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FetchLike } from './download.js';
import { modelSetupStatus, plainError, setupModels, type DownloadLogEntry, type SetupOptions, type SetupProgress, type SetupStatus } from './setup.js';

const LOG_KEEP = 30;

export type SetupResult = { ok: true; created: string[] } | { ok: false; message: string };

export interface ModelSetupView extends SetupStatus {
  running: boolean;
  log: DownloadLogEntry[];
}

export interface ControllerOptions {
  dataDir: string;
  fetch: FetchLike;
  onProgress: (progress: SetupProgress) => void;
  /** Extra setup options (release URL, test name prefix); the real app passes none. */
  setup?: Partial<SetupOptions>;
}

export function modelSetupController(opts: ControllerOptions) {
  const logPath = join(opts.dataDir, 'model-downloads.json');
  let running: Promise<SetupResult> | null = null;

  const readLog = async (): Promise<DownloadLogEntry[]> => {
    try {
      const parsed = JSON.parse(await readFile(logPath, 'utf8')) as unknown;
      return Array.isArray(parsed) ? (parsed as DownloadLogEntry[]) : [];
    } catch {
      return [];
    }
  };
  // Appends are chained so two entries never race on the file.
  let writes = Promise.resolve();
  const append = (entry: DownloadLogEntry): void => {
    writes = writes.then(async () => {
      const next = [...(await readLog()), entry].slice(-LOG_KEEP);
      await writeFile(logPath, JSON.stringify(next, null, 1)).catch(() => undefined);
    });
  };

  return {
    async status(): Promise<ModelSetupView> {
      const status = await modelSetupStatus(opts.fetch, opts.setup?.manifest, opts.setup?.ollamaUrl, opts.setup?.rename);
      return { ...status, running: running !== null, log: await readLog() };
    },
    /** Starts a setup run, or joins the one already running. */
    start(): Promise<SetupResult> {
      running ??= setupModels({
        workDir: join(opts.dataDir, 'model-downloads'),
        ...opts.setup,
        fetch: opts.fetch,
        onProgress: opts.onProgress,
        onDownload: append,
      })
        .then((created): SetupResult => ({ ok: true, created }))
        .catch((err: unknown): SetupResult => ({ ok: false, message: plainError(err) }))
        .finally(async () => {
          await writes;
          running = null;
        });
      return running;
    },
  };
}

export type ModelSetupController = ReturnType<typeof modelSetupController>;
