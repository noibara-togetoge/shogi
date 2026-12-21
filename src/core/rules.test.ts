import { describe, expect, it } from 'vitest';
import {
  INITIAL_SFEN,
  applyMove,
  createInitialState,
  getAllLegalMoves,
  getGameStatus,
  getLegalDropsFor,
  getLegalMovesFrom,
  isInCheck,
  parseSfen,
  toSfen,
} from './index';

describe('SFEN parsing and export', () => {
  it('parses and exports the initial position losslessly', () => {
    const state = createInitialState();
    expect(state.turn).toBe('b');
    expect(state.moveNumber).toBe(1);
    expect(toSfen(state)).toBe(INITIAL_SFEN);

    // Check key squares: Gote King at (0,4), Sente King at (8,4)
    expect(state.board[0][4]).toEqual({ type: 'K', owner: 'w', promoted: false });
    expect(state.board[8][4]).toEqual({ type: 'K', owner: 'b', promoted: false });
    // Sente Bishop at (7,1) = 8八角, Rook at (7,7) = 2八飛
    expect(state.board[7][1]).toEqual({ type: 'B', owner: 'b', promoted: false });
    expect(state.board[7][7]).toEqual({ type: 'R', owner: 'b', promoted: false });
  });

  it('handles promoted pieces and multi-count hands in SFEN', () => {
    const sfen = '4k4/9/4+P4/9/9/9/9/9/4K4 w 2R3P2p 12';
    const state = parseSfen(sfen);
    expect(state.turn).toBe('w');
    expect(state.moveNumber).toBe(12);
    expect(state.board[2][4]).toEqual({ type: 'P', owner: 'b', promoted: true });
    expect(state.hands.b.R).toBe(2);
    expect(state.hands.b.P).toBe(3);
    expect(state.hands.w.P).toBe(2);
    expect(toSfen(state)).toBe(sfen);
  });
});

describe('Initial position legal moves', () => {
  it('generates exactly 30 legal opening moves for Sente', () => {
    const state = createInitialState();
    const moves = getAllLegalMoves(state);
    // Standard shogi opening has 30 legal moves:
    // 9 pawns (9) + 1 left lance? blocked + 2 silvers (5) + 2 golds (6) + king (3) + rook (5) + bishop (0) + left gold/silver...
    // Total standard Sente first-turn moves = 30.
    expect(moves.length).toBe(30);
  });
});

describe('Piece movement, capture, and drops', () => {
  it('allows capturing opponent pieces and adding them unpromoted to hand', () => {
    // Sente rook at (4,4) captures promoted Gote pawn (+p) at (4,7)
    const state = parseSfen('4k4/9/9/9/4R2+p1/9/9/9/4K4 b - 1');
    const moves = getLegalMovesFrom(state, { row: 4, col: 4 });
    const captureMove = moves.find((m) => m.to.row === 4 && m.to.col === 7);
    expect(captureMove).toBeDefined();

    const next = applyMove(state, captureMove!);
    expect(next.board[4][7]).toEqual({ type: 'R', owner: 'b', promoted: false });
    expect(next.hands.b.P).toBe(1);
    expect(next.turn).toBe('w');
  });

  it('prevents leaving own king in check (pins and check evasion)', () => {
    // Sente King at (8,4), Sente Gold at (7,4), Gote Rook at (0,4) pinning the Gold
    const state = parseSfen('4r2k1/9/9/9/9/9/9/4G4/4K4 b - 1');
    const goldMoves = getLegalMovesFrom(state, { row: 7, col: 4 });
    // Gold can only move vertically along col 4 (to (6,4)) because moving off col 4 exposes King to Rook
    expect(goldMoves.length).toBe(1);
    expect(goldMoves[0].to).toEqual({ row: 6, col: 4 });
  });
});

