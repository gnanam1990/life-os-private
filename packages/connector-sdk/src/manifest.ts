// The connector manifest is the shared contract (02-TDD.md 6.4): organisation,
// scopes, outgoing fields, stored fields, cost per call, how to revoke.
// No provider connector ships in M35.
import { ConnectorManifestSchema, type ConnectorManifest } from '@lifeos/contracts';

export { ConnectorManifestSchema };
export type { ConnectorManifest };

// A manifest that does not match the shared schema fails validation.
export function validateManifest(input: unknown): { ok: true; manifest: ConnectorManifest } | { ok: false; error: string } {
  const parsed = ConnectorManifestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.message };
  return { ok: true, manifest: parsed.data };
}

export function fieldDeclared(manifest: ConnectorManifest, field: string): boolean {
  return manifest.outgoingFields.includes(field);
}
