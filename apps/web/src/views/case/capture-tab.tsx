import { useState, type ChangeEvent } from 'react';
import { Capture, type CaptureReading } from '../../features/first-case/capture.js';
import { apiPost, describeFailure } from '../../api.js';
import { money, toMinor, type CaseDocument, type CaseTabProps } from './case-data.js';
import { EnvelopeForm, QuoteForm, TripForm } from './case-inputs.js';
import { INVOICE_READER_NOT_SET_UP } from '../../chat/copy.js';
import { ImportMessage } from '../../chat/composer/reader-help.js';

const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const LOW_CONFIDENCE = 0.6;

interface PhoneCamera {
  capture(): Promise<{ mime: string; contentBase64: string }>;
}

/** The phone shell exposes its camera here (apps/mobile boot); browsers do not. */
function phoneCamera(): PhoneCamera | null {
  const camera = (globalThis as { lifeosCamera?: PhoneCamera }).lifeosCamera;
  return camera !== undefined && typeof camera.capture === 'function' ? camera : null;
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export function readingFrom(doc: CaseDocument | undefined, currency: string): CaptureReading | null {
  if (doc === undefined) return null;
  const f = doc.reading.fields;
  const paid = f.amountPaid !== undefined ? toMinor(f.amountPaid.text.replace(/[^\d.,]/g, '')) : null;
  const lowConfidence = Object.entries(f).flatMap(([field, value]) =>
    (value?.perChar ?? []).flatMap((c, charIndex) => (c < LOW_CONFIDENCE ? [{ field: field === 'modelNumber' ? 'model' : field, charIndex }] : [])),
  );
  return {
    fields: {
      ...(f.brand !== undefined ? { brand: f.brand.text } : {}),
      ...(f.modelNumber !== undefined ? { model: f.modelNumber.text } : {}),
      ...(f.purchaseDate !== undefined ? { purchaseDate: f.purchaseDate.text } : {}),
      ...(paid !== null ? { amountPaid: money(paid, currency) } : {}),
    },
    lowConfidence,
  };
}

function ImportControls({ transport, data, reload }: CaseTabProps) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const camera = phoneCamera();
  const send = async (mime: string, contentBase64: string): Promise<void> => {
    setBusy(true);
    setStatus('Reading the invoice on this device…');
    const res = await apiPost(transport, '/v1/imports', { mime, contentBase64, caseId: data.case.id });
    setBusy(false);
    if (!res.ok) {
      setStatus(res.code === 'NOT_SET_UP' ? INVOICE_READER_NOT_SET_UP : describeFailure(res));
      return;
    }
    setStatus('Invoice read. Check the fields below.');
    reload();
  };
  const onFile = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file === undefined) return;
    if (!FILE_TYPES.includes(file.type)) return setStatus('Choose a PDF, JPEG, PNG or WebP file.');
    void fileToBase64(file).then((b64) => send(file.type, b64));
  };
  const onCamera = (): void => {
    if (camera === null) return;
    camera.capture().then(
      (shot) => send(shot.mime, shot.contentBase64),
      (error: unknown) => setStatus(error instanceof Error ? `The camera did not return a photo: ${error.message}` : 'The camera did not return a photo.'),
    );
  };
  return (
    <section aria-label="Invoice">
      <h2>Invoice</h2>
      <label>
        Invoice photo or PDF <input type="file" accept={FILE_TYPES.join(',')} disabled={busy} onChange={onFile} />
      </label>
      {camera !== null ? (
        <button type="button" disabled={busy} onClick={onCamera}>
          Take a photo of the invoice
        </button>
      ) : null}
      {status !== null ? <p role="status"><ImportMessage text={status} /></p> : null}
    </section>
  );
}

export function CaptureTab(props: CaseTabProps) {
  const latest = [...props.data.documents].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return (
    <div className="lo-case-tab">
      <ImportControls {...props} />
      {latest !== undefined ? <Capture reading={readingFrom(latest, props.data.case.currency)} /> : null}
      <EnvelopeForm {...props} />
      {props.data.case.template === 'repair_or_replace' ? <QuoteForm {...props} /> : null}
      <TripForm {...props} />
    </div>
  );
}
