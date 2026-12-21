import {
  BOARD_SIZE,
  HAND_PIECE_ORDER,
  PROMOTABLE_TYPES,
  getSenteMovePattern,
  isHandPieceType,
} from './constants';
import type {
  BasePieceType,
  Board,
  BoardMove,
  DropMove,
  GameState,
  GameStatus,
  HandPieceType,
  Move,
  Piece,
  Player,
  Position,
  PromotionRule,
} from './types';

export function opponent(player: Player): Player {
  return player === 'b' ? 'w' : 'b';
}

export function isInsideBoard(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

export function isInPromotionZone(row: number, player: Player): boolean {
  return player === 'b' ? row <= 2 : row >= 6;
}

export function canPromotePiece(piece: Piece): boolean {
  return !piece.promoted && PROMOTABLE_TYPES.has(piece.type);
}

/**
 * Checks whether an unpromoted piece at `toRow` would have no legal future moves
 * (行き所のない駒).
 */
export function isDeadEndSquare(
  pieceType: BasePieceType,
  toRow: number,
  owner: Player,
): boolean {
  if (owner === 'b') {
    if (pieceType === 'P' || pieceType === 'L') return toRow === 0;
    if (pieceType === 'N') return toRow <= 1;
  } else {
    if (pieceType === 'P' || pieceType === 'L') return toRow === BOARD_SIZE - 1;
    if (pieceType === 'N') return toRow >= BOARD_SIZE - 2;
  }
  return false;
}

export function getPromotionRule(
  piece: Piece,
  from: Position,
  to: Position,
): PromotionRule {
  if (!canPromotePiece(piece)) {
    return 'none';
  }
  const eligible =
    isInPromotionZone(from.row, piece.owner) || isInPromotionZone(to.row, piece.owner);
  if (!eligible) {
    return 'none';
  }
  if (isDeadEndSquare(piece.type, to.row, piece.owner)) {
    return 'mandatory';
  }
  return 'optional';
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function cloneState(state: GameState): GameState {
  return {
    board: cloneBoard(state.board),
    hands: {
      b: { ...state.hands.b },
      w: { ...state.hands.w },
    },
    turn: state.turn,
    moveNumber: state.moveNumber,
    lastMove: state.lastMove,
  };
}

export function findKing(board: Board, player: Player): Position | null {
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = board[row][col];
      if (piece && piece.owner === player && piece.type === 'K') {
        return { row, col };
      }
    }
  }
  return null;
}

/**
 * Checks whether `attacker` has any piece attacking `target` on `board`.
 */
export function isSquareAttackedBy(
  board: Board,
  target: Position,
  attacker: Player,
): boolean {
  const dirSign = attacker === 'b' ? 1 : -1;

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = board[row][col];
      if (!piece || piece.owner !== attacker) continue;

      const pattern = getSenteMovePattern(piece.type, piece.promoted);

      for (const [dRow, dCol] of pattern.steps) {
        const r = row + dRow * dirSign;
        const c = col + dCol;
        if (r === target.row && c === target.col) {
          return true;
        }
      }

      for (const [dRow, dCol] of pattern.slides) {
        const stepRow = dRow * dirSign;
        let r = row + stepRow;
        let c = col + dCol;
        while (isInsideBoard(r, c)) {
          if (r === target.row && c === target.col) {
            return true;
          }
          if (board[r][c] !== null) {
            break;
          }
          r += stepRow;
          c += dCol;
        }
      }
    }
  }

  return false;
}

export function isInCheck(board: Board, player: Player): boolean {
  const kingPos = findKing(board, player);
  if (!kingPos) {
    return false;
  }
  return isSquareAttackedBy(board, kingPos, opponent(player));
}

