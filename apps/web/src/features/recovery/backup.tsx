import { useState } from 'react';
import type { Transport } from '../../transport.js';
import { unwrapEnvelope } from './api.js';
import { safeBackupFilename } from './private-display.js';
import { recoveryCopyClass, recoveryHeadingClass, recoveryPanelClass, recoveryPrimaryButtonClass } from './ui-classes.js';

const SHOWN_ONCE_KEY = 'lifeos.recovery-key-shown';

interface BackupResponse {
  backupBase64: string;
  version: number;
  recoveryKey?: string;
}

interface CreatedBackup {
  backupBase64: string;
  version: number;
  recoveryKey: string | null;
  revealRecoveryKey: boolean;
  filename: string;
}

function backupWasShown(): boolean {
  return localStorage.getItem(SHOWN_ONCE_KEY) === 'true';
}

function markBackupShown(): void {
  localStorage.setItem(SHOWN_ONCE_KEY, 'true');
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function downloadBackup(backup: CreatedBackup): void {
  const bytes = base64ToBytes(backup.backupBase64);
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/vnd.lifeos.backup+json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = backup.filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function parseBackupResponse(data: BackupResponse, alreadyShown: boolean): CreatedBackup | null {
  if (typeof data.backupBase64 !== 'string' || data.backupBase64.length === 0) return null;
  const recoveryKey = typeof data.recoveryKey === 'string' && data.recoveryKey.length > 0 ? data.recoveryKey : null;
  const revealRecoveryKey = recoveryKey !== null && !alreadyShown;
  return {
    backupBase64: data.backupBase64,
    version: data.version,
    recoveryKey: revealRecoveryKey ? recoveryKey : null,
    revealRecoveryKey,
    filename: safeBackupFilename(new Date().toISOString()),
  };
}

export function RecoveryBackupPanel({ transport, privateDisplay = false }: { transport: Transport; privateDisplay?: boolean }) {
  const [backup, setBackup] = useState<CreatedBackup | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  const createBackup = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    setDownloaded(false);
    const alreadyShown = backupWasShown();
    if (privateDisplay && !alreadyShown) {
      setBusy(false);
      setError('Turn off private display before the first backup so the recovery key can be shown once.');
      return;
    }
    const res = await transport.post('/v1/backup', {});
    setBusy(false);
    if (!res.ok) {
      setError('The backup could not be created.');
      return;
    }
    const body = unwrapEnvelope<BackupResponse>(res.value);
    if (!body.ok) {
      setError(body.error);
      return;
    }
    const created = parseBackupResponse(body.value, alreadyShown);
    if (created === null) {
      setError('The service returned an unreadable backup.');
      return;
    }
    if (created.revealRecoveryKey) markBackupShown();
    setBackup(created);
  };

  const recoveryKeyUnsaved = backup?.revealRecoveryKey === true && backup.recoveryKey !== null;

  return (
    <section aria-label="Backup" className={recoveryPanelClass}>
      <h2 className={recoveryHeadingClass}>Backup</h2>
      <p className={recoveryCopyClass}>The backup file is encrypted. The recovery key is shown once and is never stored by this screen.</p>
      <button type="button" className={recoveryPrimaryButtonClass} disabled={busy || recoveryKeyUnsaved} onClick={() => void createBackup()}>
        Create backup
      </button>
      {error !== null ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
      {backup !== null ? (
        <div className="space-y-3 rounded-xl bg-neutral-50 p-4">
          {backup.revealRecoveryKey ? (
            privateDisplay ? (
              <p>Recovery key hidden while private display is on.</p>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-neutral-700">
                  Recovery key: <code className="break-all rounded bg-white px-2 py-1 font-mono text-xs">{backup.recoveryKey}</code>
                </p>
                <button
                  type="button"
                  className={recoveryPrimaryButtonClass}
                  onClick={() => setBackup({ ...backup, recoveryKey: null, revealRecoveryKey: false })}
                >
                  I saved the recovery key
                </button>
              </div>
            )
          ) : (
            <p className="text-sm text-neutral-700">The recovery key was shown once and cannot be shown again.</p>
          )}
          <button
            type="button"
            className={recoveryPrimaryButtonClass}
            data-download-filename={backup.filename}
            onClick={() => {
              downloadBackup(backup);
              setDownloaded(true);
            }}
          >
            Download backup file
          </button>
          {downloaded ? <p className="text-sm text-neutral-700">Backup file downloaded. Keep it separate from the recovery key.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
