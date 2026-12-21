import {
  BOARD_SIZE,
  HAND_PIECE_ORDER,
  INITIAL_SFEN,
  PROMOTABLE_TYPES,
  createEmptyHand,
  isHandPieceType,
} from './constants';
import type { BasePieceType, Board, GameState, HandPieceType, Hands, Piece, Player } from './types';

const VALID_PIECE_CHARS = new Set<string>(['P', 'L', 'N', 'S', 'G', 'B', 'R', 'K']);

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );
}

export function parseSfen(sfen: string): GameState {
  const trimmed = sfen.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length < 3 || parts.length > 4) {
    throw new Error(`Invalid SFEN format: "${sfen}"`);
  }

  const [boardStr, turnStr, handsStr, moveNumStr] = parts;

  const ranks = boardStr.split('/');
  if (ranks.length !== BOARD_SIZE) {
    throw new Error(`SFEN board must have 9 ranks, got ${ranks.length}`);
  }

  const board = createEmptyBoard();

  for (let row = 0; row < BOARD_SIZE; row++) {
    const rankStr = ranks[row];
    let col = 0;
    let promoted = false;

    for (let i = 0; i < rankStr.length; i++) {
      const ch = rankStr[i];
      if (ch === '+') {
        if (promoted) {
          throw new Error(`Duplicate '+' in SFEN rank ${row + 1}`);
        }
        promoted = true;
        continue;
      }

      if (ch >= '1' && ch <= '9') {
        if (promoted) {
          throw new Error(`Unexpected '+' before empty count in SFEN rank ${row + 1}`);
        }
        col += Number(ch);
        continue;
      }

      const upper = ch.toUpperCase();
      if (!VALID_PIECE_CHARS.has(upper)) {
        throw new Error(`Unknown piece char "${ch}" in SFEN rank ${row + 1}`);
      }

      const pieceType = upper as BasePieceType;
      if (promoted && !PROMOTABLE_TYPES.has(pieceType)) {
        throw new Error(`Piece "${ch}" cannot be promoted in SFEN rank ${row + 1}`);
      }

      if (col >= BOARD_SIZE) {
        throw new Error(`Too many squares in SFEN rank ${row + 1}`);
      }

      const owner: Player = ch === upper ? 'b' : 'w';
      board[row][col] = {
        type: pieceType,
        owner,
        promoted,
      };
      promoted = false;
      col += 1;
    }

    if (promoted) {
      throw new Error(`Dangling '+' at end of SFEN rank ${row + 1}`);
    }
    if (col !== BOARD_SIZE) {
      throw new Error(`SFEN rank ${row + 1} has ${col} columns instead of 9`);
    }
  }

  if (turnStr !== 'b' && turnStr !== 'w') {
    throw new Error(`Invalid SFEN turn "${turnStr}"`);
  }
  const turn: Player = turnStr;

  const hands: Hands = {
    b: createEmptyHand(),
    w: createEmptyHand(),
  };

  if (handsStr !== '-') {
    let countBuf = '';
    for (let i = 0; i < handsStr.length; i++) {
      const ch = handsStr[i];
      if (ch >= '0' && ch <= '9') {
        countBuf += ch;
        continue;
      }

      const upper = ch.toUpperCase();
      if (!VALID_PIECE_CHARS.has(upper) || !isHandPieceType(upper as BasePieceType)) {
        throw new Error(`Invalid hand piece "${ch}" in SFEN`);
      }

      const count = countBuf.length > 0 ? Number(countBuf) : 1;
      if (!Number.isInteger(count) || count <= 0) {
        throw new Error(`Invalid hand count "${countBuf}" in SFEN`);
      }
      countBuf = '';

      const owner: Player = ch === upper ? 'b' : 'w';
      const pieceType = upper as HandPieceType;
      hands[owner][pieceType] += count;
    }

    if (countBuf.length > 0) {
      throw new Error(`Dangling count "${countBuf}" in SFEN hands`);
    }
  }

  const moveNumber = moveNumStr !== undefined ? Number(moveNumStr) : 1;
  if (!Number.isInteger(moveNumber) || moveNumber < 1) {
    throw new Error(`Invalid SFEN move number "${moveNumStr}"`);
  }

  return {
    board,
    hands,
    turn,
    moveNumber,
    lastMove: null,
  };
}

function pieceToSfenChar(piece: Piece): string {
  const ch = piece.owner === 'b' ? piece.type : piece.type.toLowerCase();
  return piece.promoted ? `+${ch}` : ch;
}

export function toSfen(state: GameState): string {
  const rankStrings: string[] = [];

  for (let row = 0; row < BOARD_SIZE; row++) {
    let rankStr = '';
    let emptyCount = 0;

    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = state.board[row][col];
      if (!piece) {
        emptyCount += 1;
      } else {
        if (emptyCount > 0) {
          rankStr += String(emptyCount);
          emptyCount = 0;
        }
        rankStr += pieceToSfenChar(piece);
      }
    }

    if (emptyCount > 0) {
      rankStr += String(emptyCount);
    }
    rankStrings.push(rankStr);
  }

  let handsStr = '';
  for (const owner of ['b', 'w'] as const) {
    for (const type of HAND_PIECE_ORDER) {
      const count = state.hands[owner][type];
      if (count > 0) {
        const ch = owner === 'b' ? type : type.toLowerCase();
        handsStr += count > 1 ? `${count}${ch}` : ch;
      }
    }
  }
  if (handsStr.length === 0) {
    handsStr = '-';
  }

  return `${rankStrings.join('/')} ${state.turn} ${handsStr} ${state.moveNumber}`;
}

export function createInitialState(): GameState {
  return parseSfen(INITIAL_SFEN);
}
