import { describe, expect, it } from 'vitest';
import { MacOsKeychainStore, type SecurityRunner } from '../node/index.js';

interface Call {
  args: string[];
  input: string | undefined;
}

function recorder(output = ''): { calls: Call[]; run: SecurityRunner } {
  const calls: Call[] = [];
  return { calls, run: (args, input) => (calls.push({ args, input }), output) };
}

// A key longer than the 128 bytes `security` accepts at its password prompt.
const LONG_KEY = `sk-proj-${'Ab9_-'.repeat(40)}`;

describe('MacOsKeychainStore.set', () => {
  it('never puts the secret on the command line, where any local process could read it', () => {
    const { calls, run } = recorder();
    new MacOsKeychainStore(run).set('connection', 'OPENAI_API_KEY', LONG_KEY);
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.args).toEqual(['-i']);
    expect(call?.args.join(' ')).not.toContain(LONG_KEY);
    expect(call?.input).not.toContain(LONG_KEY);
  });

  it('sends the whole secret as hex to the interactive command, so long keys are not cut short', () => {
    const { calls, run } = recorder();
    new MacOsKeychainStore(run).set('connection', 'OPENAI_API_KEY', LONG_KEY);
    const hex = Buffer.from(LONG_KEY, 'utf8').toString('hex');
    expect(calls[0]?.input).toBe(`add-generic-password -U -s ai.lifeos.app.connection -a OPENAI_API_KEY -X ${hex}\n`);
  });

  it('refuses a service or account name that could change the command', () => {
    const { calls, run } = recorder();
    const store = new MacOsKeychainStore(run);
    expect(() => store.set('connection', 'KEY -A', 'v')).toThrow();
    expect(() => store.set('vault\nadd-generic-password', 'a', 'v')).toThrow();
    expect(calls).toHaveLength(0);
  });

  it('refuses an empty secret instead of storing nothing', () => {
    const { run } = recorder();
    expect(() => new MacOsKeychainStore(run).set('connection', 'OPENAI_API_KEY', '')).toThrow();
  });

  it('lets a failed write surface as an error', () => {
    const store = new MacOsKeychainStore(() => {
      throw new Error('add-generic-password: returned 2');
    });
    expect(() => store.set('vault', 'vault_0HZMGBHRGW5K5B1WPG2QQTY0EQ', 'ab')).toThrow();
  });
});

describe('MacOsKeychainStore.get and delete', () => {
  it('reads the stored value without its trailing newline', () => {
    const { calls, run } = recorder('secret-value\n');
    expect(new MacOsKeychainStore(run).get('connection', 'MONID_API_KEY')).toBe('secret-value');
    expect(calls[0]?.args).toEqual(['find-generic-password', '-s', 'ai.lifeos.app.connection', '-a', 'MONID_API_KEY', '-w']);
  });

  it('reports a missing item as null and deletes idempotently', () => {
    const missing = new MacOsKeychainStore(() => {
      throw new Error('The specified item could not be found in the keychain.');
    });
    expect(missing.get('connection', 'MONID_API_KEY')).toBeNull();
    expect(() => missing.delete('connection', 'MONID_API_KEY')).not.toThrow();
  });
});
