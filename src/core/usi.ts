import { BOARD_SIZE, isHandPieceType } from './constants';
import { getAllLegalMoves } from './rules';
import type { BasePieceType, GameState, Move, Position } from './types';

const RANK_CHARS = 'abcdefghi';

export function positionToUsi(pos: Position): string {
  const file = BOARD_SIZE - pos.col;
  const rank = RANK_CHARS[pos.row];
  if (file < 1 || file > BOARD_SIZE || !rank) {
    throw new Error(`Invalid board position: (${pos.row}, ${pos.col})`);
  }
  return `${file}${rank}`;
}

export function usiToPosition(square: string): Position {
  if (square.length !== 2) {
    throw new Error(`Invalid USI square: "${square}"`);
  }
  const file = Number(square[0]);
  const row = RANK_CHARS.indexOf(square[1]);
  if (!Number.isInteger(file) || file < 1 || file > BOARD_SIZE || row < 0) {
    throw new Error(`Invalid USI square: "${square}"`);
  }
  return { row, col: BOARD_SIZE - file };
}

export function moveToUsi(move: Move): string {
  const toStr = positionToUsi(move.to);
  if (move.kind === 'drop') {
    return `${move.pieceType}*${toStr}`;
  }
  const fromStr = positionToUsi(move.from);
  return `${fromStr}${toStr}${move.promote ? '+' : ''}`;
}

export function findMoveByUsi(state: GameState, usi: string): Move | null {
  const trimmed = usi.trim();
  const legal = getAllLegalMoves(state);
  return legal.find((m) => moveToUsi(m) === trimmed) ?? null;
}

export function isValidUsiFormat(usi: string): boolean {
  const trimmed = usi.trim();
  if (trimmed.length === 4 && trimmed[1] === '*') {
    const piece = trimmed[0] as BasePieceType;
    if (!isHandPieceType(piece)) return false;
    try {
      usiToPosition(trimmed.slice(2));
      return true;
    } catch {
      return false;
    }
  }
  if (trimmed.length === 4 || (trimmed.length === 5 && trimmed[4] === '+')) {
    try {
      usiToPosition(trimmed.slice(0, 2));
      usiToPosition(trimmed.slice(2, 4));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
