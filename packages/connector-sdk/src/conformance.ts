// Conformance kit: every connector must pass before it ships. A connector
// that sends an undeclared field is rejected.
import type { ConnectorManifest } from './manifest.js';
import { fieldDeclared } from './manifest.js';

export interface Connector {
  manifest: ConnectorManifest;
  // Builds the exact outgoing payload. `send` must transmit exactly what
  // `prepare` returns, so the kit can inspect a send without performing one.
  prepare(payload: Record<string, unknown>): Record<string, unknown>;
  send(payload: Record<string, unknown>): Promise<{ ok: boolean }>;
}

export interface ConformanceResult {
  ok: boolean;
  violations: readonly string[];
}

// Inspect what the connector would send: every outgoing field of the prepared
// payload must be declared, and stored fields need a write or send scope.
export async function checkConnector(connector: Connector, testPayload: Record<string, unknown>): Promise<ConformanceResult> {
  const violations: string[] = [];
  const prepared = connector.prepare(testPayload);
  for (const field of Object.keys(prepared)) {
    if (!fieldDeclared(connector.manifest, field)) {
      violations.push(`undeclared outgoing field: ${field}`);
    }
  }
  // Storage scope depends on the manifest's declared stored fields, not on
  // the outgoing payload: a read-only lookup may carry a field it never writes.
  for (const stored of connector.manifest.storedFields) {
    if (!connector.manifest.scopes.includes('write') && !connector.manifest.scopes.includes('send')) {
      violations.push(`stores field without write/send scope: ${stored}`);
    }
  }
  return { ok: violations.length === 0, violations };
}
