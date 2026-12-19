import { describeFailure } from '../api.js';
import type { Loaded } from '../use-load.js';

/** A Library list that could not load: what failed, why, and Try again. */
export function LoadFailure({ what, loaded }: { what: string; loaded: Loaded<unknown> & { reload: () => void } }) {
  if (loaded.state !== 'error') return null;
  return (
    <div role="alert">
      <p>
        Could not load {what}. {describeFailure(loaded)}
      </p>
      <button type="button" onClick={loaded.reload}>Try again</button>
    </div>
  );
}
