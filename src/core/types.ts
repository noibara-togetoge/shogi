export type Player = 'b' | 'w';

export type BasePieceType = 'P' | 'L' | 'N' | 'S' | 'G' | 'B' | 'R' | 'K';

export type HandPieceType = 'R' | 'B' | 'G' | 'S' | 'N' | 'L' | 'P';

export interface Piece {
  type: BasePieceType;
  owner: Player;
  promoted: boolean;
}

export interface Position {
  /** 0 = 1段目 (top / Gote side), 8 = 9段目 (bottom / Sente side) */
  row: number;
  /** 0 = 9筋 (left), 8 = 1筋 (right) */
  col: number;
}

export type Board = (Piece | null)[][];

export type Hand = Record<HandPieceType, number>;

export type Hands = Record<Player, Hand>;

export interface BoardMove {
  kind: 'move';
  from: Position;
  to: Position;
  promote: boolean;
  piece: Piece;
  captured?: Piece;
}

export interface DropMove {
  kind: 'drop';
  pieceType: HandPieceType;
  to: Position;
  owner: Player;
}

export type Move = BoardMove | DropMove;

export type PromotionRule = 'none' | 'optional' | 'mandatory';

export type GameStatus =
  | { kind: 'playing' }
  | { kind: 'check'; checkedPlayer: Player }
  | { kind: 'checkmate'; winner: Player }
  | { kind: 'stalemate'; winner: Player };

export interface GameState {
  board: Board;
  hands: Hands;
  turn: Player;
  moveNumber: number;
  lastMove: Move | null;
}
