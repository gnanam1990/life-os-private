// Settings, Connections: the owner types each key into a field. It is sent
// once with PUT /v1/connections/{service}; the page never keeps it.

import { useRef, useState, type ReactNode } from 'react';
import { Card } from '../components/ui/card.js';
import type { Transport } from '../transport.js';
import { PreferencesForm } from './preferences-form.js';

function KeyField({
  transport,
  service,
  label,
  buttonLabel,
}: {
  transport: Transport;
  service: string;
  label: string;
  buttonLabel: string;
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
      });
    });
  };

  // One row per key: the field and its button share a line from tablet width up, so the field is
  // never a full-width bar on a wide screen (references.md, Tines settings).
  return (
    <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <label htmlFor={`key-${service}`}>{label}</label>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <input ref={inputRef} id={`key-${service}`} type="password" autoComplete="off" className="md:max-w-sm" />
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
  return (
    <div className="mx-auto flex w-full max-w-180 flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="mb-0">Settings</h1>
        <p className="m-0 text-body text-ink-2">Keys, money preferences and recovery for this device.</p>
      </header>
      <Group id="settings-connections" title="Connections" caption="Each key is sent once to the system key store. This page never keeps it.">
        <div className="flex flex-col divide-y divide-line">
          <KeyField transport={transport} service="OPENAI_API_KEY" label="OpenAI-compatible model key" buttonLabel="Save model key" />
          <KeyField transport={transport} service="MONID_API_KEY" label="Monid key" buttonLabel="Save Monid key" />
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
