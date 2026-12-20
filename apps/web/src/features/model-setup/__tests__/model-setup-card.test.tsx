// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ModelSetupPrompt, ModelSetupSection, PROMPT_SETTING_KEY, type ModelSetupView, type ModelsBridge, type SetupProgress, type SetupResult } from '../model-setup-card.js';

// The desktop app offers to set up its three trained models when Ollama lacks them. The download
// is 8.4 GB, so the card names its size and source and nothing starts without the owner's click.

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const MISSING: ModelSetupView = {
  ollama: true,
  missing: ['lifeos-read', 'lifeos-screen', 'lifeos-draft'],
  downloadBytes: 3 * 2783447008,
  source: 'github.com/gnanam1990/life-os',
  running: false,
  log: [],
};

function fakeBridge(view: ModelSetupView, result: SetupResult = { ok: true, created: MISSING.missing }) {
  let listener: ((p: SetupProgress) => void) | null = null;
  let finish: (r: SetupResult) => void = () => undefined;
  let current = view;
  const bridge: ModelsBridge = {
    status: vi.fn(async () => ({ ok: true as const, value: current })),
    setup: vi.fn(
      () =>
        new Promise<SetupResult>((resolve) => {
          finish = (r) => {
            if (r.ok) current = { ...current, missing: [], downloadBytes: 0 };
            resolve(r);
          };
        }),
    ),
    onProgress: (l) => {
      listener = l;
      return () => {
        listener = null;
      };
    },
  };
  return { bridge, emit: (p: SetupProgress) => listener?.(p), finish: () => finish(result) };
}

describe('ModelSetupSection (Connections)', () => {
  it('names the download and its source, and downloads nothing until the owner clicks', async () => {
    const { bridge, emit, finish } = fakeBridge(MISSING);
    render(<ModelSetupSection bridge={bridge} />);
    expect(await screen.findByText('8.4 GB download from github.com/gnanam1990/life-os')).toBeTruthy();
    expect(screen.getByText(/Nothing from your vault is sent/)).toBeTruthy();
    expect(bridge.setup).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Set up the local models' }));
    expect(bridge.setup).toHaveBeenCalledTimes(1);
    act(() => emit({ model: 'lifeos-read', index: 1, count: 3, step: 'download', done: 1.2e9, total: 2783447008 }));
    expect(screen.getByText('Downloading lifeos-read (1 of 3)')).toBeTruthy();
    expect(screen.getByText('1.2 GB of 2.8 GB')).toBeTruthy();

    await act(async () => finish());
    expect(await screen.findByText('The local models are ready. Life OS uses them now.')).toBeTruthy();
    expect(screen.getByText('Set up')).toBeTruthy();
  });

  it('says plainly when the setup fails and offers to try again', async () => {
    const { bridge, finish } = fakeBridge(MISSING, { ok: false, message: 'Ollama stopped answering. Start Ollama and click Set up again; finished downloads are kept.' });
    render(<ModelSetupSection bridge={bridge} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Set up the local models' }));
    await act(async () => finish());
    expect((await screen.findByRole('alert')).textContent).toBe('Ollama stopped answering. Start Ollama and click Set up again; finished downloads are kept.');
    expect(screen.getByRole('button', { name: 'Try the setup again' })).toBeTruthy();
  });

  it('links to the Ollama download when Ollama is not installed or not running', async () => {
    const { bridge } = fakeBridge({ ...MISSING, ollama: false, missing: [], downloadBytes: 0 });
    render(<ModelSetupSection bridge={bridge} />);
    const link = await screen.findByRole('link', { name: 'Get Ollama' });
    expect(link.getAttribute('href')).toBe('https://ollama.com/download');
    expect(screen.getByText(/Ollama is not installed or not running/)).toBeTruthy();
  });

  it('shows the models as set up, with the downloads the setup made', async () => {
    const { bridge } = fakeBridge({ ...MISSING, missing: [], downloadBytes: 0, log: [{ at: '2026-12-20T10:00:00Z', url: 'https://github.com/x/part00', bytes: 1391723504, status: 'ok' }] });
    render(<ModelSetupSection bridge={bridge} />);
    expect(await screen.findByText('lifeos-read, lifeos-screen and lifeos-draft are in Ollama on this device.')).toBeTruthy();
    expect(screen.getByText('Downloads made by the setup (1)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set up the local models' })).toBeNull();
  });
});

describe('ModelSetupPrompt (launch)', () => {
  it("closes for good with Don't ask again", async () => {
    const { bridge } = fakeBridge(MISSING);
    const { unmount } = render(<ModelSetupPrompt bridge={bridge} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Don’t ask again' }));
    expect(screen.queryByTestId('model-setup-prompt')).toBeNull();
    expect(localStorage.getItem(PROMPT_SETTING_KEY)).toBe('never');
    unmount();
    render(<ModelSetupPrompt bridge={bridge} />);
    await act(async () => undefined);
    expect(screen.queryByTestId('model-setup-prompt')).toBeNull();
    expect(bridge.setup).not.toHaveBeenCalled();
  });

  it('stays away when every model is there', async () => {
    const { bridge } = fakeBridge({ ...MISSING, missing: [], downloadBytes: 0 });
    render(<ModelSetupPrompt bridge={bridge} />);
    await act(async () => undefined);
    expect(screen.queryByTestId('model-setup-prompt')).toBeNull();
  });

  it('Not now closes it for this run only', async () => {
    const { bridge } = fakeBridge(MISSING);
    render(<ModelSetupPrompt bridge={bridge} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(screen.queryByTestId('model-setup-prompt')).toBeNull();
    expect(localStorage.getItem(PROMPT_SETTING_KEY)).toBeNull();
  });
});