describe('Promotion rules', () => {
  it('allows optional promotion when entering, moving within, or leaving enemy camp', () => {
    // Sente Silver at (3,4) entering (2,4), and Sente Silver at (2,2) leaving to (3,1)
    const state = parseSfen('4k4/9/2S6/4S4/9/9/9/9/4K4 b - 1');

    // Entering zone: (3,4) -> (2,4) should produce both promote=false and promote=true
    const enterMoves = getLegalMovesFrom(state, { row: 3, col: 4 }).filter(
      (m) => m.to.row === 2 && m.to.col === 4,
    );
    expect(enterMoves.map((m) => m.promote).sort()).toEqual([false, true]);

    // Leaving zone: (2,2) -> (3,1) should produce both promote=false and promote=true
    const leaveMoves = getLegalMovesFrom(state, { row: 2, col: 2 }).filter(
      (m) => m.to.row === 3 && m.to.col === 1,
    );
    expect(leaveMoves.map((m) => m.promote).sort()).toEqual([false, true]);
  });

  it('enforces mandatory promotion for dead-end squares (行き所のない駒)', () => {
    // Sente Pawn at (1,0), Sente Knight at (2,4), Sente Lance at (3,8)
    const state = parseSfen('4k4/P8/4N4/8L/9/9/9/9/4K4 b - 1');

    // Pawn (1,0) -> (0,0) MUST promote
    const pawnMoves = getLegalMovesFrom(state, { row: 1, col: 0 });
    expect(pawnMoves).toHaveLength(1);
    expect(pawnMoves[0].promote).toBe(true);

    // Knight (2,4) -> (0,3) and (0,5) MUST promote
    const knightMoves = getLegalMovesFrom(state, { row: 2, col: 4 });
    expect(knightMoves).toHaveLength(2);
    expect(knightMoves.every((m) => m.promote)).toBe(true);

    // Lance (3,8) -> (0,8) MUST promote, whereas (3,8) -> (1,8) is optional
    const lanceMoves = getLegalMovesFrom(state, { row: 3, col: 8 });
    const lanceToRank0 = lanceMoves.filter((m) => m.to.row === 0);
    expect(lanceToRank0).toHaveLength(1);
    expect(lanceToRank0[0].promote).toBe(true);

    const lanceToRank1 = lanceMoves.filter((m) => m.to.row === 1);
    expect(lanceToRank1).toHaveLength(2);
  });

  it('disallows dropping dead-end pieces (P/L on last rank, N on last 2 ranks)', () => {
    const state = parseSfen('4k4/9/9/9/9/9/9/9/4K4 b PLN 1');

    const pDrops = getLegalDropsFor(state, 'P');
    expect(pDrops.some((d) => d.to.row === 0)).toBe(false);

    const lDrops = getLegalDropsFor(state, 'L');
    expect(lDrops.some((d) => d.to.row === 0)).toBe(false);

    const nDrops = getLegalDropsFor(state, 'N');
    expect(nDrops.some((d) => d.to.row <= 1)).toBe(false);
  });
});

describe('Illegal drop rules: 二歩 (Nifu) & 打ち歩詰め (Uchifuzume)', () => {
  it('forbids Nifu (two unpromoted pawns on the same file) but allows drop on file with promoted pawn (+P)', () => {
    // Sente has unpromoted P on col 2, promoted +P on col 6
    const state = parseSfen('4k4/9/9/6+P2/2P6/9/9/9/4K4 b P 1');
    const pDrops = getLegalDropsFor(state, 'P');

    expect(pDrops.some((d) => d.to.col === 2)).toBe(false);
    expect(pDrops.some((d) => d.to.col === 6)).toBe(true);
  });

  it('forbids Uchifuzume (checkmate by dropping a pawn)', () => {
    // Gote King trapped at (0,4) surrounded by Gote pawns/pieces or blocked; Sente Gold at (2,4) supports (1,4)
    // Put Gote King at (0,4), Gote Lances at (0,3) and (0,5), Sente Gold at (2,4), Sente Rooks/Golds covering (1,3) & (1,5)
    // Wait: Sente Gold at (2,4) covers (1,3), (1,4), (1,5)!
    // So if Sente drops P at (1,4):
    // - Gote King at (0,4) cannot go to (0,3) or (0,5) (blocked by own Lances)
    // - Gote King cannot go to (1,3) or (1,5) (attacked by Sente Gold at (2,4))
    // - Gote King cannot capture P at (1,4) (protected by Sente Gold at (2,4))
    // - No other Gote piece can capture (1,4)
    // Therefore P*(1,4) is Uchifuzume and MUST be forbidden!
    const state = parseSfen('3lkl3/9/4G4/9/9/9/9/9/4K4 b P 1');
    const pDrops = getLegalDropsFor(state, 'P');
    expect(pDrops.some((d) => d.to.row === 1 && d.to.col === 4)).toBe(false);
  });

  it('allows pawn drop that gives check when opponent can escape or capture it', () => {
    // Same as above, except Gote has a Rook at (1,8) that can capture the dropped pawn at (1,4)
    const state = parseSfen('3lkl3/8r/4G4/9/9/9/9/9/4K4 b P 1');
    const pDrops = getLegalDropsFor(state, 'P');
    expect(pDrops.some((d) => d.to.row === 1 && d.to.col === 4)).toBe(true);
  });

  it('allows checkmate by moving an on-board pawn (突き歩詰め is legal)', () => {
    // Sente Gold at (3,4), Sente Pawn at (2,4) supported by Gold at (3,4)?
    // Wait: if Pawn moves (2,4)->(1,4) and stays unpromoted, Gold at (2,3) & (2,5) support (1,4) and cover (1,3)/(1,5)
    const state = parseSfen('3lkl3/9/3GPG3/9/9/9/9/9/4K4 b - 1');
    const pawnMoves = getLegalMovesFrom(state, { row: 2, col: 4 });
    const unpromotedMate = pawnMoves.find(
      (m) => m.to.row === 1 && m.to.col === 4 && !m.promote,
    );
    expect(unpromotedMate).toBeDefined();
    const after = applyMove(state, unpromotedMate!);
    expect(getGameStatus(after)).toEqual({ kind: 'checkmate', winner: 'b' });
  });
});

