import { DOCUMENT_FIELD_LABELS, documentFieldFor, type DocumentField } from '@lifeos/core';
import { CardFailed, CardSkeleton, StatusCard, SummaryCard, type MetaRow } from '../../components/ui/card-templates.js';
import { ValueLabel } from '../../components/ui/value-label.js';
import { useReplyText } from '../reply-text.js';
import type { CardPart } from '../types.js';
import { useRouteRecord } from './use-record.js';

// The answer to a question about a document (CHAT-UI 2, voice question card): it loads the stored
// reading by id (GET /v1/documents/{id}) and shows the field the owner's question asks about, as
// observed, with the place on the page it was read from. It needs no case.

interface Region {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface StoredDocument {
  id: string;
  createdAt: string;
  fields: Partial<Record<DocumentField, { text: string; region: Region }>>;
}

const FIELD_ORDER: readonly DocumentField[] = ['brand', 'modelNumber', 'purchaseDate', 'amountPaid'];

function asStoredDocument(data: unknown): StoredDocument | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as { id?: unknown; createdAt?: unknown; reading?: { fields?: unknown } };
  if (typeof d.id !== 'string' || typeof d.createdAt !== 'string' || typeof d.reading?.fields !== 'object' || d.reading.fields === null) return null;
  return { id: d.id, createdAt: d.createdAt, fields: d.reading.fields as StoredDocument['fields'] };
}

function placeOf(region: Region): string {
  return `page ${region.page}`;
}

export function DocumentAnswerCard({ part }: { part: CardPart }) {
  const question = useReplyText();
  const state = useRouteRecord<StoredDocument>(`/v1/documents/${part.ref.id}`, asStoredDocument);
  if (state.state === 'loading') return <CardSkeleton template="summary" />;
  if (state.state === 'error') return <CardFailed onRetry={state.reload} detail={state.message} />;
  if (state.state === 'gone') return <StatusCard kind="info" sentence="This document is no longer in the vault." />;
  const doc = state.record;
  const asked = question !== null ? documentFieldFor(question) : null;
  const answered = asked !== null ? doc.fields[asked.field] : undefined;
  const readOn = `Invoice read on ${doc.createdAt.slice(0, 10)}`;
  const others: MetaRow[] = FIELD_ORDER.filter((f) => f !== asked?.field && doc.fields[f] !== undefined).map((f) => ({
    label: DOCUMENT_FIELD_LABELS[f],
    value: (
      <span className="inline-flex items-center gap-2">
        {doc.fields[f]?.text} <ValueLabel label="observed" />
      </span>
    ),
  }));
  if (asked === null || answered === undefined) {
    return <SummaryCard eyebrow={readOn} title="The fields read from this document" meta={others} caption="Ask about the model number, the brand, the purchase date or the amount paid." />;
  }
  return (
    <SummaryCard
      eyebrow={readOn}
      title={asked.label}
      figure={
        <span className="inline-flex items-center gap-2">
          <span className="text-figure text-ink">{answered.text}</span> <ValueLabel label="observed" />
        </span>
      }
      meta={[{ label: 'Read from', value: placeOf(answered.region) }, ...others]}
    />
  );
}
