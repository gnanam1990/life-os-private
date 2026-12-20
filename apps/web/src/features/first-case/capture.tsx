import { useState } from 'react';
import { PrivateInput } from '../../components/ui/masked.js';
import type { Money } from '@lifeos/contracts';

export interface CaptureReading {
  fields: {
    brand?: string;
    model?: string;
    purchaseDate?: string;
    amountPaid?: Money;
    repairQuote?: Money;
    quoteValidUntil?: string;
  };
  /** Characters the reader was unsure of, e.g. a blurred digit. */
  lowConfidence?: readonly { field: string; charIndex: number }[];
}

export function Capture({ reading, onOpenCase }: { reading: CaptureReading | null; onOpenCase?: (fields: Record<string, string>) => void }) {
  const [confirmed, setConfirmed] = useState(false);
  const needsConfirm = (reading?.lowConfidence?.length ?? 0) > 0;

  return (
    <section>
      <h1>Capture</h1>
      <p>Type everything by hand if you prefer. Fields: Brand, Model number, Purchase date, Amount paid, Repair quote, Quote valid until, What the quote includes, Budget envelope, trip components.</p>
      {needsConfirm && !confirmed && (
        <>
          <p>Check the highlighted characters.</p>
          <p>Confirm the model number to continue.</p>
        </>
      )}
      {confirmed && <p>Model number confirmed.</p>}
      <label>
        Brand <input name="brand" defaultValue={reading?.fields.brand ?? ''} />
      </label>
      <label>
        Model number{' '}
        <input
          name="model"
          aria-label="Model number"
          defaultValue={reading?.fields.model ?? ''}
          data-low-confidence={needsConfirm ? 'true' : undefined}
        />
      </label>
      <label>
        Purchase date <input name="purchaseDate" type="date" defaultValue={reading?.fields.purchaseDate ?? ''} />
      </label>
      <label>
        Amount paid <PrivateInput name="amountPaid" inputMode="numeric" />
      </label>
      <label>
        Repair quote <PrivateInput name="repairQuote" inputMode="numeric" />
      </label>
      <label>
        Quote valid until <input name="quoteValidUntil" type="date" defaultValue={reading?.fields.quoteValidUntil ?? ''} />
      </label>
      {needsConfirm && !confirmed && (
        <button type="button" onClick={() => setConfirmed(true)}>
          Confirm the model number
        </button>
      )}
      <button
        type="button"
        disabled={needsConfirm && !confirmed}
        onClick={() => {
          const form = document.querySelector('main');
          const fields: Record<string, string> = {};
          form?.querySelectorAll('input').forEach((el) => {
            if (el.name !== '') fields[el.name] = el.value;
          });
          onOpenCase?.(fields);
        }}
      >
        Open the case
      </button>
    </section>
  );
}
