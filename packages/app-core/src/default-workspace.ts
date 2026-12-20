import { WorkspaceSchema, type Workspace } from '@lifeos/contracts';
import type { Repository } from '@lifeos/store';

// A case opened without a workspace lands in the standard workspace for its
// template. The workspace is created once per vault, on first use, so every
// case belongs to a real stored workspace with a name the owner can read.

type WorkspaceTemplate = Workspace['template'];

const BY_CASE_TEMPLATE: Record<string, { template: WorkspaceTemplate; name: string }> = {
  repair_or_replace: { template: 'home', name: 'Home assets and repair' },
  buy_or_wait: { template: 'shopping', name: 'Shopping' },
  renew_or_cancel: { template: 'subscriptions', name: 'Subscriptions' },
  recover_money: { template: 'finance', name: 'Finance and recovery' },
  book_or_hold: { template: 'travel', name: 'Travel' },
  resolve_conflict: { template: 'personal', name: 'Personal' },
  review_judgement: { template: 'personal', name: 'Personal' },
};

export async function defaultWorkspaceFor(
  caseTemplate: string,
  deps: { workspaces: Repository<Workspace>; vaultId: string; nowIso: () => string; newId: (prefix: string) => string },
): Promise<Workspace | null> {
  const target = BY_CASE_TEMPLATE[caseTemplate] ?? { template: 'personal' as const, name: 'Personal' };
  const existing = (await deps.workspaces.findAll(deps.vaultId)).find((w) => w.template === target.template);
  if (existing !== undefined) return existing;
  const stamp = deps.nowIso();
  const parsed = WorkspaceSchema.safeParse({
    id: deps.newId('ws'),
    template: target.template,
    name: target.name,
    // Local first: text goes only to a model on this device, never to a hosted one.
    modelRoute: 'local',
    retentionDays: null,
    vaultId: deps.vaultId,
    revision: 1,
    createdAt: stamp,
    updatedAt: stamp,
  });
  if (!parsed.success) return null;
  // The request id is derived from the template, so two cases opened at once
  // replay one workspace instead of creating two.
  const written = await deps.workspaces.create(parsed.data, { requestId: `default-workspace:${deps.vaultId}:${target.template}` });
  return written.ok ? written.value : null;
}