export function applyMoveUnchecked(state: GameState, move: Move): GameState {
  const next = cloneState(state);

  if (move.kind === 'move') {
    const moving = next.board[move.from.row][move.from.col];
    if (!moving) {
      throw new Error('No piece at source square');
    }
    const captured = next.board[move.to.row][move.to.col];
    if (captured && isHandPieceType(captured.type)) {
      next.hands[moving.owner][captured.type] += 1;
    }

    next.board[move.from.row][move.from.col] = null;
    next.board[move.to.row][move.to.col] = {
      type: moving.type,
      owner: moving.owner,
      promoted: moving.promoted || move.promote,
    };
  } else {
    next.hands[move.owner][move.pieceType] -= 1;
    next.board[move.to.row][move.to.col] = {
      type: move.pieceType,
      owner: move.owner,
      promoted: false,
    };
  }

  next.turn = opponent(state.turn);
  next.moveNumber = state.moveNumber + 1;
  next.lastMove = move;
  return next;
}

/**
 * Generates pseudo-legal board moves for the piece at `from` (ignores self-check).
 */
export function generatePseudoLegalBoardMoves(
  state: GameState,
  from: Position,
): BoardMove[] {
  const piece = state.board[from.row]?.[from.col];
  if (!piece || piece.owner !== state.turn) {
    return [];
  }

  const moves: BoardMove[] = [];
  const dirSign = piece.owner === 'b' ? 1 : -1;
  const pattern = getSenteMovePattern(piece.type, piece.promoted);

  const pushDestination = (toRow: number, toCol: number) => {
    const target = state.board[toRow][toCol];
    if (target && target.owner === piece.owner) return;

    const to: Position = { row: toRow, col: toCol };
    const promoRule = getPromotionRule(piece, from, to);
    const captured = target ? { ...target } : undefined;

    if (promoRule === 'mandatory') {
      moves.push({
        kind: 'move',
        from,
        to,
        promote: true,
        piece: { ...piece },
        captured,
      });
    } else if (promoRule === 'optional') {
      moves.push({
        kind: 'move',
        from,
        to,
        promote: false,
        piece: { ...piece },
        captured,
      });
      moves.push({
        kind: 'move',
        from,
        to,
        promote: true,
        piece: { ...piece },
        captured,
      });
    } else {
      moves.push({
        kind: 'move',
        from,
        to,
        promote: false,
        piece: { ...piece },
        captured,
      });
    }
  };

  for (const [dRow, dCol] of pattern.steps) {
    const r = from.row + dRow * dirSign;
    const c = from.col + dCol;
    if (isInsideBoard(r, c)) {
      pushDestination(r, c);
    }
  }

  for (const [dRow, dCol] of pattern.slides) {
    const stepRow = dRow * dirSign;
    let r = from.row + stepRow;
    let c = from.col + dCol;
    while (isInsideBoard(r, c)) {
      const target = state.board[r][c];
      if (!target) {
        pushDestination(r, c);
      } else {
        if (target.owner !== piece.owner) {
          pushDestination(r, c);
        }
        break;
      }
      r += stepRow;
      c += dCol;
    }
  }

  return moves;
}

/**
 * Checks if `owner` already has an unpromoted pawn on `col` (二歩).
 */
export function isNifu(board: Board, col: number, owner: Player): boolean {
  for (let row = 0; row < BOARD_SIZE; row++) {
    const piece = board[row][col];
    if (piece && piece.owner === owner && piece.type === 'P' && !piece.promoted) {
      return true;
    }
  }
  return false;
}

function hasAnyLegalMoveInternal(state: GameState, skipUchifuzume: boolean): boolean {
  // Check board moves first (fast path for escaping check)
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = state.board[row][col];
      if (!piece || piece.owner !== state.turn) continue;
      const pseudo = generatePseudoLegalBoardMoves(state, { row, col });
      for (const move of pseudo) {
        const next = applyMoveUnchecked(state, move);
        if (!isInCheck(next.board, state.turn)) {
          return true;
        }
      }
    }
  }

  // Check drops
  for (const pieceType of HAND_PIECE_ORDER) {
    if (state.hands[state.turn][pieceType] <= 0) continue;
    const drops = getLegalDropsInternal(state, pieceType, skipUchifuzume);
    if (drops.length > 0) {
      return true;
    }
  }

  return false;
}

/**
 * Checks whether a pawn drop delivers immediate checkmate (打ち歩詰め).
 */
