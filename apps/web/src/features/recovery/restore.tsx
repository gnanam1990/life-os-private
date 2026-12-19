import { useRef, useState } from 'react';
import type { Transport } from '../../transport.js';
import { unwrapEnvelope } from './api.js';
import { recoveryCopyClass, recoveryHeadingClass, recoveryInputClass, recoveryPanelClass, recoveryPrimaryButtonClass } from './ui-classes.js';

interface RestoreResponse {
  restored: number;
  revocationsAppliedFirst: boolean;
}

function encodeBackupText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) return btoa(trimmed);
  return trimmed;
}

function readFileText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result ?? '')));
    reader.addEventListener('error', () => reject(new Error('backup file unreadable')));
    reader.readAsText(file);
  });
}

async function readBackupFile(file: File): Promise<string> {
  return encodeBackupText(await readFileText(file));
}

function parseRestoreError(value: unknown, fallback: string): string {
  const body = unwrapEnvelope<RestoreResponse>(value);
  return body.ok ? fallback : body.error;
}

export function RecoveryRestorePanel({ transport }: { transport: Transport }) {
  const keyInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RestoreResponse | null>(null);

  const restore = async (): Promise<void> => {
    if (file === null) {
      setError('Choose the encrypted backup file.');
      return;
    }
    const recoveryKey = keyInputRef.current?.value ?? '';
    if (!/^[0-9a-f]{64}$/.test(recoveryKey)) {
      setError('Enter the recovery key exactly as it was shown.');
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    let backupBase64: string;
    try {
      backupBase64 = await readBackupFile(file);
    } catch {
      setBusy(false);
      setError('The backup file could not be read.');
      return;
    }
    const res = await transport.post('/v1/restore', { backupBase64, recoveryKey });
    setBusy(false);
    if (keyInputRef.current !== null) keyInputRef.current.value = '';
    if (!res.ok) {
      setError('The restore could not be completed.');
      return;
    }
    const body = unwrapEnvelope<RestoreResponse>(res.value);
    if (!body.ok) {
      setError(parseRestoreError(res.value, 'The restore could not be completed.'));
      return;
    }
    if (typeof body.value.restored !== 'number') {
      setError('The service returned an unreadable restore result.');
      return;
    }
    setResult(body.value);
  };

  return (
    <section aria-label="Restore" className={recoveryPanelClass}>
      <h2 className={recoveryHeadingClass}>Restore into a new profile</h2>
      <p className={recoveryCopyClass}>Restore runs only into a new, empty profile. The recovery key is never shown back or stored by this screen.</p>
      <label className="flex flex-col gap-2 text-sm font-medium text-neutral-800">
        Backup file{' '}
        <input
          className={recoveryInputClass}
          type="file"
          aria-label="Backup file"
          accept=".lifeos-backup,application/json,text/plain"
          onChange={(event) => setFile(event.currentTarget.files?.[0] ?? null)}
        />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium text-neutral-800">
        Recovery key{' '}
        <input
          className={recoveryInputClass}
          type="password"
          aria-label="Recovery key"
          autoComplete="off"
          ref={keyInputRef}
        />
      </label>
      <button type="button" className={recoveryPrimaryButtonClass} disabled={busy} onClick={() => void restore()}>
        Restore into a new profile
      </button>
      {error !== null ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {result !== null ? (
        <div className="space-y-2 rounded-xl bg-neutral-50 p-4">
          <p className="text-sm text-neutral-800">Restore complete: {result.restored} records restored.</p>
          {result.revocationsAppliedFirst ? <p>Revocations were applied before connections could be enabled.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
