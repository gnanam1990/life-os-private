import { modelNamesFromEnv } from '@lifeos/model';

type Env = Readonly<Record<string, string | undefined>>;

export interface LiveModels {
  screen: string;
  reader: string;
  draft: string;
}

/**
 * The model each live test calls: the one the service host gives that agent on the local route
 * (`modelNamesFromEnv`: LOCAL_READER_MODEL for reading, LOCAL_MODEL for drafts, default
 * lifeos-read and lifeos-draft), and SCREEN_MODEL or lifeos-screen for boards.
 */
export function liveModels(env: Env): LiveModels {
  const names = modelNamesFromEnv(env);
  const screen = env['SCREEN_MODEL']?.trim();
  return {
    screen: screen === undefined || screen === '' ? names.screen : screen,
    reader: names.localReader,
    draft: names.localDraft,
  };
}
