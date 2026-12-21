import { describe, expect, it } from 'vitest';
import {
  applyMove,
  findMoveByUsi,
  getAllLegalMoves,
  getGameStatus,
  isInCheck,
  moveToUsi,
  parseSfen,
  type GameState,
} from '../core';
import { TSUME_PROBLEMS, getTsumeByDifficulty } from './tsume';

/**
 * Checks whether the attacker ('b') can force checkmate within `maxPlies` plies
 * (odd number: 1, 3, 5) against ALL legal defenses by the defender ('w').
 */
function findForcedMateMove(state: GameState, maxPlies: number): string | null {
  if (maxPlies <= 0) return null;
  const legal = getAllLegalMoves(state);
  for (const move of legal) {
    const next = applyMove(state, move);
    if (!isInCheck(next.board, 'w')) continue;
    const status = getGameStatus(next);
    if (status.kind === 'checkmate') return moveToUsi(move);
    if (maxPlies >= 3 && canForceMate(next, maxPlies - 1)) {
      return moveToUsi(move);
    }
  }
  return null;
}

function findEscapingDefense(state: GameState, maxPlies: number): string | null {
  const legal = getAllLegalMoves(state);
  for (const move of legal) {
    const next = applyMove(state, move);
    if (!canForceMate(next, maxPlies - 1)) {
      return moveToUsi(move);
    }
  }
  return null;
}

function canForceMate(state: GameState, maxPlies: number): boolean {
  if (maxPlies <= 0) return false;

  if (state.turn === 'b') {
    return findForcedMateMove(state, maxPlies) !== null;
  } else {
    const legal = getAllLegalMoves(state);
    if (legal.length === 0) return true;
    return findEscapingDefense(state, maxPlies) === null;
  }
}

describe('Tsume Shogi problem bank verification', () => {
  it('contains 10 problems per difficulty (30 total) with unique IDs', () => {
    expect(TSUME_PROBLEMS).toHaveLength(30);
    expect(getTsumeByDifficulty('beginner')).toHaveLength(10);
    expect(getTsumeByDifficulty('intermediate')).toHaveLength(10);
    expect(getTsumeByDifficulty('advanced')).toHaveLength(10);

    const ids = new Set(TSUME_PROBLEMS.map((p) => p.id));
    expect(ids.size).toBe(TSUME_PROBLEMS.length);
  });

  for (const problem of TSUME_PROBLEMS) {
    it(`[${problem.id}] "${problem.title}" (${problem.movesToMate}手詰め) is valid and forces mate`, () => {
      // 1. SFEN parses cleanly and starts on Sente ('b') turn
      let state = parseSfen(problem.sfen);
      expect(state.turn).toBe('b');

      // 2. Solution length matches movesToMate
      expect(problem.solution).toHaveLength(problem.movesToMate);

      // 3. Initial position must NOT already be in check
      expect(isInCheck(state.board, 'w')).toBe(false);

      // 4. For 3-move and 5-move problems, verify there is no shorter forced mate
      //    (so intermediate/advanced puzzles truly require their stated move count)
      if (problem.movesToMate >= 3) {
        const shorter = findForcedMateMove(state, problem.movesToMate - 2);
        expect(
          shorter,
          `${problem.id} can already be mated in <= ${problem.movesToMate - 2} moves via "${shorter}"!`,
        ).toBeNull();
      }

      // 5. Walk through every move in solution
      for (let i = 0; i < problem.solution.length; i++) {
        const usi = problem.solution[i];
        const isAttackerMove = i % 2 === 0;
        const move = findMoveByUsi(state, usi);
        expect(
          move,
          `${problem.id} step ${i + 1}: move "${usi}" is NOT legal`,
        ).not.toBeNull();

        state = applyMove(state, move!);
        const status = getGameStatus(state);

        if (isAttackerMove) {
          // Attacker move MUST deliver check
          expect(
            isInCheck(state.board, 'w'),
            `${problem.id} step ${i + 1} ("${usi}") is NOT a check`,
          ).toBe(true);

          const isLastMove = i === problem.solution.length - 1;
          if (isLastMove) {
            expect(
              status.kind,
              `${problem.id} final move "${usi}" does NOT checkmate (got ${status.kind})`,
            ).toBe('checkmate');
          } else {
            expect(
              status.kind,
              `${problem.id} intermediate move "${usi}" prematurely ended the puzzle (${status.kind})`,
            ).toBe('check');

            // Verify attacker's move actually forces mate against ALL defender replies
            const remainingPlies = problem.solution.length - 1 - i;
            const escape = findEscapingDefense(state, remainingPlies);
            expect(
              escape,
              `${problem.id} after "${usi}", defender escapes via "${escape}" within ${remainingPlies} plies!`,
            ).toBeNull();
          }
        }
      }
    });
  }
});
