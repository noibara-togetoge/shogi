import { describe, expect, it } from 'vitest';
import {
  applyMove,
  findMoveByUsi,
  getAllLegalMoves,
  getGameStatus,
  isInsideBoard,
  parseSfen,
} from '../core';
import { ALL_TUTORIAL_STEPS, TUTORIAL_UNITS } from './tutorials';

describe('Tutorial data integrity & Shogi engine verification', () => {
  it('contains Units 1 through 8 with unique IDs and non-empty steps', () => {
    expect(TUTORIAL_UNITS).toHaveLength(8);
    expect(TUTORIAL_UNITS.map((u) => u.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

    const stepIds = new Set<string>();
    for (const unit of TUTORIAL_UNITS) {
      expect(unit.steps.length).toBeGreaterThanOrEqual(3);
      for (const step of unit.steps) {
        expect(step.unitId).toBe(unit.id);
        expect(stepIds.has(step.id)).toBe(false);
        stepIds.add(step.id);
      }
    }
    expect(stepIds.size).toBe(ALL_TUTORIAL_STEPS.length);
  });

  for (const step of ALL_TUTORIAL_STEPS) {
    it(`[${step.id}] "${step.title}" has valid SFEN, highlights, and moves`, () => {
      // 1. SFEN must parse cleanly
      const initialState = parseSfen(step.sfen);
      expect(initialState.board).toHaveLength(9);

      // 2. Highlight squares must be inside 9x9 board
      if (step.highlightSquares) {
        for (const sq of step.highlightSquares) {
          expect(isInsideBoard(sq.row, sq.col)).toBe(true);
        }
      }

      if (step.type === 'quiz') {
        expect(step.quizOptions.length).toBeGreaterThanOrEqual(2);
        expect(step.correctOptionIndex).toBeGreaterThanOrEqual(0);
        expect(step.correctOptionIndex).toBeLessThan(step.quizOptions.length);
        return;
      }

      // 3. Move step: every expected move must be legal in the initial position
      expect(step.expectedMoves.length).toBeGreaterThan(0);

      for (const usi of step.expectedMoves) {
        const move = findMoveByUsi(initialState, usi);
        expect(
          move,
          `Step ${step.id}: expected move "${usi}" is NOT legal in SFEN "${step.sfen}"`,
        ).not.toBeNull();

        let currentState = applyMove(initialState, move!);

        if (!step.followUp || step.followUp.length === 0) {
          if (step.expectStatus === 'check') {
            const st = getGameStatus(currentState);
            expect(
              st.kind === 'check' || st.kind === 'checkmate',
              `Step ${step.id} move "${usi}" expected check, got ${st.kind}`,
            ).toBe(true);
          } else if (step.expectStatus === 'checkmate') {
            const st = getGameStatus(currentState);
            expect(
              st.kind,
              `Step ${step.id} move "${usi}" expected checkmate, got ${st.kind}`,
            ).toBe('checkmate');
          }
          continue;
        }

        // 4. Validate multi-turn followUp chains
        for (let idx = 0; idx < step.followUp.length; idx++) {
          const follow = step.followUp[idx];
          const oppMove =
            follow.opponentMove === 'random'
              ? getAllLegalMoves(currentState)[0] ?? null
              : findMoveByUsi(currentState, follow.opponentMove);

          expect(
            oppMove,
            `Step ${step.id} followUp[${idx}]: opponent move "${follow.opponentMove}" is NOT legal`,
          ).not.toBeNull();

          const afterOpp = applyMove(currentState, oppMove!);
          expect(follow.expectedMoves.length).toBeGreaterThan(0);

          let nextBranchState = afterOpp;
          for (const nextUsi of follow.expectedMoves) {
            const nextMove = findMoveByUsi(afterOpp, nextUsi);
            expect(
              nextMove,
              `Step ${step.id} followUp[${idx}]: expected move "${nextUsi}" is NOT legal`,
            ).not.toBeNull();

            const afterPlayer = applyMove(afterOpp, nextMove!);
            nextBranchState = afterPlayer;

            if (follow.expectStatus === 'check') {
              const st = getGameStatus(afterPlayer);
              expect(
                st.kind === 'check' || st.kind === 'checkmate',
                `Step ${step.id} followUp[${idx}] move "${nextUsi}" expected check, got ${st.kind}`,
              ).toBe(true);
            } else if (follow.expectStatus === 'checkmate') {
              const st = getGameStatus(afterPlayer);
              expect(
                st.kind,
                `Step ${step.id} followUp[${idx}] move "${nextUsi}" expected checkmate, got ${st.kind}`,
              ).toBe('checkmate');
            }
          }

          if (follow.highlightSquares) {
            for (const sq of follow.highlightSquares) {
              expect(isInsideBoard(sq.row, sq.col)).toBe(true);
            }
          }

          currentState = nextBranchState;
        }
      }
    });
  }
});
