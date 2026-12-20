import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTriggerAction } from '@openuidev/react-lang';
import { DataClientContext } from '../../library.js';
import type { CardMeta, TemplateDataClient } from '../data.js';
import { kitButton, ui } from '../../ui.js';

export type LoadResult<T> =
  | { state: 'loading' }
  | { state: 'error'; retry: () => void }
  | { state: 'loaded'; value: T | null; retry: () => void };

export function useTemplateClient(): TemplateDataClient {
  const client = useContext(DataClientContext);
  if (client === null) throw new Error('DataClient missing from context');
  return client as TemplateDataClient;
}

export function useOpenEvidence(): (sourceId: string) => void {
  const triggerAction = useTriggerAction();
  return (sourceId) => {
    void triggerAction('Open evidence', undefined, {
      steps: [{ type: 'custom_action', name: 'open_evidence', params: { sourceId } }],
    });
  };
}

export function useCardData<T>(load: (client: TemplateDataClient) => Promise<T | null>): LoadResult<T> {
  const client = useTemplateClient();
  const loadRef = useRef(load);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<
    { state: 'loading' } | { state: 'error' } | { state: 'loaded'; value: T | null }
  >({
    state: 'loading',
  });
  useEffect(() => {
    loadRef.current = load;
  }, [load]);
  useEffect(() => {
    let cancelled = false;
    setResult({ state: 'loading' });
    Promise.resolve()
      .then(() => loadRef.current(client))
      .then((value) => {
        if (!cancelled) setResult({ state: 'loaded', value });
      })
      .catch(() => {
        if (!cancelled) setResult({ state: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [client, attempt]);
  const retry = () => setAttempt((n) => n + 1);
  if (result.state === 'loading') return { state: 'loading' };
  if (result.state === 'error') return { state: 'error', retry };
  return { state: 'loaded', value: result.value, retry };
}

const hiddenTextStyle = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
} as const;

export function LoadingBlock({ label = 'Loading' }: { label?: string }) {
  return (
    <div aria-busy="true" aria-label={label}>
      <span style={hiddenTextStyle}>Loading</span>
      <div aria-hidden="true" className={ui.skeleton} />
    </div>
  );
}

export function LoadFailed({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className={ui.alert}>
      <span>Could not load this card.</span>
      <button type="button" {...kitButton} className={ui.button} onClick={retry}>
        Try again
      </button>
    </div>
  );
}

export function CardState<T extends CardMeta>({
  result,
  empty,
  label,
  children,
}: {
  result: LoadResult<T>;
  empty: string;
  label: string;
  children: (value: T) => ReactNode;
}) {
  if (result.state === 'loading') return <LoadingBlock label={`Loading ${label}`} />;
  if (result.state === 'error') return <LoadFailed retry={result.retry} />;
  if (result.value === null) return <p className={ui.meta}>{empty}</p>;
  const value = result.value;
  return (
    <article aria-label={label} data-size="compact" className={ui.record}>
      {value.stale === true ? (
        <p className={ui.tag}>
          Stale{value.lastGoodAt !== undefined ? ` · last good value ${value.lastGoodAt}` : ''}
        </p>
      ) : null}
      {value.masked === true ? <p className={ui.meta}>Hidden</p> : children(value)}
    </article>
  );
}

export { moneyText } from '../../data-client.js';
export { MoneyFigure } from '../../library.js';
