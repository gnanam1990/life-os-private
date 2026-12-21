import { apiPatch, describeFailure, withRevision } from '../../api.js';
import type { Transport } from '../../transport.js';
import type { CheckInMove, SaveMovesResult } from './planner-screen.js';

/**
 * Saves planner moves through the existing check-in date route, PATCH /v1/decisions/{id}.
 * Moves are written one at a time; the first refusal stops the run and is reported.
 */
export async function saveCheckInMoves(transport: Transport, moves: readonly CheckInMove[]): Promise<SaveMovesResult> {
  let saved = 0;
  for (const move of moves) {
    const res = await apiPatch(transport, withRevision(`/v1/decisions/${move.decisionId}`, move.revision), { checkInDate: move.toDate });
    if (!res.ok) {
      const reason = describeFailure({ code: res.code, message: res.message });
      const partial = saved > 0 ? ` ${saved} of ${moves.length} check-ins were moved.` : '';
      return { ok: false, message: `The move was not saved. ${reason}${partial}` };
    }
    saved += 1;
  }
  return { ok: true };
}
