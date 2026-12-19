import type { Transport } from '../../transport.js';
import { RecoveryBackupPanel } from './backup.js';
import { RecoveryRestorePanel } from './restore.js';
import { recoveryCopyClass } from './ui-classes.js';

export function RecoveryScreen({ transport, privateDisplay = false }: { transport: Transport; privateDisplay?: boolean }) {
  return (
    <section aria-label="Recovery" className="mx-auto max-w-3xl space-y-6 p-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-neutral-950">Recovery</h1>
        <p className={recoveryCopyClass}>Lock, backup and restore controls are available here. The panic lock control remains visible on every screen.</p>
      </div>
      <RecoveryBackupPanel transport={transport} privateDisplay={privateDisplay} />
      <RecoveryRestorePanel transport={transport} />
    </section>
  );
}
