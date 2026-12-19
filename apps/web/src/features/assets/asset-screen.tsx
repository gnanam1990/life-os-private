export interface AssetIdentity {
  id: string;
  kind: string;
  brand: string;
  modelNumber: string;
  purchaseDate: string;
  confirmed: boolean;
}

export interface AssetServiceEvent {
  id: string;
  date: string;
  label: string;
}

export interface AssetDimension {
  axis: string;
  value: number | null;
  unit: string;
}

export interface AssetPartOption {
  id: string;
  label: string;
  state: string;
}

export interface AssetCoverage {
  terms: string;
  region: string;
}

export interface AssetViewData {
  asset: AssetIdentity;
  serviceHistory: readonly AssetServiceEvent[];
  dimensions: readonly AssetDimension[];
  partOptions: readonly AssetPartOption[];
  coverage: AssetCoverage | null;
}

export type AssetStatus = 'empty' | 'loading' | 'error' | 'success';

interface AssetScreenProps {
  status: AssetStatus;
  asset?: AssetViewData;
  onIdentifyAsset?: (assetId: string) => void;
  onInspectCoverage?: (assetId: string) => void;
  onStartRepairCase?: (assetId: string) => void;
}

interface AssetActionProps {
  onIdentifyAsset: ((assetId: string) => void) | undefined;
  onInspectCoverage: ((assetId: string) => void) | undefined;
  onStartRepairCase: ((assetId: string) => void) | undefined;
}

function coverageAvailable(coverage: AssetCoverage | null): coverage is AssetCoverage {
  return coverage !== null && coverage.terms.trim() !== '' && coverage.region.trim() !== '';
}

function AssetRecords({ asset, actions }: { asset: AssetViewData; actions: AssetActionProps }) {
  const identity = asset.asset;
  return (
    <div>
      <section aria-label="Asset">
        <h2>Asset</h2>
        <p>Kind: {identity.kind}</p>
        <p>Purchased: {identity.purchaseDate}</p>
        <p>{identity.confirmed ? 'Model number confirmed' : 'Model number not confirmed'}</p>
      </section>
      <section aria-label="Service history">
        <h2>Service history</h2>
        <ul>
          {asset.serviceHistory.map((event) => (
            <li key={event.id}>{event.date}: <span>{event.label}</span></li>
          ))}
        </ul>
      </section>
      <section aria-label="Dimensions">
        <h2>Dimensions</h2>
        <ul>
          {asset.dimensions.map((dimension) => (
            <li key={dimension.axis}>
              {`${dimension.axis}: ${dimension.value === null ? 'unknown' : `${dimension.value} ${dimension.unit}`}`}
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="Part options">
        <h2>Part options</h2>
        <ul>
          {asset.partOptions.map((part) => (
            <li key={part.id}><span>{part.label}</span> — {part.state}</li>
          ))}
        </ul>
      </section>
      <section aria-label="Coverage">
        <h2>Coverage</h2>
        {!coverageAvailable(asset.coverage) ? (
          <p>No written coverage terms on file. Coverage is not shown.</p>
        ) : (
          <div>
            <p>{asset.coverage.terms}</p>
            <p>Region: {asset.coverage.region}</p>
          </div>
        )}
      </section>
      <button type="button" onClick={() => actions.onIdentifyAsset?.(identity.id)}>Identify this asset</button>
      <button type="button" onClick={() => actions.onInspectCoverage?.(identity.id)}>Inspect coverage</button>
      <button type="button" onClick={() => actions.onStartRepairCase?.(identity.id)}>Start a repair or replace case</button>
    </div>
  );
}

function StandardAssetView({ asset, actions }: { asset: AssetViewData | undefined; actions: AssetActionProps }) {
  return (
    <section>
      <h1>Standard view</h1>
      <p>The generated asset view could not be used. This fixed view shows the asset.</p>
      {asset !== undefined ? <h2>{asset.asset.brand} {asset.asset.modelNumber}</h2> : null}
      {asset !== undefined ? <AssetRecords asset={asset} actions={actions} /> : null}
    </section>
  );
}

function AssetSuccess({ asset, actions }: { asset: AssetViewData; actions: AssetActionProps }) {
  return (
    <section>
      <h1>{asset.asset.brand} {asset.asset.modelNumber}</h1>
      <AssetRecords asset={asset} actions={actions} />
    </section>
  );
}

export function AssetScreen(props: AssetScreenProps) {
  const actions = {
    onIdentifyAsset: props.onIdentifyAsset,
    onInspectCoverage: props.onInspectCoverage,
    onStartRepairCase: props.onStartRepairCase,
  };
  if (props.status === 'empty') {
    return (
      <section>
        <h1>Asset</h1>
        <p>No assets yet. Add an invoice to register one.</p>
      </section>
    );
  }
  if (props.status === 'loading') {
    return (
      <section>
        <h1>Asset</h1>
        <p>Preparing this view…</p>
      </section>
    );
  }
  if (props.status === 'error') return <StandardAssetView asset={props.asset} actions={actions} />;
  if (props.asset === undefined) return <StandardAssetView asset={undefined} actions={actions} />;
  return <AssetSuccess asset={props.asset} actions={actions} />;
}
