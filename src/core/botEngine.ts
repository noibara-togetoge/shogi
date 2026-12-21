import { BOARD_SIZE, HAND_PIECE_ORDER, INITIAL_SFEN } from './constants';
import {
  applyMoveUnchecked,
  getAllLegalMoves,
  isInCheck,
  opponent,
} from './rules';
import { parseSfen, toSfen } from './sfen';
import type { BasePieceType, GameState, HandPieceType, Move, Player } from './types';
import { moveToUsi } from './usi';

export type BotLevel = 1 | 2 | 3;

export type Handicap = 'even' | 'two-piece' | 'four-piece' | 'six-piece';

export interface BotLevelInfo {
  level: BotLevel;
  label: string;
  subtitle: string;
  description: string;
}

export const BOT_LEVEL_LIST: BotLevelInfo[] = [
  {
    level: 1,
    label: 'Lv.1 入門',
    subtitle: 'はじめての対戦に',
    description: 'ランダム寄りに指すやさしいAI。ルールを覚えたばかりでも楽しく勝てます。',
  },
  {
    level: 2,
    label: 'Lv.2 初級',
    subtitle: '駒得を意識するAI',
    description: '2手先まで読み、タダ取りを狙ったり駒損を避けたりしてきます。',
  },
  {
    level: 3,
    label: 'Lv.3 中級',
    subtitle: '本格3手読みAI',
    description: '駒の配置や成り・攻め筋まで評価して3手先を読む手ごわいAIです。',
  },
];

export const HANDICAP_LIST: {
  id: Handicap;
  label: string;
  description: string;
}[] = [
  { id: 'even', label: '平手', description: 'お互い同じ駒数で対局' },
  { id: 'two-piece', label: '2枚落ち', description: 'Botの飛・角なし' },
  { id: 'four-piece', label: '4枚落ち', description: 'Botの飛・角・両香なし' },
  { id: 'six-piece', label: '6枚落ち', description: 'Botの飛・角・両香・両桂なし' },
];

/**
 * Generates an initial SFEN where the Bot (opponent of `playerSide`) plays
 * with the selected handicap. Always starts with Sente ('b') to move.
 */
export function createHandicapSfen(playerSide: Player, handicap: Handicap): string {
  if (handicap === 'even') {
    return INITIAL_SFEN;
  }

  const state = parseSfen(INITIAL_SFEN);
  const botSide: Player = opponent(playerSide);

  if (botSide === 'w') {
    // Remove Gote's pieces (top side: row 0 & row 1)
    // 2-piece: Rook (1,1) & Bishop (1,7)
    state.board[1][1] = null;
    state.board[1][7] = null;
    if (handicap === 'four-piece' || handicap === 'six-piece') {
      // Lances at (0,0) & (0,8)
      state.board[0][0] = null;
      state.board[0][8] = null;
    }
    if (handicap === 'six-piece') {
      // Knights at (0,1) & (0,7)
      state.board[0][1] = null;
      state.board[0][7] = null;
    }
  } else {
    // Remove Sente's pieces (bottom side: row 8 & row 7)
    // 2-piece: Bishop (7,1) & Rook (7,7)
    state.board[7][1] = null;
    state.board[7][7] = null;
    if (handicap === 'four-piece' || handicap === 'six-piece') {
      // Lances at (8,0) & (8,8)
      state.board[8][0] = null;
      state.board[8][8] = null;
    }
    if (handicap === 'six-piece') {
      // Knights at (8,1) & (8,7)
      state.board[8][1] = null;
      state.board[8][7] = null;
    }
  }

  state.turn = 'b';
  state.moveNumber = 1;
  return toSfen(state);
}

/**
 * Extracts a repetition key (board + turn + hands, excluding move number)
 * for Sennichite (fourfold repetition) detection.
 */
