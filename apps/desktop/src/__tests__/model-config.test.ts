import { describe, expect, it } from 'vitest';
import { desktopModelConfig, OLLAMA_BASE_URL } from '../model-config.js';

// QA pass of 0.1.0: the installed app sent every agent to gpt-4o-mini at api.openai.com unless
// environment variables said otherwise, so a fresh install with Ollama running never used the
// local models the landing page promises. The desktop host now uses Ollama when it answers at
// 127.0.0.1:11434 and routes each agent to its own trained model, as the service host does.

describe('desktop model config', () => {
  it('uses Ollama with one model per agent when it answers and nothing is configured', () => {
    const c = desktopModelConfig({}, true);
    expect(c.baseUrl).toBe(OLLAMA_BASE_URL);
    expect(c.models).toEqual({ screen: 'lifeos-screen', draft: 'lifeos-draft', reader: 'lifeos-read', localDraft: 'lifeos-draft', localReader: 'lifeos-read' });
    expect(c.localBaseUrl).toBe(OLLAMA_BASE_URL);
    expect(c.keyRequired).toBe(false);
    // Gemma on Ollama answers in time only with reasoning off.
    expect(c.reasoningEffort).toBe('none');
  });

  it('falls back to the hosted endpoint and one hosted model when Ollama does not answer', () => {
    const c = desktopModelConfig({}, false);
    expect(c.baseUrl).toBe('https://api.openai.com');
    expect(c.models.screen).toBe('gpt-4o-mini');
    expect(c.models.reader).toBe('gpt-4o-mini');
    expect(c.localBaseUrl).toBeNull();
    expect(c.keyRequired).toBe(true);
    expect(c.reasoningEffort).toBeUndefined();
  });

  it('a local LIFEOS_MODEL_BASE_URL without LIFEOS_MODEL asks for the lifeos models, not gpt-4o-mini', () => {
    const c = desktopModelConfig({ LIFEOS_MODEL_BASE_URL: 'http://127.0.0.1:11434' }, false);
    expect(c.models.screen).toBe('lifeos-screen');
    expect(c.models.draft).toBe('lifeos-draft');
    expect(c.models.reader).toBe('lifeos-read');
    expect(c.keyRequired).toBe(false);
  });

  it('LIFEOS_MODEL on a local endpoint names the screen model only; reader and drafter keep their own', () => {
    const c = desktopModelConfig({ LIFEOS_MODEL_BASE_URL: 'http://localhost:11434/v1', LIFEOS_MODEL: 'gemma4:12b' }, true);
    expect(c.models.screen).toBe('gemma4:12b');
    expect(c.models.draft).toBe('lifeos-draft');
    expect(c.models.reader).toBe('lifeos-read');
  });

  it('a hosted endpoint keeps one hosted model for every agent and needs a key', () => {
    const c = desktopModelConfig({ LIFEOS_MODEL_BASE_URL: 'https://api.openai.com', LIFEOS_MODEL: 'gpt-4.1-mini' }, true);
    expect(c.models.screen).toBe('gpt-4.1-mini');
    expect(c.models.draft).toBe('gpt-4.1-mini');
    expect(c.keyRequired).toBe(true);
    // Ollama answering still gives the local route its own models.
    expect(c.localBaseUrl).toBe(OLLAMA_BASE_URL);
  });

  it('explicit settings win: local endpoint, per-agent models and reasoning effort', () => {
    const c = desktopModelConfig(
      { LOCAL_MODEL_BASE_URL: 'http://127.0.0.1:8080', LOCAL_MODEL: 'my-draft', LOCAL_READER_MODEL: 'gemma4:e4b', OPENAI_REASONING_EFFORT: 'low' },
      true,
    );
    expect(c.localBaseUrl).toBe('http://127.0.0.1:8080');
    expect(c.models.localDraft).toBe('my-draft');
    expect(c.models.localReader).toBe('gemma4:e4b');
    expect(c.reasoningEffort).toBe('low');
  });
});