describe('Check and Checkmate detection', () => {
  it('detects check status accurately', () => {
    // Sente Rook at (4,4) checks Gote King at (0,4)
    const state = parseSfen('4k4/9/9/9/4R4/9/9/9/4K4 w - 1');
    expect(isInCheck(state.board, 'w')).toBe(true);
    expect(getGameStatus(state)).toEqual({ kind: 'check', checkedPlayer: 'w' });
  });

  it('detects checkmate accurately (頭金 / head gold mate)', () => {
    // Gote King at (0,4), Sente Gold at (1,4) supported by Sente Rook at (3,4)
    const state = parseSfen('4k4/4G4/9/4R4/9/9/9/9/4K4 w - 1');
    expect(getGameStatus(state)).toEqual({ kind: 'checkmate', winner: 'b' });
  });

  it('handles Gote promotion, dead-end drops, Nifu, and Uchifuzume symmetrically', () => {
    // Gote Pawn at (7,1) moving to (8,1) MUST promote; Gote has unpromoted p on col 3
    const state = parseSfen('4k4/9/9/3p5/9/9/9/1p7/4K4 w pln 2');
    const gotePawnMoves = getLegalMovesFrom(state, { row: 7, col: 1 });
    expect(gotePawnMoves).toHaveLength(1);
    expect(gotePawnMoves[0].promote).toBe(true);

    const gotePDrops = getLegalDropsFor(state, 'P');
    expect(gotePDrops.some((d) => d.to.col === 3)).toBe(false); // Gote Nifu
    expect(gotePDrops.some((d) => d.to.row === 8)).toBe(false); // Gote dead-end P

    const goteNDrops = getLegalDropsFor(state, 'N');
    expect(goteNDrops.some((d) => d.to.row >= 7)).toBe(false); // Gote dead-end N

    // Gote Uchifuzume against Sente King at (8,4)
    const uchiState = parseSfen('4k4/9/9/9/9/9/4g4/9/3LKL3 w p 2');
    const uchiDrops = getLegalDropsFor(uchiState, 'P');
    expect(uchiDrops.some((d) => d.to.row === 7 && d.to.col === 4)).toBe(false);
  });

  it('correctly moves promoted Rook (龍), promoted Bishop (馬), and promoted Silver (全)', () => {
    const state = parseSfen('4k4/9/9/9/2+R2+B3/9/4+S4/9/4K4 b - 1');
    // +R at (4,2): orthogonal slides + 4 diagonal steps (blocked by +B at (4,5))
    const dragonMoves = getLegalMovesFrom(state, { row: 4, col: 2 });
    // Up: 4, Down: 4, Left: 2, Right: 2 (stops before +B at (4,5)) = 12 slides + 4 diag steps = 16
    expect(dragonMoves).toHaveLength(16);

    // +B at (4,5): diagonal slides + 4 orthogonal steps
    const horseMoves = getLegalMovesFrom(state, { row: 4, col: 5 });
    // Diags: (-,-)4, (-,+)3, (+,-)4? wait from (4,5):
    // (-1,-1): (3,4),(2,3),(1,2),(0,1) = 4
    // (-1,+1): (3,6),(2,7),(1,8) = 3
    // (+1,-1): (5,4),(6,3),(7,2),(8,1) = 4
    // (+1,+1): (5,6),(6,7),(7,8) = 3
    // Orthogonal steps: (3,5),(5,5),(4,4),(4,6) = 4
    // Total = 18
    expect(horseMoves).toHaveLength(18);

    // +S at (6,4) moves like Gold: 6 squares
    const promoSilverMoves = getLegalMovesFrom(state, { row: 6, col: 4 });
    expect(promoSilverMoves).toHaveLength(6);
  });
});
