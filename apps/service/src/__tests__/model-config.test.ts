import { describe, expect, it } from 'vitest';
import { serviceModelConfig } from '../model-config.js';

// Video round: on a fresh vault with no saved OPENAI_API_KEY and the local route, the service
// host's board fell back at once to "Standard view · This is not set up yet", because the screen
// generator was built without keyRequired:false even though its endpoint is Ollama on this device.
// The desktop host was fixed in #65; the service host now applies the same rule: an on-device
// endpoint needs no key, a hosted one still does.

describe('service model config', () => {
  it('defaults to Ollama on this device, which needs no key, for boards, drafts and the reader', () => {
    const c = serviceModelConfig({});
    expect(c.baseUrl).toBe('http://127.0.0.1:11434');
    expect(c.keyRequired).toBe(false);
    // The local route of drafts and the reader uses the same on-device endpoint.
    expect(c.localBaseUrl).toBe('http://127.0.0.1:11434');
    expect(c.models.screen).toBe('lifeos-screen');
    expect(c.models.draft).toBe('lifeos-draft');
    expect(c.models.reader).toBe('lifeos-read');
  });

  it('treats localhost and ::1 as on this device', () => {
    expect(serviceModelConfig({ OPENAI_BASE_URL: 'http://localhost:8080' }).keyRequired).toBe(false);
    expect(serviceModelConfig({ OPENAI_BASE_URL: 'http://[::1]:11434' }).keyRequired).toBe(false);
  });

  it('a hosted endpoint still needs the key and has no local route unless one is configured', () => {
    const c = serviceModelConfig({ OPENAI_BASE_URL: 'https://api.openai.com', OPENAI_MODEL: 'gpt-4o-mini' });
    expect(c.keyRequired).toBe(true);
    expect(c.localBaseUrl).toBeUndefined();
    expect(c.models.screen).toBe('gpt-4o-mini');
  });

  it('keeps an explicit LOCAL_MODEL_BASE_URL and a valid reasoning effort', () => {
    const c = serviceModelConfig({ OPENAI_BASE_URL: 'https://api.openai.com', LOCAL_MODEL_BASE_URL: 'http://127.0.0.1:9000', OPENAI_REASONING_EFFORT: 'none' });
    expect(c.localBaseUrl).toBe('http://127.0.0.1:9000');
    expect(c.reasoningEffort).toBe('none');
    expect(serviceModelConfig({ OPENAI_REASONING_EFFORT: 'turbo' }).reasoningEffort).toBeUndefined();
  });
});
