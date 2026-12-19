import { useEffect, useState } from 'react';
import type { Transport } from '../transport.js';

// Cases, Plans, Watchlist, Decisions, Vaults: plain lists fed by the service.
// Generated case screens replace the case detail in M10.

export function SimpleList({ transport, path, title }: { transport: Transport; path: string; title: string }) {
  const [items, setItems] = useState<{ id?: string; title?: string; name?: string }[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    transport.get(path).then((res) => {
      if (res.ok) setItems(Array.isArray(res.value) ? (res.value as { id?: string; title?: string }[]) : []);
      else setFailed(true);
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
            <li key={item.id ?? i}>{item.title ?? item.name ?? item.id ?? 'item'}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
