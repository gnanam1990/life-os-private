import type { ReactNode } from 'react';
import { Masked } from '../../components/ui/masked.js';
import type { CasePayload } from '../../views/case/case-data.js';
import { LINES, lookup } from '../copy.js';
import { useOptionalThreadContext } from '../thread-context.js';
import type { LinePart } from '../types.js';

// A reply line. Code lines come from the copy table and fill their slots from records by id;
// a model line is shown as written (the contract and the core already refused digits, currency
// signs, "@" and URLs). Both look the same. Model text is replaced by its code line wherever it
// may not be shown (`allowModelText` false: evaluation mode, or the route no longer allows text).

function payloadOf(ctx: ReturnType<typeof useOptionalThreadContext>): CasePayload | null {
  return ctx?.casePayload?.state === 'ready' ? ctx.casePayload.data : null;
}

function fillSlot(slot: string, refs: Readonly<Record<string, string>>, payload: CasePayload | null, workspaceName: (id: string) => string | null): ReactNode {
  const id = refs[slot];
  switch (slot) {
    case 'case':
      // The line supplies its own full stop; an objective typed as a question keeps only its own.
      return payload !== null ? <Masked>{payload.case.objective.replace(/[.!?]+\s*$/, '')}</Masked> : 'the case';
    case 'workspace':
      return (id !== undefined ? workspaceName(id) : null) ?? 'this workspace';
    case 'offer': {
      const offer = payload?.offers.find((o) => o.id === id);
      return offer !== undefined ? <Masked>{offer.seller}</Masked> : 'the offer';
    }
    case 'offer_count':
      return <span className="figures">{payload?.offers.length ?? 0}</span>;
    case 'incomplete_count':
      return <span className="figures">{payload?.offers.filter((o) => [o.price, o.delivery, o.installation].some((m) => m.value === null)).length ?? 0}</span>;
    default:
      return '';
  }
}

/** Splits "Case opened: {case}." into text and filled slots. */
export function renderCopy(template: string, fill: (slot: string) => ReactNode): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\{([a-z_]+)\}/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(template)) !== null) {
    if (match.index > last) out.push(template.slice(last, match.index));
    out.push(<span key={`${match.index}`}>{fill(match[1] as string)}</span>);
    last = match.index + match[0].length;
  }
  if (last < template.length) out.push(template.slice(last));
  return out;
}

export function CodeLine({ part, allowModelText = true }: { part: LinePart; allowModelText?: boolean }) {
  const ctx = useOptionalThreadContext();
  const payload = payloadOf(ctx);
  const workspaceName = (id: string) => ctx?.workspaces.find((w) => w.id === id)?.name ?? null;
  if (part.origin === 'model' && allowModelText) return <p className="max-w-prose text-body text-ink">{part.text}</p>;
  const key = part.origin === 'model' ? part.fallbackKey : part.key;
  const refs = part.origin === 'code' ? part.refs : {};
  return <p className="max-w-prose text-body text-ink">{renderCopy(lookup(LINES, key), (slot) => fillSlot(slot, refs, payload, workspaceName))}</p>;
}
