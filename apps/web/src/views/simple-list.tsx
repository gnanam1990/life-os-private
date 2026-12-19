import { useEffect, useState } from 'react';
import type { Transport } from '../transport.js';
import { unwrapData } from './envelope.js';

// Cases, Plans, Watchlist, Decisions, Vaults: plain lists fed by the service.
// Generated case screens replace the case detail in M10.

export function SimpleList({ transport, path, title }: { transport: Transport; path: string; title: string }) {
  const [items, setItems] = useState<{ id?: string; title?: string; name?: string; objective?: string }[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    transport.get(path).then((res) => {
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const data = unwrapData(res.value);
      const list = Array.isArray(data)
        ? data
        : typeof data === 'object' && data !== null && Array.isArray((data as { cases?: unknown[] }).cases)
          ? (data as { cases: unknown[] }).cases
          : null;
      if (list === null) setFailed(true);
      else setItems(list);
    });
  }, [transport, path]);

  if (failed) return <p role="alert">Could not load {title}.</p>;
  if (items === null) return <p>Loading</p>;
  return (
    <div>
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p>Nothing here yet.</p>
      ) : (
        <ul>
          {items.map((item, i) => (
            <li key={item.id ?? i}>{item.title ?? item.objective ?? item.name ?? item.id ?? 'item'}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
