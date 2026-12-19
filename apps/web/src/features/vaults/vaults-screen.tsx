import { useState } from 'react';
import { DataCard, EmptyLine, WorkspaceScreenFrame, type ScreenStateProps } from '../workspace-setup/screen-state.js';

export interface VaultGrantView {
  id: string;
  field: string;
  purpose: string;
  expiresAt: string;
}

export interface VaultConnectorView {
  id: string;
  name: string;
  permissions: readonly string[];
  storedFields: readonly string[];
}

export interface VaultView {
  id: string;
  name: string;
  reviewPassedAt: string | null;
  storedFields: readonly string[];
  grants: readonly VaultGrantView[];
  connectors: readonly VaultConnectorView[];
  lastSuccessfulCheck: string | null;
}

export interface RevokeResult {
  invalidated: readonly string[];
  copiesLeft: readonly string[];
}

export interface VaultsScreenProps extends ScreenStateProps {
  vaults: readonly VaultView[];
  onGrant?: (vaultId: string) => void;
  onRevokeGrant: (vaultId: string, grantId: string) => Promise<RevokeResult> | RevokeResult;
  onExport?: (vaultId: string) => void;
  onBackUp?: (vaultId: string) => void;
  onNewWorkspace?: () => void;
}

function GrantsList({ vault, revokedGrantIds, onAskRevoke }: { vault: VaultView; revokedGrantIds: readonly string[]; onAskRevoke: (grantId: string) => void }) {
  if (vault.grants.length === 0) return <EmptyLine>Nothing is shared from this vault.</EmptyLine>;
  return (
    <ul>
      {vault.grants.map((grant) => (
        <li key={grant.id}>
          Share {grant.field} for {grant.purpose} until {grant.expiresAt}.{' '}
          {revokedGrantIds.includes(`${vault.id}:${grant.id}`) ? <strong>Revoked</strong> : <button type="button" onClick={() => onAskRevoke(grant.id)}>Revoke</button>}
        </li>
      ))}
    </ul>
  );
}

function ConnectorsList({ connectors }: { connectors: readonly VaultConnectorView[] }) {
  if (connectors.length === 0) return <EmptyLine>No connectors. Your own files are the working path.</EmptyLine>;
  return (
    <ul>
      {connectors.map((connector) => (
        <li key={connector.id}>
          {connector.name}: permissions {connector.permissions.join(', ')}; stored fields {connector.storedFields.join(', ')}
        </li>
      ))}
    </ul>
  );
}

function RevokePanel({
  confirmation,
  result,
  error,
  onConfirm,
  onCancel,
  onDismissError,
}: {
  confirmation: { vaultId: string; grantId: string } | null;
  result: RevokeResult | null;
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  onDismissError: () => void;
}) {
  if (error !== null) {
    return (
      <div role="alert">
        <p>{error}</p>
        <button type="button" onClick={onDismissError}>Dismiss</button>
      </div>
    );
  }
  if (result !== null) {
    return (
      <div role="status">
        <p>Revoked. {result.invalidated.length} plans and alerts were marked invalid.</p>
        <ul>{result.invalidated.map((item) => <li key={item}>{item}</li>)}</ul>
        <p>Copies that already left this device:</p>
        {result.copiesLeft.length === 0 ? <p>None</p> : <ul>{result.copiesLeft.map((copy) => <li key={copy}>{copy}</li>)}</ul>}
      </div>
    );
  }
  if (confirmation === null) return null;
  return (
    <div role="alertdialog" aria-label="Confirm revoke">
      <p>Revoke this grant? Plans and alerts that used it will be marked invalid.</p>
      <button type="button" onClick={onConfirm}>Confirm revoke</button>{' '}
      <button type="button" onClick={onCancel}>Cancel</button>
    </div>
  );
}

function VaultCard({ vault, revokedGrantIds, onGrant, onAskRevoke, onExport, onBackUp }: { vault: VaultView; revokedGrantIds: readonly string[]; onGrant?: (vaultId: string) => void; onAskRevoke: (grantId: string) => void; onExport?: (vaultId: string) => void; onBackUp?: (vaultId: string) => void }) {
  return (
    <DataCard title={vault.name}>
      <p>Last successful check: {vault.lastSuccessfulCheck ?? 'none yet'}</p>
      <p>Stored fields: {vault.storedFields.length === 0 ? 'none' : vault.storedFields.join(', ')}</p>
      <p>{vault.reviewPassedAt === null ? 'Vault review: not passed yet. Do not add real family, finance or health records.' : `Vault review: passed on ${vault.reviewPassedAt}`}</p>
      <h3>Grants</h3>
      <GrantsList vault={vault} revokedGrantIds={revokedGrantIds} onAskRevoke={onAskRevoke} />
      <h3>Connectors</h3>
      <ConnectorsList connectors={vault.connectors} />
      <button type="button" onClick={() => onGrant?.(vault.id)}>Grant</button>{' '}
      <button type="button" onClick={() => onExport?.(vault.id)}>Export</button>{' '}
      <button type="button" onClick={() => onBackUp?.(vault.id)}>Back up</button>
    </DataCard>
  );
}

