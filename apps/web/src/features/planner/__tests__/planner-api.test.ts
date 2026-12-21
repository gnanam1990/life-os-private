import { describe, expect, it, vi } from 'vitest';
import type { Transport } from '../../../transport.js';
import { saveCheckInMoves } from '../planner-api.js';

const MOVES = [
  { decisionId: 'dec_1', revision: 3, fromDate: '2027-01-20', toDate: '2027-01-21' },
  { decisionId: 'dec_2', revision: 1, fromDate: '2027-01-20', toDate: '2027-01-21' },
];

function transportWith(patch: Transport['patch']): Transport {
  return { patch } as unknown as Transport;
}

describe('saving planner moves', () => {
  it('patches each check-in date with its expected revision', async () => {
    const patch = vi.fn(async () => ({ ok: true as const, value: { success: true, data: {}, error: null, meta: {} } }));
    const result = await saveCheckInMoves(transportWith(patch), MOVES);
    expect(result).toEqual({ ok: true });
    expect(patch.mock.calls).toEqual([
      ['/v1/decisions/dec_1?expectedRevision=3', { checkInDate: '2027-01-21' }],
      ['/v1/decisions/dec_2?expectedRevision=1', { checkInDate: '2027-01-21' }],
    ]);
  });

  it('stops at the first refusal and says how many were moved', async () => {
    const patch = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, value: { success: true, data: {}, error: null, meta: {} } })
      .mockResolvedValueOnce({ ok: true, value: { success: false, data: null, error: { code: 'CONFLICT_STALE_REVISION', message: 'update rejected' }, meta: {} } });
    const result = await saveCheckInMoves(transportWith(patch as Transport['patch']), MOVES);
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.message).toContain('1 of 2 check-ins were moved.');
  });
});
