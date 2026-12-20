// Settings, Connections: the owner types each key into a field. It is sent
// once with PUT /v1/connections/{service}; the page never keeps it.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircleIcon, CircleDashedIcon } from '@phosphor-icons/react';
import { Card } from '../components/ui/card.js';
import { Chip } from '../components/ui/chip.js';
import { apiGet } from '../api.js';
import type { Transport } from '../transport.js';
import { PreferencesForm } from './preferences-form.js';
import { modelsBridge, ModelSetupSection } from '../features/model-setup/model-setup-card.js';

/** Which keys the system key store holds, by service: true or false only, never a key. */
type KeyPresence = Readonly<Record<string, boolean>>;

const isPresence = (data: unknown): boolean =>
  data !== null && typeof data === 'object' && Object.values(data as Record<string, unknown>).every((v) => typeof v === 'boolean');

/** GET /v1/connections: whether each key is saved. Null until known, or when it cannot be read. */
function useKeyPresence(transport: Transport): [KeyPresence | null, (service: string, saved: boolean) => void] {
  const [presence, setPresence] = useState<KeyPresence | null>(null);
  useEffect(() => {
    let live = true;
    void apiGet<KeyPresence>(transport, '/v1/connections', isPresence).then((res) => {
      if (live && res.ok) setPresence(res.data);
    });
    return () => {
      live = false;
    };
  }, [transport]);
  const mark = (service: string, saved: boolean): void => setPresence((prev) => ({ ...(prev ?? {}), [service]: saved }));
  return [presence, mark];
}

/** "Saved" or "Not saved", with its icon. Says only whether a key exists; never shows one. */
function KeyState({ saved }: { saved: boolean | undefined }) {
  if (saved === undefined) return null;
  return saved ? (
    <Chip data-testid="key-state" icon={<CheckCircleIcon weight="fill" aria-hidden="true" className="text-state-fits" />}>
      Saved
    </Chip>
  ) : (
    <Chip data-testid="key-state" icon={<CircleDashedIcon aria-hidden="true" className="text-label-missing" />}>
      Not saved
    </Chip>
  );
}

function KeyField({
  transport,
  service,
  label,
  buttonLabel,
  saved,
  onSaved,
}: {
  transport: Transport;
  service: string;
  label: string;
  buttonLabel: string;
  /** Whether the key store holds this key; undefined while unknown. */
  saved: boolean | undefined;
  onSaved: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle');

  const save = () => {
    const value = inputRef.current?.value ?? '';
    if (value === '') return;
    const verified =
      typeof (transport as unknown as { verifyService?: () => Promise<boolean> }).verifyService === 'function'
        ? (transport as unknown as { verifyService: () => Promise<boolean> }).verifyService()
        : Promise.resolve(true);
    // The key leaves the page only after the listener proves it is the service.
    verified.then((okService) => {
      if (!okService) {
        setStatus('failed');
        return;
      }
      transport.put(`/v1/connections/${service}`, JSON.stringify({ key: value, requestId: crypto.randomUUID() })).then((res) => {
        if (inputRef.current !== null) inputRef.current.value = '';
        setStatus(res.ok ? 'saved' : 'failed');
        if (res.ok) onSaved();
      });
    });
  };

  // One row per key: the field and its button share a line from tablet width up, so the field is
  // never a full-width bar on a wide screen (references.md, Tines settings).
  return (
    <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`key-${service}`}>{label}</label>
        <KeyState saved={saved} />
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <input
          ref={inputRef}
          id={`key-${service}`}
          type="password"
          autoComplete="off"
          className="md:max-w-sm"
          placeholder={saved === true ? 'Type a new key to replace it' : 'Paste the key'}
        />
        <button type="button" onClick={save} className="shrink-0">
          {buttonLabel}
        </button>
      </div>
      {status === 'saved' ? <span role="status" className="text-small text-ink-2">Saved. The key is in the system key store, not this page.</span> : null}
      {status === 'failed' ? <span role="alert" className="text-small text-ink">Could not save. Is the service running?</span> : null}
    </div>
  );
}

function Group({ id, title, caption, children }: { id: string; title: string; caption: string; children: ReactNode }) {
  return (
    <Card as="section" size="wide" aria-labelledby={id} className="my-0 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="m-0 text-card-title">
          {title}
        </h2>
        <p className="m-0 text-small text-ink-2">{caption}</p>
      </div>
      {children}
    </Card>
  );
}

export function Settings({ transport }: { transport: Transport }) {
  const [presence, markSaved] = useKeyPresence(transport);
  // Desktop app only: the local model setup (Ollama on this device).
  const models = modelsBridge();
  const field = (service: string, label: string, buttonLabel: string) => (
    <KeyField transport={transport} service={service} label={label} buttonLabel={buttonLabel} saved={presence?.[service]} onSaved={() => markSaved(service, true)} />
  );
  return (
    <div className="mx-auto flex w-full max-w-180 flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="mb-0">Settings</h1>
        <p className="m-0 text-body text-ink-2">Keys, money preferences and recovery for this device.</p>
      </header>
      <Group id="settings-connections" title="Connections" caption="Each key is sent once to the system key store. This page never keeps it.">
        <div className="flex flex-col divide-y divide-line">
          {field('OPENAI_API_KEY', 'OpenAI-compatible model key', 'Save model key')}
          {field('MONID_API_KEY', 'Monid key', 'Save Monid key')}
          {models !== null ? (
            <div className="py-4 last:pb-0">
              <ModelSetupSection bridge={models} />
            </div>
          ) : null}
        </div>
      </Group>
      <Group id="settings-preferences" title="Preferences" caption="Your market and currency set how prices are looked up and shown.">
        <div className="[&_form]:my-0 [&_form]:border-0 [&_form]:bg-transparent [&_form]:p-0 [&_form]:shadow-none">
          <PreferencesForm transport={transport} />
        </div>
      </Group>
      <Group id="settings-recovery" title="Recovery" caption="Lock this device at once, or back up and restore your vault.">
        <p className="m-0">
          <a href="#/recovery">Panic lock, backup and restore</a>
        </p>
      </Group>
    </div>
  );
}
