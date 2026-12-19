import type { Ports } from '@lifeos/contracts';
import { createScreenGenerator } from '@lifeos/model';
import { DraftingClient } from '@lifeos/model/drafts';
import { MessageReaderClient } from '@lifeos/model/read-message';

const DEFAULT_MODEL_BASE_URL = 'https://api.openai.com';
const DEFAULT_MODEL_NAME = 'gpt-4o-mini';
const REASONING_EFFORTS = ['none', 'low', 'medium', 'high'] as const;

// Build-time settings the shell may define on globalThis (no keys: keys live in the secure store).
type ConfigName = 'MODEL_BASE_URL' | 'MODEL' | 'LOCAL_MODEL_BASE_URL' | 'LOCAL_MODEL' | 'REASONING_EFFORT';

function mobileConfig(name: ConfigName): string | null {
  const value = (globalThis as Record<string, unknown>)[`__LIFEOS_${name}__`];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

export interface MobileModelConfig {
  modelBaseUrl: string;
  model: string;
  localModelBaseUrl: string | null;
  localModel: string | null;
  reasoningEffort: (typeof REASONING_EFFORTS)[number] | null;
}

export function mobileModelConfig(read: (name: ConfigName) => string | null = mobileConfig): MobileModelConfig {
  const effort = read('REASONING_EFFORT');
  return {
    modelBaseUrl: read('MODEL_BASE_URL') ?? DEFAULT_MODEL_BASE_URL,
    model: read('MODEL') ?? DEFAULT_MODEL_NAME,
    localModelBaseUrl: read('LOCAL_MODEL_BASE_URL'),
    localModel: read('LOCAL_MODEL'),
    reasoningEffort: REASONING_EFFORTS.find((e) => e === effort) ?? null,
  };
}

/**
 * The model ports of the phone host, the same clients the desktop host composes: boards, the
 * "Read a message" call and drafts. Keys come from the phone's secure store through
 * `secretStore`; each client refuses a route the workspace does not allow, and answers not set
 * up when its key or endpoint is missing, so unclear text falls back to choices.
 */
export function mobileModelPorts(
  base: Pick<Ports, 'httpClient' | 'secretStore'>,
  config: MobileModelConfig,
): Required<Pick<Ports, 'screenGenerator' | 'messageReader' | 'draftWriter'>> {
  const effort = config.reasoningEffort !== null ? { reasoningEffort: config.reasoningEffort } : {};
  const hosted = { baseUrl: config.modelBaseUrl, model: config.model, ...effort };
  const local =
    config.localModelBaseUrl !== null ? { local: { baseUrl: config.localModelBaseUrl, model: config.localModel ?? config.model, ...effort } } : {};
  return {
    screenGenerator: createScreenGenerator({ httpClient: base.httpClient, secretStore: base.secretStore, ...hosted }),
    messageReader: new MessageReaderClient({ httpClient: base.httpClient, secretStore: base.secretStore, hosted, ...local }),
    draftWriter: new DraftingClient({ httpClient: base.httpClient, secretStore: base.secretStore, hosted, ...local }),
  };
}
