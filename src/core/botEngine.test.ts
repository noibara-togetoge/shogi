import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseBotMove,
  createHandicapSfen,
  createInitialState,
  getAllLegalMoves,
  getGameStatus,
  getPositionKey,
  moveToUsi,
  parseSfen,
} from './index';

describe('Bot AI Engine', () => {
  it('generates valid handicap SFENs removing Bot pieces only', () => {
    // Player Sente, Bot Gote 2-piece handicap -> Gote R & B removed
    const twoSente = parseSfen(createHandicapSfen('b', 'two-piece'));
    expect(twoSente.board[1][1]).toBeNull();
    expect(twoSente.board[1][7]).toBeNull();
    expect(twoSente.board[7][1]?.type).toBe('B');
    expect(twoSente.board[7][7]?.type).toBe('R');

    // Player Gote, Bot Sente 6-piece handicap -> Sente R, B, 2L, 2N removed
    const sixGote = parseSfen(createHandicapSfen('w', 'six-piece'));
    expect(sixGote.board[7][1]).toBeNull();
    expect(sixGote.board[7][7]).toBeNull();
    expect(sixGote.board[8][0]).toBeNull();
    expect(sixGote.board[8][8]).toBeNull();
    expect(sixGote.board[8][1]).toBeNull();
    expect(sixGote.board[8][7]).toBeNull();
    // Gote pieces remain intact
    expect(sixGote.board[0][0]?.type).toBe('L');
    expect(sixGote.board[1][1]?.type).toBe('R');
  });

  it('produces legal opening moves at all levels (Lv.1, Lv.2, Lv.3)', () => {
    const state = createInitialState();
    const legalUsis = new Set(getAllLegalMoves(state).map(moveToUsi));

    for (const level of [1, 2, 3] as const) {
      const start = performance.now();
      const move = chooseBotMove(state, level, 1500);
      const elapsed = performance.now() - start;
      expect(move).not.toBeNull();
      expect(legalUsis.has(moveToUsi(move!))).toBe(true);
      expect(elapsed).toBeLessThan(2500);
    }
  });

  it('Lv.2 and Lv.3 find immediate checkmate in 1', () => {
    const state = parseSfen('3lkl3/9/4P4/9/9/9/9/9/4K4 b G 1');
    for (const level of [2, 3] as const) {
      const move = chooseBotMove(state, level);
      expect(move).not.toBeNull();
      const next = applyMove(state, move!);
      expect(getGameStatus(next).kind).toBe('checkmate');
    }
  });

  it('Lv.2 and Lv.3 capture a hanging Rook instead of ignoring it', () => {
    // Sente Rook at 5e can capture an undefended Gote Rook at 5c
    const state = parseSfen('4k4/9/4r4/9/4R4/9/9/9/4K4 b - 1');
    for (const level of [2, 3] as const) {
      const move = chooseBotMove(state, level);
      expect(move).not.toBeNull();
      expect(move!.to).toEqual({ row: 2, col: 4 });
    }
  });

  it('produces consistent position keys ignoring move number for Sennichite detection', () => {
    const s1 = parseSfen('4k4/9/9/9/9/9/9/9/4K4 b - 1');
    const s2 = parseSfen('4k4/9/9/9/9/9/9/9/4K4 b - 9');
    expect(getPositionKey(s1)).toBe(getPositionKey(s2));
  });
});