function VaultLayout({
  vaults,
  selectedVaultId,
  revokedGrantIds,
  onSelectVault,
  onGrant,
  onAskRevoke,
  onExport,
  onBackUp,
}: {
  vaults: readonly VaultView[];
  selectedVaultId: string | null;
  revokedGrantIds: readonly string[];
  onSelectVault: (vaultId: string) => void;
  onGrant?: (vaultId: string) => void;
  onAskRevoke: (vaultId: string, grantId: string) => void;
  onExport?: (vaultId: string) => void;
  onBackUp?: (vaultId: string) => void;
}) {
  const selected = vaults.find((vault) => vault.id === selectedVaultId) ?? vaults[0];
  if (selected === undefined) return null;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'flex-start', width: '100%' }}>
      <nav aria-label="Vault list" style={{ flex: '1 1 12rem', maxWidth: '100%' }}>
        <ul style={{ listStyle: 'none', paddingLeft: 0, display: 'grid', gap: '0.5rem' }}>
          {vaults.map((vault) => (
            <li key={vault.id}>
              <button type="button" aria-current={vault.id === selected.id ? 'true' : undefined} style={vault.id === selected.id ? { fontWeight: 700 } : undefined} onClick={() => onSelectVault(vault.id)}>
                {vault.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div style={{ flex: '3 1 20rem', minWidth: 'min(100%, 20rem)' }}>
        <VaultCard
          vault={selected}
          revokedGrantIds={revokedGrantIds}
          {...(onGrant !== undefined ? { onGrant } : {})}
          onAskRevoke={(grantId) => onAskRevoke(selected.id, grantId)}
          {...(onExport !== undefined ? { onExport } : {})}
          {...(onBackUp !== undefined ? { onBackUp } : {})}
        />
      </div>
    </div>
  );
}

export function VaultsScreen({
  vaults,
  onGrant,
  onRevokeGrant,
  onExport,
  onBackUp,
  onNewWorkspace,
  status = 'success',
  emptyText = 'Nothing is stored in a vault on this device.',
  errorText = 'Could not load your vaults. Your data is still on this device.',
  onRetry,
}: VaultsScreenProps) {
  const [confirmation, setConfirmation] = useState<{ vaultId: string; grantId: string } | null>(null);
  const [result, setResult] = useState<RevokeResult | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [revokedGrantIds, setRevokedGrantIds] = useState<readonly string[]>([]);
  const [selectedVaultId, setSelectedVaultId] = useState<string | null>(null);

  const confirmRevoke = async (): Promise<void> => {
    if (confirmation === null) return;
    try {
      const next = await onRevokeGrant(confirmation.vaultId, confirmation.grantId);
      setResult(next);
      setRevokedGrantIds((current) => [...current, `${confirmation.vaultId}:${confirmation.grantId}`]);
      setConfirmation(null);
    } catch {
      setRevokeError('Could not revoke this grant. Nothing was changed.');
    }
  };

  return (
    <WorkspaceScreenFrame title="Vaults" status={status} emptyText={emptyText} errorText={errorText} {...(onRetry !== undefined ? { onRetry } : {})}>
      <button type="button" onClick={onNewWorkspace}>New workspace</button>
      <RevokePanel
        confirmation={confirmation}
        result={result}
        error={revokeError}
        onConfirm={() => void confirmRevoke()}
        onCancel={() => setConfirmation(null)}
        onDismissError={() => {
          setRevokeError(null);
          setConfirmation(null);
        }}
      />
      <VaultLayout
        vaults={vaults}
        selectedVaultId={selectedVaultId}
        revokedGrantIds={revokedGrantIds}
        onSelectVault={(vaultId) => {
          setSelectedVaultId(vaultId);
          setConfirmation(null);
          setResult(null);
          setRevokeError(null);
        }}
        {...(onGrant !== undefined ? { onGrant } : {})}
        onAskRevoke={(vaultId, grantId) => {
          setResult(null);
          setRevokeError(null);
          setConfirmation({ vaultId, grantId });
        }}
        {...(onExport !== undefined ? { onExport } : {})}
        {...(onBackUp !== undefined ? { onBackUp } : {})}
      />
    </WorkspaceScreenFrame>
  );
}
