// Local MCP tool server: narrow named tools, allow-listed by version.

export interface ToolDefinition {
  name: string;
  version: string;
  description: string;
  inputFields: readonly string[];
}

// The only tools that exist. Nothing else is callable.
export const TOOLS: readonly ToolDefinition[] = [
  {
    name: 'search_offers',
    version: '1.0.0',
    description: 'Search offers through the lookup broker for a case subject.',
    inputFields: ['caseId', 'query', 'maxCostUsd'],
  },
  {
    name: 'read_case_summary',
    version: '1.0.0',
    description: 'Read the case description (no amounts beyond labels).',
    inputFields: ['caseId'],
  },
];

// Tool discovery returns only allow-listed tools for the negotiated version.
export function discoverTools(serverVersion: string): readonly ToolDefinition[] {
  return TOOLS.filter((tool) => tool.version === serverVersion || serverVersion === '*');
}

export function toolAllowed(name: string, version: string): boolean {
  return TOOLS.some((tool) => tool.name === name && tool.version === version);
}

export type CallResult = { ok: true; data: unknown } | { ok: false; error: 'UNKNOWN_TOOL' | 'VERSION_NOT_ALLOWED' };

// Dispatch never executes anything itself here; the host wires handlers.
export function routeCall(
  name: string,
  version: string,
  handlers: Readonly<Record<string, (input: Record<string, unknown>) => Promise<unknown>>>,
  input: Record<string, unknown>,
): Promise<CallResult> {
  const tool = TOOLS.find((t) => t.name === name);
  if (tool === undefined) return Promise.resolve({ ok: false, error: 'UNKNOWN_TOOL' });
  if (tool.version !== version) return Promise.resolve({ ok: false, error: 'VERSION_NOT_ALLOWED' });
  const handler = handlers[name];
  if (handler === undefined) return Promise.resolve({ ok: false, error: 'UNKNOWN_TOOL' });
  return handler(input).then((data) => ({ ok: true as const, data }));
}
