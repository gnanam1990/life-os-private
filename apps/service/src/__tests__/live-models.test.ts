import { describe, expect, it } from 'vitest';
import { liveModels } from './live-models.js';

// The live tests must call the model the app calls for that agent, read from the same
// environment variables, so a live run proves the agent model and not some other one.
describe('liveModels', () => {
  it('defaults to the per-agent models the app uses', () => {
    expect(liveModels({})).toEqual({ screen: 'lifeos-screen', reader: 'lifeos-read', draft: 'lifeos-draft' });
  });

  it('reads the reader model from LOCAL_READER_MODEL, not the drafts variable LOCAL_MODEL', () => {
    expect(liveModels({ LOCAL_MODEL: 'lifeos-draft' }).reader).toBe('lifeos-read');
    expect(liveModels({ LOCAL_READER_MODEL: 'gemma4:e4b' }).reader).toBe('gemma4:e4b');
  });

  it('reads the drafts model from LOCAL_MODEL and the screen model from SCREEN_MODEL', () => {
    expect(liveModels({ LOCAL_MODEL: 'gemma4:12b', SCREEN_MODEL: 'gemma4:e4b' })).toMatchObject({ draft: 'gemma4:12b', screen: 'gemma4:e4b' });
  });

  it('treats a blank value as unset', () => {
    expect(liveModels({ SCREEN_MODEL: ' ', LOCAL_READER_MODEL: '' })).toMatchObject({ screen: 'lifeos-screen', reader: 'lifeos-read' });
  });
});
