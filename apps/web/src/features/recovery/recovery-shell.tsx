import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Transport } from '../../transport.js';
import { unwrapEnvelope } from './api.js';
import { recoveryDangerButtonClass, recoveryPrimaryButtonClass } from './ui-classes.js';

interface RecoveryLockState {
  locked: boolean;
  busy: boolean;
  error: string | null;
  lock(): Promise<void>;
  unlock(): Promise<void>;
}

const RecoveryLockContext = createContext<RecoveryLockState | null>(null);

function useRequiredRecoveryLock(): RecoveryLockState {
  const value = useContext(RecoveryLockContext);
  if (value === null) throw new Error('recovery lock controls must be inside RecoveryShell');
  return value;
}

export function useRecoveryLock(): RecoveryLockState {
  return useRequiredRecoveryLock();
}

/** True while the app is locked; false outside a RecoveryShell (a screen tested on its own). */
export function useIsLocked(): boolean {
  return useContext(RecoveryLockContext)?.locked ?? false;
}

function lockSucceeded(value: unknown): boolean {
  return typeof value === 'object' && value !== null && (value as { locked?: unknown }).locked === true;
}

/**
 * Holds the lock state for everything inside it. `bar` false leaves the controls to the host
 * (the chat top bar shows Lock and the locked banner); the default keeps the standalone bar.
 */
export function RecoveryShell({ transport, children, bar = true }: { transport: Transport; children: ReactNode; bar?: boolean }) {
  // A screen may mount its own shell inside the app's: the outer one already shows the lock.
  const outer = useContext(RecoveryLockContext);
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A lock outlives a restart: read it once, so the bar and every screen show it.
  useEffect(() => {
    void transport.get('/v1/lock').then((r) => r.ok && lockSucceeded((r.value as { data?: unknown } | null)?.data) && setLocked(true));
  }, [transport]);

  const state = useMemo<RecoveryLockState>(() => ({
    locked,
    busy,
    error,
    async lock() {
      setBusy(true);
      setError(null);
      const res = await transport.post('/v1/lock', { reason: 'owner panic lock' });
      setBusy(false);
      if (!res.ok) {
        setError('The panic lock could not be engaged.');
        return;
      }
      const body = unwrapEnvelope<{ locked: boolean }>(res.value);
      if (!body.ok || !lockSucceeded(body.value)) {
        setError(body.ok ? 'The service did not confirm the lock.' : body.error);
        return;
      }
      setLocked(true);
    },
    async unlock() {
      setBusy(true);
      setError(null);
      const res = await transport.post('/v1/unlock', { proof: 'local-sign-in' });
      setBusy(false);
      if (!res.ok) {
        setError('The app could not be unlocked.');
        return;
      }
      const body = unwrapEnvelope<{ locked: boolean }>(res.value);
      if (!body.ok) {
        setError(body.error);
        return;
      }
      setLocked(false);
    },
  }), [busy, error, locked, transport]);

  if (outer !== null) return <>{children}</>;
  if (!bar) {
    return (
      <RecoveryLockContext.Provider value={state}>
        <div data-testid="recovery-shell" data-locked={locked}>
          {children}
        </div>
      </RecoveryLockContext.Provider>
    );
  }
  return (
    <RecoveryLockContext.Provider value={state}>
      <div data-testid="recovery-shell" data-locked={locked} className="min-h-screen">
        <aside aria-label="Recovery controls" className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-line bg-page px-4 py-3">
          <div className="text-sm font-medium text-ink">Recovery</div>
          <div className="flex items-center gap-3">
            <PanicLockControl />
            {locked ? <p role="status" className="text-sm font-medium text-danger">The app is locked.</p> : null}
          </div>
          {error !== null ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        </aside>
        {children}
      </div>
    </RecoveryLockContext.Provider>
  );
}

export function PanicLockControl() {
  const { locked, busy, lock, unlock } = useRequiredRecoveryLock();
  if (locked) {
    return (
      <button type="button" className={recoveryPrimaryButtonClass} disabled={busy} onClick={() => void unlock()}>
        I completed device sign-in
      </button>
    );
  }
  return (
    <button type="button" className={recoveryDangerButtonClass} disabled={busy} onClick={() => void lock()}>
      Panic lock
    </button>
  );
}

export function LockSensitiveControl({
  label,
  onActivate,
  disabled = false,
}: {
  label: string;
  onActivate(): void;
  disabled?: boolean;
}) {
  const { locked } = useRequiredRecoveryLock();
  return (
    <button type="button" data-outside-action="true" className={recoveryPrimaryButtonClass} disabled={disabled || locked} onClick={onActivate}>
      {label}
    </button>
  );
}