export function getPositionKey(state: GameState): string {
  const sfen = toSfen(state);
  const parts = sfen.split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]}`;
}

const PIECE_VALUE: Record<BasePieceType, number> = {
  P: 100,
  L: 340,
  N: 390,
  S: 540,
  G: 600,
  B: 860,
  R: 1020,
  K: 15000,
};

const PROMOTED_VALUE: Partial<Record<BasePieceType, number>> = {
  P: 560,
  L: 540,
  N: 550,
  S: 580,
  B: 1180,
  R: 1340,
};

const HAND_VALUE: Record<HandPieceType, number> = {
  P: 115,
  L: 365,
  N: 420,
  S: 575,
  G: 635,
  B: 910,
  R: 1080,
};

const MATE_SCORE = 100000;

function evaluateState(state: GameState, perspective: Player, positional: boolean): number {
  let score = 0;

  // 1. Board pieces
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = state.board[row][col];
      if (!piece) continue;

      let val = piece.promoted
        ? (PROMOTED_VALUE[piece.type] ?? PIECE_VALUE[piece.type])
        : PIECE_VALUE[piece.type];

      if (positional) {
        // Distance advanced toward enemy camp (0 = own back rank, 8 = enemy back rank)
        const advance = piece.owner === 'b' ? 8 - row : row;
        const centerDist = Math.abs(4 - col);

        if (piece.type === 'K') {
          // Prefer keeping King safe on back ranks and slightly away from center file
          val += (8 - advance) * 14;
          if (advance <= 1 && centerDist >= 1 && centerDist <= 3) {
            val += 30;
          }
          // Bonus for friendly Gold/Silver guarding adjacent to the King
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = row + dr;
              const nc = col + dc;
              if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
              const adj = state.board[nr][nc];
              if (adj && adj.owner === piece.owner) {
                if (adj.type === 'G' || adj.type === 'S') {
                  val += 24;
                } else if (adj.type === 'P') {
                  val += 8;
                }
              }
            }
          }
        } else {
          // Center control bonus
          val += (4 - centerDist) * 7;

          if (piece.type === 'P' && !piece.promoted) {
            val += advance * 9;
          } else if (piece.type === 'R' || piece.type === 'B') {
            // Major pieces love entering enemy camp and promoting
            val += advance * 11;
            if (piece.promoted) {
              val += 55;
            }
          } else if (piece.type === 'S' || piece.type === 'G' || piece.type === 'N') {
            val += advance * 8;
          } else if (piece.promoted) {
            // Promoted minor pieces advancing toward enemy king
            val += advance * 12;
          }
        }
      }

      score += piece.owner === perspective ? val : -val;
    }
  }

  // 2. Hand pieces
  for (const type of HAND_PIECE_ORDER) {
    const bCount = state.hands.b[type];
    const wCount = state.hands.w[type];
    if (bCount > 0) {
      score += perspective === 'b' ? bCount * HAND_VALUE[type] : -bCount * HAND_VALUE[type];
    }
    if (wCount > 0) {
      score += perspective === 'w' ? wCount * HAND_VALUE[type] : -wCount * HAND_VALUE[type];
    }
  }

  // Small bonus if opponent is currently in check
  if (positional) {
    const opp = opponent(perspective);
    if (isInCheck(state.board, opp)) {
      score += 35;
    }
  }

  return score;
}

function scoreMoveForOrdering(state: GameState, move: Move, preferredUsi?: string): number {
  if (preferredUsi && moveToUsi(move) === preferredUsi) {
    return 1_000_000;
  }

  let score = 0;
  if (move.kind === 'move') {
    const victim = state.board[move.to.row][move.to.col];
    if (victim) {
      const victimVal = victim.promoted
        ? (PROMOTED_VALUE[victim.type] ?? PIECE_VALUE[victim.type])
        : PIECE_VALUE[victim.type];
      const attackerVal = PIECE_VALUE[move.piece.type];
      // MVV-LVA: prioritize high-value victims captured by low-value attackers
      score += 10000 + victimVal * 10 - attackerVal;
    }
    if (move.promote) {
      score += 3500;
    }
    // Slight preference for advancing moves
    const forward = move.piece.owner === 'b' ? move.from.row - move.to.row : move.to.row - move.from.row;
    score += forward * 25;
  } else {
    // Drops: prefer dropping closer to center / enemy side
    const advance = move.owner === 'b' ? 8 - move.to.row : move.to.row;
    const center = 4 - Math.abs(4 - move.to.col);
    score += 400 + advance * 20 + center * 15;
  }
  return score;
}

function sortMoves(state: GameState, moves: Move[], preferredUsi?: string): Move[] {
  return [...moves].sort(
    (a, b) =>
      scoreMoveForOrdering(state, b, preferredUsi) -
      scoreMoveForOrdering(state, a, preferredUsi),
  );
}

function isTacticalMove(state: GameState, move: Move): boolean {
  if (move.kind === 'move') {
    return move.promote || state.board[move.to.row][move.to.col] !== null;
  }
  return false;
}

interface SearchContext {
  deadline: number;
  aborted: boolean;
  nodes: number;
  positional: boolean;
}

function negamax(
  state: GameState,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  ctx: SearchContext,
): number {
  ctx.nodes += 1;
  if ((ctx.nodes & 63) === 0 && performance.now() >= ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  if (depth <= 0) {
    return evaluateState(state, state.turn, ctx.positional);
  }

  const legal = getAllLegalMoves(state);
  if (legal.length === 0) {
    // Current side has no legal moves -> checkmate or stalemate (loss in Shogi)
    return -(MATE_SCORE - ply);
  }

  const ordered = sortMoves(state, legal);

  // Light width pruning on deeper quiet moves to stay responsive on mobile CPUs
  const maxQuietMoves = depth >= 2 ? 26 : 18;
  let quietChecked = 0;

  let best = -Infinity;
  for (const move of ordered) {
    const tactical = isTacticalMove(state, move);
    if (!tactical) {
      quietChecked += 1;
      if (quietChecked > maxQuietMoves && best > -MATE_SCORE / 2) {
        continue;
      }
    }

    const next = applyMoveUnchecked(state, move);
    const val = -negamax(next, depth - 1, -beta, -alpha, ply + 1, ctx);
    if (ctx.aborted) return 0;

    if (val > best) {
      best = val;
    }
    if (val > alpha) {
      alpha = val;
    }
    if (alpha >= beta) {
      break;
    }
  }

  return best;
}

/**
 * Selects a legal move for the current player at the requested difficulty level.
 * Returns `null` if no legal moves exist (checkmate/stalemate).
 */
export function chooseBotMove(
  state: GameState,
  level: BotLevel,
  timeLimitMs?: number,
): Move | null {
  const legal = getAllLegalMoves(state);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  // Lv.1: Beginner-friendly — mostly random, with mild preference for captures
  if (level === 1) {
    const captures = legal.filter(
      (m) => m.kind === 'move' && state.board[m.to.row][m.to.col] !== null,
    );
    if (captures.length > 0 && Math.random() < 0.55) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    const promotions = legal.filter((m) => m.kind === 'move' && m.promote);
    if (promotions.length > 0 && Math.random() < 0.45) {
      return promotions[Math.floor(Math.random() * promotions.length)];
    }
    return legal[Math.floor(Math.random() * legal.length)];
  }

  // Immediate checkmate-in-1 shortcut for Lv.2 and Lv.3
  for (const move of legal) {
    const next = applyMoveUnchecked(state, move);
    if (isInCheck(next.board, next.turn) && getAllLegalMoves(next).length === 0) {
      return move;
    }
  }

  const maxDepth = level === 2 ? 2 : 3;
  const positional = level === 3;
  const budgetMs = timeLimitMs ?? (level === 2 ? 900 : 2200);
  const startTime = performance.now();

  let bestMove: Move = sortMoves(state, legal)[0];
  let bestUsi = moveToUsi(bestMove);

  for (let depth = 1; depth <= maxDepth; depth++) {
    const ctx: SearchContext = {
      deadline: startTime + budgetMs,
      aborted: false,
      nodes: 0,
      positional,
    };

    const ordered = sortMoves(state, legal, bestUsi);
    let iterBestMove = ordered[0];
    let iterBestScore = -Infinity;
    let alpha = -Infinity;
    const beta = Infinity;

    const scoredRoot: { move: Move; score: number }[] = [];

    for (const move of ordered) {
      const next = applyMoveUnchecked(state, move);
      const val = -negamax(next, depth - 1, -beta, -alpha, 1, ctx);
      if (ctx.aborted) break;

      scoredRoot.push({ move, score: val });
      if (val > iterBestScore) {
        iterBestScore = val;
        iterBestMove = move;
      }
      if (val > alpha) {
        alpha = val;
      }
      if (iterBestScore >= MATE_SCORE - 10) {
        break;
      }
    }

    if (!ctx.aborted) {
      // Slight tie-breaking variety among nearly-equal top moves
      const tolerance = level === 2 ? 18 : 8;
      const topCandidates = scoredRoot.filter(
        (item) => item.score >= iterBestScore - tolerance,
      );
      if (topCandidates.length > 1 && iterBestScore < MATE_SCORE - 100) {
        iterBestMove =
          topCandidates[Math.floor(Math.random() * topCandidates.length)].move;
      }
      bestMove = iterBestMove;
      bestUsi = moveToUsi(bestMove);

      if (iterBestScore >= MATE_SCORE - 10) {
        break;
      }
    } else {
      break;
    }
  }

  return bestMove;
}
