// Which model each agent calls, read from the host's environment.
//
// Local models are the Ollama models tools/local-model/setup-models.ps1 creates, one per agent
// (lifeos-screen, lifeos-draft, lifeos-read): a small base model with that agent's adapter
// merged in. The host passes its one hosted model name (OPENAI_MODEL on the service host,
// LIFEOS_MODEL on the desktop host); without one, hosted agents use the local models too, which
// is the service host's default of a local Ollama endpoint. OPENAI_DRAFT_MODEL,
// OPENAI_READER_MODEL, LOCAL_MODEL (drafts) and LOCAL_READER_MODEL override one agent each.

export interface ModelNames {
  /** Compose a screen (OpenUI program). */
  screen: string;
  /** Draft a message, hosted route. */
  draft: string;
  /** Read a message, hosted route. */
  reader: string;
  /** Draft a message, local route (LOCAL_MODEL_BASE_URL). */
  localDraft: string;
  /** Read a message, local route (LOCAL_MODEL_BASE_URL). */
  localReader: string;
}

export const DEFAULT_MODEL_NAMES = {
  screen: 'lifeos-screen',
  draft: 'lifeos-draft',
  reader: 'lifeos-read',
} as const;

type Env = Readonly<Record<string, string | undefined>>;

const clean = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
};

export function modelNamesFromEnv(env: Env, hostedModel?: string): ModelNames {
  const hosted = clean(hostedModel);
  return {
    screen: hosted ?? DEFAULT_MODEL_NAMES.screen,
    draft: clean(env['OPENAI_DRAFT_MODEL']) ?? hosted ?? DEFAULT_MODEL_NAMES.draft,
    reader: clean(env['OPENAI_READER_MODEL']) ?? hosted ?? DEFAULT_MODEL_NAMES.reader,
    localDraft: clean(env['LOCAL_MODEL']) ?? DEFAULT_MODEL_NAMES.draft,
    localReader: clean(env['LOCAL_READER_MODEL']) ?? DEFAULT_MODEL_NAMES.reader,
  };
}

/** True for a model endpoint on this device (localhost, 127.x, ::1), which takes no key. */
export function isOnDevice(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname;
    return host === 'localhost' || host === '[::1]' || host === '::1' || /^127\./.test(host);
  } catch {
    return false;
  }
}
