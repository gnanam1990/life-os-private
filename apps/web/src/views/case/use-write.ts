import { useState } from 'react';
import { describeFailure, type ApiResult } from '../../api.js';

/** One write at a time per form, with the refusal reason kept for the screen. */
export function useWrite(onDone: () => void): {
  busy: boolean;
  error: string | null;
  setError: (message: string | null) => void;
  run: (write: () => Promise<ApiResult<unknown>>) => Promise<boolean>;
} {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (write: () => Promise<ApiResult<unknown>>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    const res = await write();
    setBusy(false);
    if (!res.ok) {
      setError(describeFailure(res));
      return false;
    }
    onDone();
    return true;
  };
  return { busy, error, setError, run };
}

export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}
