// De-duplication by content digest and by provider reference.

export async function contentDigest(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface SeenStore {
  hasDigest(digest: string): boolean;
  hasReference(reference: string): boolean;
  addDigest(digest: string): void;
  addReference(reference: string): void;
}

export function memorySeenStore(): SeenStore {
  const digests = new Set<string>();
  const references = new Set<string>();
  return {
    hasDigest: (d) => digests.has(d),
    hasReference: (r) => references.has(r),
    addDigest: (d) => digests.add(d),
    addReference: (r) => references.add(r),
  };
}

export type DedupeVerdict = 'new' | 'duplicate_content' | 'duplicate_reference';

export function verdict(store: SeenStore, digest: string, reference: string | null): DedupeVerdict {
  if (store.hasDigest(digest)) return 'duplicate_content';
  if (reference !== null && store.hasReference(reference)) return 'duplicate_reference';
  return 'new';
}

export function record(store: SeenStore, digest: string, reference: string | null): void {
  store.addDigest(digest);
  if (reference !== null) store.addReference(reference);
}
