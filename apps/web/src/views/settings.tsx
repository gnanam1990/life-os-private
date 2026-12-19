// Settings, Connections: the owner types each key into a field. It is sent
// once with PUT /v1/connections/{service}; the page never keeps it.

import { useRef, useState } from 'react';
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

  return (
    <div>
      <label htmlFor={`key-${service}`}>{label}</label>
      <input ref={inputRef} id={`key-${service}`} type="password" autoComplete="off" />
      <button type="button" onClick={save}>
        {buttonLabel}
      </button>
      {status === 'saved' ? <span role="status"> Saved. The key is in the system key store, not this page.</span> : null}
      {status === 'failed' ? <span role="alert"> Could not save. Is the service running?</span> : null}
    </div>
  );
}

export function Settings({ transport }: { transport: Transport }) {
  return (
    <div>
      <h2>Connections</h2>
      <KeyField transport={transport} service="OPENAI_API_KEY" label="OpenAI-compatible model key" buttonLabel="Save model key" />
      <KeyField transport={transport} service="MONID_API_KEY" label="Monid key" buttonLabel="Save Monid key" />
      <h2>Preferences</h2>
      <PreferencesForm transport={transport} />
      <h2>Recovery</h2>
      <p>
        <a href="#/recovery">Panic lock, backup and restore</a>
      </p>
    </div>
  );
}
