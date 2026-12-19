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

function StandardAssetView() {
  return (
    <main>
      <h1>Standard view</h1>
      <p>The generated asset view could not be used. This fixed view shows the asset.</p>
    </main>
  );
}

interface AssetSuccessProps {
  asset: AssetViewData;
  onIdentifyAsset: ((assetId: string) => void) | undefined;
  onInspectCoverage: ((assetId: string) => void) | undefined;
  onStartRepairCase: ((assetId: string) => void) | undefined;
}

function AssetSuccess({ asset, onIdentifyAsset, onInspectCoverage, onStartRepairCase }: AssetSuccessProps) {
  const identity = asset.asset;
  return (
    <main>
      <h1>{identity.brand} {identity.modelNumber}</h1>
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
        {asset.coverage === null ? (
          <p>No written coverage terms on file. Coverage is not shown.</p>
        ) : (
          <div>
            <p>{asset.coverage.terms}</p>
            <p>Region: {asset.coverage.region}</p>
          </div>
        )}
      </section>
      <button type="button" onClick={() => onIdentifyAsset?.(identity.id)}>Identify this asset</button>
      <button type="button" onClick={() => onInspectCoverage?.(identity.id)}>Inspect coverage</button>
      <button type="button" onClick={() => onStartRepairCase?.(identity.id)}>Start a repair or replace case</button>
    </main>
  );
}

export function AssetScreen(props: AssetScreenProps) {
  if (props.status === 'empty') {
    return (
      <main>
        <h1>Asset</h1>
        <p>No assets yet. Add an invoice to register one.</p>
      </main>
    );
  }
  if (props.status === 'loading') {
    return (
      <main>
        <h1>Asset</h1>
        <p>Preparing this view…</p>
      </main>
    );
  }
  if (props.status === 'error' || props.asset === undefined) return <StandardAssetView />;
  return <AssetSuccess asset={props.asset} onIdentifyAsset={props.onIdentifyAsset} onInspectCoverage={props.onInspectCoverage} onStartRepairCase={props.onStartRepairCase} />;
}
