import { useState } from 'react';
import { Masked } from '../../../components/ui/masked.js';
import { type Money } from '@lifeos/core';
import { displayMoney } from '../../../components/ui/amount.js';
import { MonitorChip, isHttpsUrl, moneyText, parseMinorUnits, sumMoney, WorkspaceCard, WorkspaceScreen, type FileMonitor, type WorkspaceScreenState } from './workspace-ui.js';

export interface ShoppingRequiredSpec {
  modelNumber: string;
  condition: string;
  warrantyMonths: number;
  currency: string;
}

export interface ShoppingOffer {
  id: string;
  merchant: string;
  modelNumber: string;
  condition: string;
  warrantyMonths: number;
  price: Money;
  delivery: Money | null;
  fees: Money | null;
  observedAt: string;
  checkoutUrl: string;
}

export interface ShoppingData {
  itemName: string;
  requiredSpec: ShoppingRequiredSpec;
  target: Money | null;
  monitor: FileMonitor;
  offers: readonly ShoppingOffer[];
  quoteRequest: {
    recipient: string;
    item: string;
    specifications: readonly string[];
  } | null;
}

export interface ShoppingWorkspaceProps {
  state?: WorkspaceScreenState;
  data?: ShoppingData | undefined;
  errorMessage?: string | undefined;
  emptyMessage?: string | undefined;
  onWait?: (() => void) | undefined;
  onSetWatch?: ((targetMinor: number) => void) | undefined;
  onHandoffQuoteRequest?: ((draftId: string) => void) | undefined;
}

function deliveredTotal(offer: ShoppingOffer): Money | null {
  if (offer.delivery === null || offer.fees === null) return null;
  return sumMoney([offer.price, offer.delivery, offer.fees], offer.price.currency);
}

function mismatchReason(offer: ShoppingOffer, spec: ShoppingRequiredSpec): string | null {
  if (offer.modelNumber !== spec.modelNumber) return 'different model';
  if (offer.condition !== spec.condition) return 'different condition';
  if (offer.warrantyMonths !== spec.warrantyMonths) return 'different warranty';
  if (offer.price.currency !== spec.currency) return 'different currency';
  if (deliveredTotal(offer) === null) return 'delivered price unknown';
  return null;
}

function slug(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function bestOffer(offers: readonly ShoppingOffer[]): ShoppingOffer | undefined {
  return [...offers].sort((a, b) => {
    const first = deliveredTotal(a)?.amountMinor ?? Number.MAX_SAFE_INTEGER;
    const second = deliveredTotal(b)?.amountMinor ?? Number.MAX_SAFE_INTEGER;
    return first - second;
  })[0];
}

function CheckoutCell({ url }: { url: string }) {
  if (!isHttpsUrl(url)) return <span className="lo-ws-warning">Checkout link is not a secure HTTPS page.</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      Open the merchant&apos;s checkout
    </a>
  );
}

function OfferRow({ offer, spec }: { offer: ShoppingOffer; spec: ShoppingRequiredSpec }) {
  const reason = mismatchReason(offer, spec);
  const total = deliveredTotal(offer);
  return (
    <tr data-testid={`offer-${offer.id}`}>
      <td>{offer.merchant}</td>
      <td>{total === null ? 'unknown' : <Masked>{displayMoney(total)}</Masked>}</td>
      <td>{reason === null ? 'Ranked' : `Not ranked: ${reason}`}</td>
      <td>{offer.observedAt}</td>
      <td><CheckoutCell url={offer.checkoutUrl} /></td>
    </tr>
  );
}

