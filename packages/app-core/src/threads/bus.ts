import type { ThreadStreamFrame } from '@lifeos/contracts';

// In-memory fan-out of stored thread events to open streams (SSE, IPC, in-process). Events are
// written to the store first; the bus only wakes listeners. A listener that misses a frame
// catches up from its cursor.

type Listener = (frame: ThreadStreamFrame) => void;

export class ThreadBus {
  private readonly listeners = new Map<string, Set<Listener>>();

  private static key(vaultId: string, threadId: string): string {
    return `${vaultId} ${threadId}`;
  }

  subscribe(vaultId: string, threadId: string, listener: Listener): () => void {
    const key = ThreadBus.key(vaultId, threadId);
    const set = this.listeners.get(key) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(key, set);
    return () => {
      set.delete(listener);
      if (set.size === 0) this.listeners.delete(key);
    };
  }

  publish(vaultId: string, threadId: string, frame: ThreadStreamFrame): void {
    for (const listener of [...(this.listeners.get(ThreadBus.key(vaultId, threadId)) ?? [])]) {
      try {
        listener(frame);
      } catch {
        // One broken stream must not stop the others; it resumes from its cursor.
      }
    }
  }

  listenerCount(vaultId: string, threadId: string): number {
    return this.listeners.get(ThreadBus.key(vaultId, threadId))?.size ?? 0;
  }
}
