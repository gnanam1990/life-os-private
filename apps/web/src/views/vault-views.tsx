import { useState } from 'react';
import type { Workspace } from '@lifeos/contracts';
import { VaultsScreen, type RevokeResult, type VaultView } from '../features/vaults/vaults-screen.js';
import { WorkspaceSetupScreen, type WorkspaceCreatePayload } from '../features/workspace-setup/workspace-setup-screen.js';
import { apiDelete, apiGet, apiPost, describeFailure, hasList } from '../api.js';
import { go, routeHref } from '../router.js';
import type { Transport } from '../transport.js';
import { useLoad } from '../use-load.js';
import { LoadFailure } from './load-failure.js';

export function VaultsView({ transport }: { transport: Transport }) {
  const loaded = useLoad(() => apiGet<{ vaults: VaultView[] }>(transport, '/v1/vaults', hasList('vaults')), 'vaults');
  if (loaded.state === 'error') return <LoadFailure what="the vault" loaded={loaded} />;
  const revoke = async (_vaultId: string, grantId: string): Promise<RevokeResult> => {
    const res = await apiDelete<{ invalidatedPlans: string[]; invalidatedAlerts: string[] }>(transport, `/v1/grants/${grantId}`);
    if (!res.ok) throw new Error(describeFailure(res));
    loaded.reload();
    return { invalidated: [...res.data.invalidatedPlans, ...res.data.invalidatedAlerts], copiesLeft: [] };
  };
  return (
    <>
      <VaultsScreen
        status={loaded.state === 'loading' ? 'loading' : 'success'}
        vaults={loaded.state === 'ready' ? loaded.data.vaults : []}
        onRevokeGrant={revoke}
        onNewWorkspace={() => go({ name: 'workspace-new' })}
        onBackUp={() => go({ name: 'recovery' })}
        onExport={() => go({ name: 'recovery' })}
        onRetry={loaded.reload}
      />
      <p>
        <a href={routeHref({ name: 'workspaces' })}>Workspaces in this vault</a>
      </p>
    </>
  );
}

/** Creates the workspace, then each accepted grant toward an existing workspace of the target template. */
export function WorkspaceNewView({ transport }: { transport: Transport }) {
  const [note, setNote] = useState<string | null>(null);
  const create = async (payload: WorkspaceCreatePayload): Promise<void> => {
    const made = await apiPost<Workspace>(transport, '/v1/workspaces', { template: payload.template, name: payload.name.trim(), modelRoute: payload.modelRoute });
    if (!made.ok) throw new Error(describeFailure(made));
    const all = await apiGet<Workspace[]>(transport, '/v1/workspaces');
    const others = all.ok ? all.data : [];
    const skipped: string[] = [];
    for (const grant of payload.grants.filter((g) => g.accepted)) {
      const target = others.find((w) => w.template === grant.targetWorkspace && w.id !== made.data.id);
      if (target === undefined) {
        skipped.push(`${grant.field} (no ${grant.targetWorkspace} workspace yet)`);
        continue;
      }
      const granted = await apiPost(transport, '/v1/grants', { fromWorkspaceId: made.data.id, toWorkspaceId: target.id, field: grant.field, purpose: grant.purpose, expiresAt: grant.expiresAt });
      if (!granted.ok) skipped.push(`${grant.field} (${describeFailure(granted)})`);
    }
    setNote(skipped.length > 0 ? `Not shared: ${skipped.join('; ')}.` : null);
  };
  return (
    <>
      <WorkspaceSetupScreen onCreate={create} />
      {note !== null ? <p role="status">{note}</p> : null}
    </>
  );
}
