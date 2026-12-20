// Which model endpoint and model each agent of the desktop app uses.
//
// Local first: when nothing is configured and Ollama answers at 127.0.0.1:11434, every agent runs
// there on its own trained model (lifeos-screen, lifeos-draft, lifeos-read; see
// tools/local-model/setup-models.ps1), with no key and reasoning off. When Ollama does not answer,
// the hosted endpoint and one hosted model are used, which need the key saved in Connections.
// Environment variables still override each part (LIFEOS_MODEL_BASE_URL, LIFEOS_MODEL,
// OPENAI_DRAFT_MODEL, OPENAI_READER_MODEL, LOCAL_MODEL_BASE_URL, LOCAL_MODEL, LOCAL_READER_MODEL,
// OPENAI_REASONING_EFFORT).

import { DEFAULT_MODEL_NAMES, modelNamesFromEnv, type ModelNames } from '@lifeos/model';

export const OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
export const HOSTED_BASE_URL = 'https://api.openai.com';
export const HOSTED_MODEL = 'gpt-4o-mini';
const PROBE_TIMEOUT_MS = 800;

const REASONING_EFFORTS = ['none', 'low', 'medium', 'high'] as const;
type ReasoningEffort = (typeof REASONING_EFFORTS)[number];
type Env = Readonly<Record<string, string | undefined>>;

export interface DesktopModelConfig {
  /** The endpoint boards, and the hosted route of drafts and the reader, call. */
  baseUrl: string;
  models: ModelNames;
  /** The endpoint of the `local` workspace route, or null when there is none. */
  localBaseUrl: string | null;
  /** False when `baseUrl` is a model server on this device, which takes no key. */
  keyRequired: boolean;
  reasoningEffort: ReasoningEffort | undefined;
}

const clean = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
};

/** True for an endpoint on this device (localhost, 127.x, ::1). */
export function isOnDevice(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname;
    return host === 'localhost' || host === '[::1]' || host === '::1' || /^127\./.test(host);
  } catch {
    return false;
  }
}

export function desktopModelConfig(env: Env, ollamaAnswers: boolean): DesktopModelConfig {
  const baseUrl = clean(env['LIFEOS_MODEL_BASE_URL']) ?? (ollamaAnswers ? OLLAMA_BASE_URL : HOSTED_BASE_URL);
  const onDevice = isOnDevice(baseUrl);
  const named = clean(env['LIFEOS_MODEL']);
  // A hosted endpoint serves one model to every agent. On this device each agent keeps its own
  // trained model; LIFEOS_MODEL then names the screen model only.
  const base = modelNamesFromEnv(env, onDevice ? undefined : (named ?? HOSTED_MODEL));
  const models: ModelNames = onDevice ? { ...base, screen: named ?? DEFAULT_MODEL_NAMES.screen } : base;
  const localBaseUrl = clean(env['LOCAL_MODEL_BASE_URL']) ?? (ollamaAnswers ? OLLAMA_BASE_URL : onDevice ? baseUrl : null);
  const effort = REASONING_EFFORTS.find((e) => e === clean(env['OPENAI_REASONING_EFFORT']));
  return { baseUrl, models, localBaseUrl, keyRequired: !onDevice, reasoningEffort: effort ?? (onDevice ? 'none' : undefined) };
}

/** Whether Ollama answers on this device: one GET of its model list, short timeout, no data sent. */
export async function ollamaAnswers(fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchImpl(`${OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    return res.ok;
  } catch {
    return false;
  }
}
