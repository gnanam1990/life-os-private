import type { Ports, Watch } from '@lifeos/contracts';
import { WatchSchema } from '@lifeos/contracts';
import type { LifeOs } from '@lifeos/app-core';
import { openVault, Repository } from '@lifeos/store';

export interface CatchUpResult {
  checked: number;
  errors: string[];
}

function due(watch: Watch, nowIso: string): boolean {
  return watch.state === 'active' && watch.nextAttemptAt !== null && watch.nextAttemptAt <= nowIso;
}

async function checkOne(core: LifeOs, repo: Repository<Watch>, watch: Watch, vaultId: string): Promise<string | null> {
  const response = await core.handle({
    method: 'POST',
    path: `/v1/watches/${watch.id}/check`,
    query: {},
    context: { actorId: 'owner', vaultId, requestId: crypto.randomUUID() },
  });
  if (!response.success) {
    const code = (response.error as { code?: unknown } | null)?.code;
    return `${watch.id}:${typeof code === 'string' ? code : 'INTERNAL'}`;
  }
  return null;
}

// Mobile operating systems do not let the web-view core run in every wake
// slot. The honest lower rung is one catch-up pass whenever the app becomes
// active; nextAttemptAt remains the real scheduler record shown to the owner.
export async function runMobileCatchUp(core: LifeOs, ports: Ports, vaultId: string): Promise<CatchUpResult> {
  const keyResult = await ports.keyProvider.getVaultKey(vaultId);
  if (!keyResult.ok) return { checked: 0, errors: ['vault-key-unavailable'] };
  const opened = await openVault(ports.dbFactory, vaultId, keyResult.value, []);
  if (!opened.ok) return { checked: 0, errors: ['vault-unavailable'] };
  const errors: string[] = [];
  let checked = 0;
  try {
    const repo = new Repository<Watch>(opened.value.db, WatchSchema, 'watch', opened.value.key);
    const nowIso = ports.clock.now().toISOString();
    const watches = (await repo.findAll(vaultId)).filter((watch) => due(watch, nowIso));
    for (const watch of watches) {
      const beforeFingerprint = watch.alertFingerprint;
      const failure = await checkOne(core, repo, watch, vaultId);
      if (failure !== null) {
        errors.push(failure);
        continue;
      }
      checked += 1;
      const after = await repo.findById(vaultId, watch.id);
      if (after?.alertFingerprint !== undefined && after.alertFingerprint !== null && after.alertFingerprint !== beforeFingerprint) {
        await ports.notifier?.notify({
          id: `watch-crossing:${after.alertFingerprint}`,
          title: 'Life OS',
          body: 'A watch reached its target.',
          route: '/today',
        });
      }
    }
  } finally {
    await opened.value.db.close();
  }
  return { checked, errors };
}
