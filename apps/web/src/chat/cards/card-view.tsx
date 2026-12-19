import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { CardFailed, CardSkeleton } from '../../components/ui/card-templates.js';
import { Lazy, lazyNamed } from '../../lazy-route.js';
import type { CardPart } from '../types.js';

// A card in the thread or the board. The registry (card-body.tsx) and the card components load
// with the first card; until then the card shows its own skeleton, the same shape it will have,
// so nothing moves when it fills in.

// Once the registry has loaded, cards render it directly, with no Suspense step at all. A thread
// waits for it (useCardBodyReady) before its first paint, so opening a conversation moves nothing.
type BodyComponent = ComponentType<{ part: CardPart }>;
let loadedBody: BodyComponent | null = null;
let loading: Promise<typeof import('./card-body.js')> | null = null;
function loadBody(): Promise<typeof import('./card-body.js')> {
  loading ??= import('./card-body.js').then((m) => {
    loadedBody = m.CardBody;
    return m;
  });
  return loading;
}
const CardBody = lazyNamed(loadBody, 'CardBody');

/** True once the card registry is in memory; starts loading it on first call. */
export function useCardBodyReady(): boolean {
  const [ready, setReady] = useState(loadedBody !== null);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void loadBody().then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [ready]);
  return ready;
}

/** A card (or board section) that throws while rendering shows "Could not load this card."
 * with Try again, and the rest of the page stays. */
export class CardBoundary extends Component<{ children: ReactNode }, { failed: boolean; attempt: number }> {
  override state = { failed: false, attempt: 0 };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  override render(): ReactNode {
    if (this.state.failed) return <CardFailed onRetry={() => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }))} />;
    return <div key={this.state.attempt}>{this.props.children}</div>;
  }
}

export function CardView({ part }: { part: CardPart }) {
  return (
    <CardBoundary>
      {loadedBody !== null ? (
        <LoadedBody Body={loadedBody} part={part} />
      ) : (
        <Lazy fallback={<CardSkeleton template={part.template} />}>
          <CardBody part={part} />
        </Lazy>
      )}
    </CardBoundary>
  );
}

function LoadedBody({ Body, part }: { Body: BodyComponent; part: CardPart }) {
  return <Body part={part} />;
}

/** Width in the thread: items sit two-up when the column is wide enough, all else is full width. */
export function isHalfWidth(part: CardPart): boolean {
  return part.template === 'item';
}
