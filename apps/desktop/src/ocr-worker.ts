// The invoice reader (workers/ocr, Python) as the desktop app runs it: found, started with a
// fresh token, restarted after a crash, stopped on quit. When it cannot run, the plan says what
// is missing and the exact commands to set it up; invoice upload then answers "not set up" and
// typed entry keeps working. D-ocr: the worker listens on 127.0.0.1:8791 only.
import { join } from 'node:path';

export interface OcrWorkerPlanInput {
  env: Record<string, string | undefined>;
  platform: NodeJS.Platform;
  /** process.resourcesPath of the packaged app, or null when running from source. */
  resourcesPath: string | null;
  /** app.getAppPath(): the app folder (or app.asar) inside resources, or apps/desktop from source. */
  appPath: string;
  userData: string;
  exists: (path: string) => boolean;
}

export type OcrWorkerPlan =
  | { kind: 'ready'; python: string; args: string[]; cwd: string }
  | { kind: 'missing'; reason: 'no_worker' | 'no_python'; fix: string };

const ENTRY = ['-m', 'ocr_worker.server'];

function venvPython(venv: string, platform: NodeJS.Platform): string {
  return platform === 'win32' ? join(venv, 'Scripts', 'python.exe') : join(venv, 'bin', 'python3');
}

function workerDirs(input: OcrWorkerPlanInput): string[] {
  const dirs: string[] = [];
  const fromEnv = input.env['LIFEOS_OCR_DIR'];
  if (fromEnv !== undefined && fromEnv !== '') dirs.push(fromEnv);
  if (input.resourcesPath !== null) dirs.push(join(input.resourcesPath, 'ocr'));
  // From source: apps/desktop -> the repository's workers/ocr.
  dirs.push(join(input.appPath, '..', '..', 'workers', 'ocr'));
  return dirs;
}

/** "Run <venv step>, then <pip step>"; on macOS first how to get Python 3.12, as its own sentence. */
function setupCommands(venv: string, dir: string, platform: NodeJS.Platform): string {
  const pip = platform === 'win32' ? join(venv, 'Scripts', 'pip') : join(venv, 'bin', 'pip');
  const make = platform === 'win32' ? `py -3.12 -m venv "${venv}"` : `python3.12 -m venv "${venv}"`;
  const steps = `${make}, then "${pip}" install -r "${join(dir, 'requirements.txt')}"`;
  // Stock macOS ships no python3.12: say how to get it before the venv step.
  return platform === 'darwin' ? `Get Python 3.12 first (brew install python@3.12, or the installer from python.org). Then run ${steps}` : `Run ${steps}`;
}

export function planOcrWorker(input: OcrWorkerPlanInput): OcrWorkerPlan {
  const dir = workerDirs(input).find((d) => input.exists(join(d, 'ocr_worker', 'server.py')));
  if (dir === undefined) {
    return { kind: 'missing', reason: 'no_worker', fix: 'Invoice reading is not installed with this copy of Life OS. Type the figures instead.' };
  }
  const userVenv = join(input.userData, 'ocr-worker', '.venv');
  const pythons = [input.env['LIFEOS_OCR_PYTHON'], venvPython(userVenv, input.platform), venvPython(join(dir, '.venv'), input.platform)];
  const python = pythons.find((p): p is string => p !== undefined && p !== '' && input.exists(p));
  if (python === undefined) {
    return {
      kind: 'missing',
      reason: 'no_python',
      fix: `Invoice reading needs Python 3.12 and its reader packages. ${setupCommands(userVenv, dir, input.platform)}, then restart Life OS. Typed entry works meanwhile.`,
    };
  }
  return { kind: 'ready', python, args: [...ENTRY], cwd: dir };
}

export interface ChildLike {
  on(event: 'exit', listener: (code: number | null) => void): unknown;
  on(event: 'error', listener: (err: Error) => void): unknown;
  kill(): boolean;
}

export interface SuperviseDeps {
  spawn: (cmd: string, args: readonly string[], opts: { cwd: string; env: Record<string, string | undefined>; stdio: 'ignore'; windowsHide: boolean }) => ChildLike;
  token: string;
  env: Record<string, string | undefined>;
  log: (line: string) => void;
}

const MAX_RESTARTS = 5;
const FIRST_DELAY_MS = 1000;

/** Starts the worker and keeps it running; stop() ends it for good (app quit). */
export function superviseOcrWorker(plan: Extract<OcrWorkerPlan, { kind: 'ready' }>, deps: SuperviseDeps): { stop(): void } {
  let child: ChildLike | null = null;
  let stopped = false;
  let restarts = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const start = (): void => {
    const started = deps.spawn(plan.python, plan.args, {
      cwd: plan.cwd,
      env: { ...deps.env, LIFEOS_OCR_TOKEN: deps.token },
      stdio: 'ignore',
      windowsHide: true,
    });
    child = started;
    let ended = false;
    const onEnd = (): void => {
      if (ended) return;
      ended = true;
      if (stopped) return;
      if (restarts >= MAX_RESTARTS) {
        deps.log('[ocr] the invoice reader keeps stopping; stopped restarting it. Typed entry still works.');
        return;
      }
      const delay = FIRST_DELAY_MS * 2 ** restarts;
      restarts += 1;
      deps.log(`[ocr] the invoice reader stopped; starting it again in ${delay / 1000}s`);
      timer = setTimeout(start, delay);
    };
    started.on('exit', onEnd);
    started.on('error', onEnd);
  };

  start();
  return {
    stop(): void {
      stopped = true;
      if (timer !== null) clearTimeout(timer);
      child?.kill();
    },
  };
}
