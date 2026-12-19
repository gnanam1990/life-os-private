import { describe, expect, it } from 'vitest';
import { modelNamesFromEnv } from '../model-names.js';

describe('modelNamesFromEnv', () => {
  it('gives each agent its own local model when nothing is configured', () => {
    expect(modelNamesFromEnv({})).toEqual({
      screen: 'lifeos-screen',
      draft: 'lifeos-draft',
      reader: 'lifeos-read',
      localDraft: 'lifeos-draft',
      localReader: 'lifeos-read',
    });
  });

  it('uses the host\'s one hosted model for every hosted agent, keeping local agents on their own models', () => {
    expect(modelNamesFromEnv({}, 'gpt-x')).toEqual({
      screen: 'gpt-x',
      draft: 'gpt-x',
      reader: 'gpt-x',
      localDraft: 'lifeos-draft',
      localReader: 'lifeos-read',
    });
  });

  it('lets each agent be named on its own', () => {
    const names = modelNamesFromEnv(
      {
        OPENAI_DRAFT_MODEL: 'hosted-draft',
        OPENAI_READER_MODEL: 'hosted-read',
        LOCAL_MODEL: 'local-draft',
        LOCAL_READER_MODEL: 'local-read',
      },
      'hosted-screen',
    );
    expect(names).toEqual({
      screen: 'hosted-screen',
      draft: 'hosted-draft',
      reader: 'hosted-read',
      localDraft: 'local-draft',
      localReader: 'local-read',
    });
  });

  it('keeps the reader on its own local model when only LOCAL_MODEL is set', () => {
    expect(modelNamesFromEnv({ LOCAL_MODEL: 'local-one' }).localReader).toBe('lifeos-read');
  });

  it('ignores blank values', () => {
    const names = modelNamesFromEnv({ OPENAI_READER_MODEL: '', LOCAL_READER_MODEL: '  ' }, ' ');
    expect(names.reader).toBe('lifeos-read');
    expect(names.localReader).toBe('lifeos-read');
  });
});
