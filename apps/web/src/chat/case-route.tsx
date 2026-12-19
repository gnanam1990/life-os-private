import { useEffect, useState } from 'react';
import type { CaseTab } from '../router.js';
import type { Transport } from '../transport.js';
import { CasePage } from '../views/case/case-page.js';
import { threadClient } from './data/thread-client.js';

// #/cases/{id}/{tab} keeps working (CHAT-UI 2.3): when the case has a conversation, it opens
// that thread with the board on the same tab; otherwise the case page shows as before.

export function CaseRoute({ transport, id, tab }: { transport: Transport; id: string; tab: CaseTab }) {
  const [state, setState] = useState<'looking' | 'page'>('looking');
  useEffect(() => {
    let live = true;
    setState('looking');
    void threadClient(transport)
      .links('case', id)
      .then((res) => {
        if (!live) return;
        const link = res.ok ? res.data.find((l) => l.objectId === id) : undefined;
        if (link !== undefined) {
          history.replaceState(null, '', `#/t/${link.threadId}/board/${tab}`);
          window.dispatchEvent(new HashChangeEvent('hashchange'));
          return;
        }
        setState('page');
      });
    return () => {
      live = false;
    };
  }, [transport, id, tab]);
  if (state === 'looking') return <p role="status">Loading the case</p>;
  return <CasePage key={id} transport={transport} id={id} tab={tab} />;
}
