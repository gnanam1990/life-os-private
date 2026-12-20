import { describe, expect, it } from 'vitest';
import type { HttpRequest, Ports, SecretName } from '@lifeos/contracts';
import { mobileModelConfig, mobileModelPorts } from '../model-ports.js';

// The phone host composes the same model clients as the desktop host, with keys read from the
// phone's secure store (here a map behind the SecretStore port) and the workspace route obeyed.

function secretStore(values: Partial<Record<SecretName, string>>): Ports['secretStore'] {
  return {
    has: async (n) => values[n] !== undefined,
    get: async (n) => values[n] ?? null,
    set: async () => {},
    delete: async () => {},
  };
}

function recordingHttp(reply: unknown) {
  const sent: HttpRequest[] = [];
  const httpClient: Ports['httpClient'] = {
    async request(req) {
      sent.push(req);
      return { ok: true as const, value: { status: 200, headers: {}, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }) } };
    },
  };
  return { httpClient, sent };
}

const READ = { maskedText: 'can you sort out that thing from last week', slots: [], intents: ['help', 'open_case'] };

describe('phone model ports', () => {
  it('reads defaults when the shell defines no model settings', () => {
    expect(mobileModelConfig(() => null)).toEqual({
      modelBaseUrl: 'https://api.openai.com', model: 'gpt-4o-mini', localModelBaseUrl: null, localModel: null, localReaderModel: null, reasoningEffort: null,
    });
  });

  it('reads unclear text through the hosted endpoint with the key from the secure store', async () => {
    const { httpClient, sent } = recordingHttp({ intent: 'open_case', slotRefs: {} });
    const ports = mobileModelPorts({ httpClient, secretStore: secretStore({ OPENAI_API_KEY: 'test-key' }) }, mobileModelConfig(() => null));
    const out = await ports.messageReader.read({ ...READ, route: 'text_with_preview' });
    expect(out.status).toBe('ok');
    expect(sent[0]?.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(sent[0]?.headers['authorization']).toBe('Bearer test-key');
  });

  it('answers not set up without a key, and sends nothing on a states-only route', async () => {
    const { httpClient, sent } = recordingHttp({ intent: 'help', slotRefs: {} });
    const ports = mobileModelPorts({ httpClient, secretStore: secretStore({}) }, mobileModelConfig(() => null));
    expect((await ports.messageReader.read({ ...READ, route: 'text_with_preview' })).status).toBe('not_set_up');
    expect((await ports.messageReader.read({ ...READ, route: 'states_only' })).status).toBe('route_denied');
    expect((await ports.messageReader.read({ ...READ, route: 'local' })).status).toBe('not_set_up');
    expect(sent).toHaveLength(0);
  });

  it('uses the configured local endpoint on the local route', async () => {
    const { httpClient, sent } = recordingHttp({ intent: 'help', slotRefs: {} });
    const config = mobileModelConfig((name) =>
      ({ LOCAL_MODEL_BASE_URL: 'http://127.0.0.1:11434', LOCAL_READER_MODEL: 'gemma4:e4b', REASONING_EFFORT: 'none' })[name as string] ?? null,
    );
    const ports = mobileModelPorts({ httpClient, secretStore: secretStore({}) }, config);
    expect((await ports.messageReader.read({ ...READ, route: 'local' })).status).toBe('ok');
    expect(sent[0]?.url).toBe('http://127.0.0.1:11434/v1/chat/completions');
    expect(JSON.parse(sent[0]?.body ?? '{}')).toMatchObject({ model: 'gemma4:e4b', reasoning_effort: 'none' });
  });

  // QA 0.1.0: a local endpoint with no model named asked it for the hosted model (gpt-4o-mini).
  it('gives each agent its own trained model on a local endpoint with no model named', async () => {
    const { httpClient, sent } = recordingHttp({ intent: 'help', slotRefs: {} });
    const config = mobileModelConfig((name) => ({ LOCAL_MODEL_BASE_URL: 'http://127.0.0.1:11434' })[name as string] ?? null);
    const ports = mobileModelPorts({ httpClient, secretStore: secretStore({}) }, config);
    expect((await ports.messageReader.read({ ...READ, route: 'local' })).status).toBe('ok');
    expect(JSON.parse(sent[0]?.body ?? '{}')).toMatchObject({ model: 'lifeos-read' });
    expect(ports.draftWriter.endpoints?.().local?.model).toBe('lifeos-draft');
  });
});
