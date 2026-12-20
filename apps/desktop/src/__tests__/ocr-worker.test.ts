import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { planOcrWorker, superviseOcrWorker, type OcrWorkerPlanInput } from '../ocr-worker.js';

// QA 0.1.0: the desktop app never started the invoice reader, so every invoice upload
// answered "not set up" with no way to fix it. The app now starts and supervises it as
// `pnpm dev` does, or says exactly what is missing and how to set it up.

const RES = join('C:', 'Program Files', 'Life OS', 'resources');
const DATA = join('C:', 'Users', 'owner', 'AppData', 'Roaming', 'Life OS');

function input(files: string[], over: Partial<OcrWorkerPlanInput> = {}): OcrWorkerPlanInput {
  const set = new Set(files);
  return { env: {}, platform: 'win32', resourcesPath: RES, appPath: join(RES, 'app.asar'), userData: DATA, exists: (p) => set.has(p), ...over };
}

const SHIPPED = join(RES, 'ocr');
const SERVER = join(SHIPPED, 'ocr_worker', 'server.py');
const USER_VENV = join(DATA, 'ocr-worker', '.venv', 'Scripts', 'python.exe');

describe('planOcrWorker', () => {
  it('runs the shipped worker with the Python environment under the app data folder', () => {
    const plan = planOcrWorker(input([SERVER, USER_VENV]));
    expect(plan).toEqual({ kind: 'ready', python: USER_VENV, args: ['-m', 'ocr_worker.server'], cwd: SHIPPED });
  });

  it('says the Python environment is missing and gives the exact setup commands', () => {
    const plan = planOcrWorker(input([SERVER]));
    expect(plan.kind).toBe('missing');
    if (plan.kind !== 'missing') return;
    expect(plan.reason).toBe('no_python');
    expect(plan.fix).toContain('py -3.12 -m venv');
    expect(plan.fix).toContain(join(DATA, 'ocr-worker', '.venv'));
    expect(plan.fix).toContain(join(SHIPPED, 'requirements.txt'));
    expect(plan.fix).toContain('restart Life OS');
  });

  it('says the reader is not installed when no worker folder is found', () => {
    const plan = planOcrWorker(input([]));
    expect(plan).toMatchObject({ kind: 'missing', reason: 'no_worker' });
  });

  it('honours LIFEOS_OCR_DIR and a venv inside that folder (a source checkout)', () => {
    const dir = join('D:', 'src', 'life-os', 'workers', 'ocr');
    const py = join(dir, '.venv', 'Scripts', 'python.exe');
    const plan = planOcrWorker(input([join(dir, 'ocr_worker', 'server.py'), py], { env: { LIFEOS_OCR_DIR: dir } }));
    expect(plan).toEqual({ kind: 'ready', python: py, args: ['-m', 'ocr_worker.server'], cwd: dir });
  });

  it('on macOS first says how to get Python 3.12, which stock macOS lacks, then the venv and pip steps', () => {
    const plan = planOcrWorker(input([SERVER], { platform: 'darwin' }));
    expect(plan.kind).toBe('missing');
    if (plan.kind !== 'missing') return;
    const brew = plan.fix.indexOf('brew install python@3.12');
    expect(brew).toBeGreaterThan(-1);
    expect(plan.fix).toContain('python.org');
    expect(plan.fix.indexOf('python3.12 -m venv')).toBeGreaterThan(brew);
    expect(plan.fix).toContain(join(DATA, 'ocr-worker', '.venv', 'bin', 'pip'));
    // Acceptance 0.1.0: it read "Run Get Python 3.12 first".
    expect(plan.fix).not.toMatch(/Run Get/);
    expect(plan.fix).toMatch(/^Invoice reading needs Python 3\.12 and its reader packages\. Get Python 3\.12 first \(brew install python@3\.12, or the installer from python\.org\)\. Then run python3\.12 -m venv /);
  });

  it('uses bin/python3 off Windows', () => {
    const py = join(DATA, 'ocr-worker', '.venv', 'bin', 'python3');
    const plan = planOcrWorker(input([SERVER, py], { platform: 'darwin' }));
    expect(plan).toMatchObject({ kind: 'ready', python: py });
  });
});

class FakeChild extends EventEmitter {
  killed = false;
  kill(): boolean {
    this.killed = true;
    return true;
  }
}

describe('superviseOcrWorker', () => {
  const plan = { kind: 'ready' as const, python: 'py', args: ['-m', 'ocr_worker.server'], cwd: 'w' };

  it('passes the token to the worker, restarts it after a crash with a delay, and stops it on quit', () => {
    vi.useFakeTimers();
    const children: FakeChild[] = [];
    const spawn = vi.fn((_cmd: string, _args: readonly string[], opts: { env: Record<string, string | undefined> }) => {
      expect(opts.env['LIFEOS_OCR_TOKEN']).toBe('t0ken');
      const c = new FakeChild();
      children.push(c);
      return c;
    });
    const handle = superviseOcrWorker(plan, { spawn, token: 't0ken', env: {}, log: () => undefined });
    expect(spawn).toHaveBeenCalledTimes(1);
    children[0]!.emit('exit', 1);
    expect(spawn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(spawn).toHaveBeenCalledTimes(2);
    handle.stop();
    expect(children[1]!.killed).toBe(true);
    children[1]!.emit('exit', null);
    vi.advanceTimersByTime(60_000);
    expect(spawn).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('gives up after repeated crashes and says so, without a loop', () => {
    vi.useFakeTimers();
    const logs: string[] = [];
    const spawn = vi.fn(() => {
      const c = new FakeChild();
      setTimeout(() => c.emit('exit', 1), 0);
      return c;
    });
    superviseOcrWorker(plan, { spawn, token: 't', env: {}, log: (l) => logs.push(l) });
    vi.advanceTimersByTime(10 * 60_000);
    expect(spawn.mock.calls.length).toBe(6);
    expect(logs.at(-1)).toMatch(/stopped restarting/);
    vi.useRealTimers();
  });
});
