// Which model endpoint and model each agent of the service host uses, read from its environment.
//
// The default endpoint is Ollama on this device. A model server on this device takes no key, so
// boards, drafts and the reader run there without a saved OPENAI_API_KEY (as the desktop host does
// since #65). A hosted OPENAI_BASE_URL still needs the key saved in Connections. The `local`
// workspace route of drafts and the reader uses LOCAL_MODEL_BASE_URL, or the on-device endpoint
// when there is one.

import { isOnDevice, modelNamesFromEnv, type ModelNames } from '@lifeos/model';

export const DEFAULT_SERVICE_MODEL_BASE_URL = 'http://127.0.0.1:11434';

const REASONING_EFFORTS = ['none', 'low', 'medium', 'high'] as const;
type ReasoningEffort = (typeof REASONING_EFFORTS)[number];
type Env = Readonly<Record<string, string | undefined>>;

export interface ServiceModelConfig {
  baseUrl: string;
  models: ModelNames;
  /** The endpoint of the `local` workspace route, or undefined when there is none. */
  localBaseUrl: string | undefined;
  /** False when `baseUrl` is a model server on this device, which takes no key. */
  keyRequired: boolean;
  reasoningEffort: ReasoningEffort | undefined;
}

const clean = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
};

export function serviceModelConfig(env: Env): ServiceModelConfig {
  const baseUrl = clean(env['OPENAI_BASE_URL']) ?? DEFAULT_SERVICE_MODEL_BASE_URL;
  const onDevice = isOnDevice(baseUrl);
  return {
    baseUrl,
    // One model per agent (see @lifeos/model model-names): OPENAI_MODEL, when set, is used by all.
    models: modelNamesFromEnv(env, env['OPENAI_MODEL']),
    localBaseUrl: clean(env['LOCAL_MODEL_BASE_URL']) ?? (onDevice ? baseUrl : undefined),
    keyRequired: !onDevice,
    // Set to 'none' for a local thinking model (Gemma 4 on Ollama); see docs/LOCAL-MODELS.md.
    reasoningEffort: REASONING_EFFORTS.find((effort) => effort === clean(env['OPENAI_REASONING_EFFORT'])),
  };
}
