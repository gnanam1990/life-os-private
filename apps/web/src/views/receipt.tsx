import { useEffect, useState } from 'react';
import type { Transport } from '../transport.js';
import { unwrapData } from './envelope.js';
import { usePrivateDisplay } from '../private-display.js';
import { relativeTime } from '../chat/format.js';

export interface ReceiptCall {
  id: string;
  destination: string;
  provider: string;
  endpoint: string;
  fieldsSent: string[];
  notSent: string[];
  at: string;
  latencyMs: number;
  billedCostUsd: number | null;
  status: string;
  /** Which subsystem placed the call ("screen", "draft", "read_message", "watch:..."). */
  purpose?: string;
  /** The model the call named (lifeos-screen, lifeos-draft), when the record has it. */
  model?: string;
}

interface ReceiptData {
  calls: ReceiptCall[];
  notSent: string[];
}

export function Receipt({ transport, caseId = null }: { transport: Transport; caseId?: string | null }) {
  const privateDisplay = usePrivateDisplay();
  const [data, setData] = useState<ReceiptData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    transport.get(caseId === null ? '/v1/receipts' : `/v1/receipts?case=${encodeURIComponent(caseId)}`).then((res) => {
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const data = unwrapData(res.value);
      if (!Array.isArray(data)) {
        setFailed(true);
        return;
      }
      const calls = data as ReceiptCall[];
      setData({ calls, notSent: [...new Set(calls.flatMap((c) => c.notSent))] });
    });
  }, [transport, caseId]);

  if (failed) return <p role="alert">Could not load the receipt.</p>;
  if (data === null) return <p role="status">Loading the receipt</p>;
  return (
    <div className="flex flex-col gap-2">
      {data.calls.length === 0 ? (
        <p className="lo-empty-note">Nothing has left this device for this case. Every outside call will be listed here with what it sent.</p>
      ) : (
        // A narrow board panel scrolls the table sideways; long endpoints and field lists wrap.
        <div className="max-w-full overflow-x-auto">
          <table aria-label="Outside calls">
            <thead>
              <tr>
                <th scope="col">Provider</th>
                <th scope="col">Endpoint</th>
                <th scope="col">Fields sent</th>
                <th scope="col">Time</th>
                <th scope="col">Latency</th>
                <th scope="col">Billed cost</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.calls.map((c) => (
                <tr key={c.id}>
                  <td>{c.provider}</td>
                  <td className="max-w-64 min-w-40 font-mono text-caption [overflow-wrap:anywhere]" title={c.endpoint}>{c.endpoint}{c.model !== undefined ? <span className="block font-sans text-ink-2">{c.model}</span> : null}</td>
                  <td className="min-w-40 [overflow-wrap:anywhere]">{c.fieldsSent.join(', ')}</td>
                  <td className="whitespace-nowrap">{relativeTime(c.at)}</td>
                  <td className="figures whitespace-nowrap">{c.latencyMs} ms</td>
                  <td className="figures whitespace-nowrap">{c.billedCostUsd === null ? 'Not billed' : privateDisplay ? '\u2022\u2022\u2022' : `${c.billedCostUsd.toFixed(4)} USD`}</td>
                  <td>{c.status.charAt(0).toUpperCase() + c.status.slice(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h2>Not sent</h2>
      {data.notSent.length === 0 ? (
        <p className="text-small text-ink-2">No call has been made, so nothing has been held back yet.</p>
      ) : (
        <ul aria-label="Not sent" className="lo-chips">
          {data.notSent.map((n) => (
            <li key={n}>{n.replace(/_/g, ' ')}</li>
          ))}
        </ul>
      )}
    </div>
  );
}