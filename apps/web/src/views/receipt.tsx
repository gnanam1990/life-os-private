import { useEffect, useState } from 'react';
import type { Transport } from '../transport.js';
import { unwrapData } from './envelope.js';
import { usePrivateDisplay } from '../private-display.js';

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
  if (data === null) return <p>Loading</p>;
  return (
    <div>
      <table aria-label="Outside calls">
        <thead>
          <tr>
            <th>Provider</th>
            <th>Endpoint</th>
            <th>Fields sent</th>
            <th>Time</th>
            <th>Latency</th>
            <th>Billed cost</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {data.calls.map((c) => (
            <tr key={c.id}>
              <td>{c.provider}</td>
              <td>{c.endpoint}</td>
              <td>{c.fieldsSent.join(', ')}</td>
              <td>{c.at}</td>
              <td>{c.latencyMs} ms</td>
              <td>{privateDisplay || c.billedCostUsd === null ? '\u2022\u2022\u2022' : c.billedCostUsd}</td>
              <td>{c.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Not sent</h2>
      <ul>
        {data.notSent.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </div>
  );
}