function CompareOffersCard({ data }: { data: ShoppingData }) {
  const rankable = data.offers.filter((offer) => mismatchReason(offer, data.requiredSpec) === null);
  const best = bestOffer(rankable);
  return (
    <WorkspaceCard title={`Compare offers: ${data.itemName}`}>
      {best === undefined ? <p>No offer can be ranked yet.</p> : (
        <p data-testid="best-offer">
          Best ranked delivered total: <strong>{best.merchant}</strong> at <Masked>{moneyText(deliveredTotal(best))}</Masked>
        </p>
      )}
      <div className="lo-ws-table-wrap">
        <table className="lo-ws-table">
          <thead>
            <tr>
              <th scope="col">Merchant</th>
              <th scope="col">Delivered total</th>
              <th scope="col">Ranking</th>
              <th scope="col">Observed</th>
              <th scope="col">Checkout</th>
            </tr>
          </thead>
          <tbody>
            {data.offers.map((offer) => <OfferRow key={offer.id} offer={offer} spec={data.requiredSpec} />)}
          </tbody>
        </table>
      </div>
      <p className="lo-ws-muted">The app records no purchase.</p>
    </WorkspaceCard>
  );
}

function WatchCard({ target, onWait, onSetWatch }: {
  target: Money | null;
  onWait?: (() => void) | undefined;
  onSetWatch?: ((targetMinor: number) => void) | undefined;
}) {
  const [targetMinor, setTargetMinor] = useState(target?.amountMinor.toString() ?? '');
  const [watchError, setWatchError] = useState<string | null>(null);

  function submitWatch() {
    const parsed = parseMinorUnits(targetMinor);
    if (parsed === null) {
      setWatchError('Enter the target price in integer minor units.');
      return;
    }
    setWatchError(null);
    onSetWatch?.(parsed);
  }

  return (
    <WorkspaceCard title="Wait or watch">
      <div className="lo-ws-actions">
        <button type="button" onClick={() => onWait?.()}>Wait</button>
      </div>
      <label className="lo-ws-field">
        Target price in minor units
        <input inputMode="numeric" value={targetMinor} onChange={(event) => setTargetMinor(event.target.value)} />
      </label>
      {watchError !== null ? <p role="alert">{watchError}</p> : null}
      <button type="button" onClick={submitWatch}>Set a watch</button>
      {target !== null ? <p>Current target: <Masked>{displayMoney(target)}</Masked></p> : <p>No target price yet.</p>}
    </WorkspaceCard>
  );
}

function QuoteRequestCard({ data, onHandoffQuoteRequest }: {
  data: ShoppingData;
  onHandoffQuoteRequest?: ((draftId: string) => void) | undefined;
}) {
  const request = data.quoteRequest;
  return (
    <WorkspaceCard title="Quote request draft">
      {request === null ? <p>No quote request is ready. Add the supplier and required specifications first.</p> : (
        <>
          <div className="lo-ws-draft">
            <p>To: {request.recipient}</p>
            <p>Please quote {request.item} with:</p>
            <ul>{request.specifications.map((specification) => <li key={specification}>{specification}</li>)}</ul>
          </div>
          <button type="button" onClick={() => onHandoffQuoteRequest?.(`quote-${slug(request.item)}`)}>Hand off quote request</button>
          <p className="lo-ws-muted">The draft is handed off. It is never sent by the app.</p>
        </>
      )}
    </WorkspaceCard>
  );
}

export function ShoppingWorkspace({ state = 'ready', data, errorMessage, emptyMessage, onWait, onSetWatch, onHandoffQuoteRequest }: ShoppingWorkspaceProps) {
  return (
    <WorkspaceScreen title="Shopping and procurement" state={state} errorMessage={errorMessage} emptyMessage={emptyMessage}>
      {data === undefined ? null : (
        <>
          <MonitorChip monitor={data.monitor} />
          <div className="lo-ws-grid">
            <CompareOffersCard data={data} />
            <WatchCard target={data.target} onWait={onWait} onSetWatch={onSetWatch} />
            <QuoteRequestCard data={data} onHandoffQuoteRequest={onHandoffQuoteRequest} />
          </div>
        </>
      )}
    </WorkspaceScreen>
  );
}