export function isUchifuzume(state: GameState, dropMove: DropMove): boolean {
  if (dropMove.pieceType !== 'P') {
    return false;
  }

  const next = applyMoveUnchecked(state, dropMove);
  const opp = opponent(dropMove.owner);

  if (!isInCheck(next.board, opp)) {
    return false;
  }

  // Opponent cannot escape check by dropping a pawn into an adjacent pawn check,
  // and skipping uchifuzume in the recursive probe guarantees termination.
  return !hasAnyLegalMoveInternal(next, true);
}

export function getLegalMovesFrom(state: GameState, from: Position): BoardMove[] {
  const pseudo = generatePseudoLegalBoardMoves(state, from);
  const legal: BoardMove[] = [];

  for (const move of pseudo) {
    const next = applyMoveUnchecked(state, move);
    if (!isInCheck(next.board, state.turn)) {
      legal.push(move);
    }
  }

  return legal;
}

function getLegalDropsInternal(
  state: GameState,
  pieceType: HandPieceType,
  skipUchifuzume: boolean,
): DropMove[] {
  const owner = state.turn;
  if (state.hands[owner][pieceType] <= 0) {
    return [];
  }

  const drops: DropMove[] = [];

  for (let col = 0; col < BOARD_SIZE; col++) {
    if (pieceType === 'P' && isNifu(state.board, col, owner)) {
      continue;
    }

    for (let row = 0; row < BOARD_SIZE; row++) {
      if (state.board[row][col] !== null) continue;
      if (isDeadEndSquare(pieceType, row, owner)) continue;

      const move: DropMove = {
        kind: 'drop',
        pieceType,
        to: { row, col },
        owner,
      };

      const next = applyMoveUnchecked(state, move);
      if (isInCheck(next.board, owner)) {
        continue;
      }

      if (!skipUchifuzume && pieceType === 'P' && isUchifuzume(state, move)) {
        continue;
      }

      drops.push(move);
    }
  }

  return drops;
}

export function getLegalDropsFor(
  state: GameState,
  pieceType: HandPieceType,
): DropMove[] {
  return getLegalDropsInternal(state, pieceType, false);
}

export function getAllLegalMoves(state: GameState): Move[] {
  const allMoves: Move[] = [];

  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const piece = state.board[row][col];
      if (!piece || piece.owner !== state.turn) continue;
      allMoves.push(...getLegalMovesFrom(state, { row, col }));
    }
  }

  for (const pieceType of HAND_PIECE_ORDER) {
    if (state.hands[state.turn][pieceType] <= 0) continue;
    allMoves.push(...getLegalDropsFor(state, pieceType));
  }

  return allMoves;
}

export function isSameMove(a: Move, b: Move): boolean {
  if (a.kind !== b.kind) return false;
  if (a.to.row !== b.to.row || a.to.col !== b.to.col) return false;

  if (a.kind === 'move' && b.kind === 'move') {
    return (
      a.from.row === b.from.row &&
      a.from.col === b.from.col &&
      a.promote === b.promote
    );
  }
  if (a.kind === 'drop' && b.kind === 'drop') {
    return a.pieceType === b.pieceType && a.owner === b.owner;
  }
  return false;
}

export function applyMove(state: GameState, move: Move): GameState {
  const candidates: Move[] =
    move.kind === 'move'
      ? getLegalMovesFrom(state, move.from)
      : getLegalDropsFor(state, move.pieceType);

  const matched = candidates.find((candidate) => isSameMove(candidate, move));
  if (!matched) {
    throw new Error('Illegal move attempted');
  }

  return applyMoveUnchecked(state, matched);
}

export function getGameStatus(state: GameState): GameStatus {
  const inCheck = isInCheck(state.board, state.turn);
  const hasLegalMove = hasAnyLegalMoveInternal(state, false);

  if (!hasLegalMove) {
    if (inCheck) {
      return { kind: 'checkmate', winner: opponent(state.turn) };
    }
    return { kind: 'stalemate', winner: opponent(state.turn) };
  }

  if (inCheck) {
    return { kind: 'check', checkedPlayer: state.turn };
  }

  return { kind: 'playing' };
}
