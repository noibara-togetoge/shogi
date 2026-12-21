import type { BasePieceType, Hand, HandPieceType, Piece, Player } from './types';

export const BOARD_SIZE = 9;

export const INITIAL_SFEN =
  'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b - 1';

export const HAND_PIECE_ORDER: readonly HandPieceType[] = [
  'R',
  'B',
  'G',
  'S',
  'N',
  'L',
  'P',
] as const;

export const PROMOTABLE_TYPES: ReadonlySet<BasePieceType> = new Set([
  'P',
  'L',
  'N',
  'S',
  'B',
  'R',
]);

export function createEmptyHand(): Hand {
  return {
    R: 0,
    B: 0,
    G: 0,
    S: 0,
    N: 0,
    L: 0,
    P: 0,
  };
}

export function isHandPieceType(type: BasePieceType): type is HandPieceType {
  return type !== 'K';
}

export interface PieceDisplayInfo {
  kanji: string;
  name: string;
  promotedKanji?: string;
  promotedName?: string;
}

export const PIECE_DISPLAY: Record<BasePieceType, PieceDisplayInfo> = {
  K: { kanji: '玉', name: '玉将' },
  R: { kanji: '飛', name: '飛車', promotedKanji: '龍', promotedName: '龍王' },
  B: { kanji: '角', name: '角行', promotedKanji: '馬', promotedName: '龍馬' },
  G: { kanji: '金', name: '金将' },
  S: { kanji: '銀', name: '銀将', promotedKanji: '全', promotedName: '成銀' },
  N: { kanji: '桂', name: '桂馬', promotedKanji: '圭', promotedName: '成桂' },
  L: { kanji: '香', name: '香車', promotedKanji: '杏', promotedName: '成香' },
  P: { kanji: '歩', name: '歩兵', promotedKanji: 'と', promotedName: 'と金' },
};

export function getPieceKanji(piece: Pick<Piece, 'type' | 'owner' | 'promoted'>): string {
  if (piece.type === 'K') {
    return piece.owner === 'b' ? '玉' : '王';
  }
  const info = PIECE_DISPLAY[piece.type];
  if (piece.promoted && info.promotedKanji) {
    return info.promotedKanji;
  }
  return info.kanji;
}

export function getPieceFullName(piece: Pick<Piece, 'type' | 'owner' | 'promoted'>): string {
  if (piece.type === 'K') {
    return piece.owner === 'b' ? '玉将' : '王将';
  }
  const info = PIECE_DISPLAY[piece.type];
  if (piece.promoted && info.promotedName) {
    return info.promotedName;
  }
  return info.name;
}

export function getPlayerLabel(player: Player): string {
  return player === 'b' ? '先手' : '後手';
}

export type Delta = readonly [dRow: number, dCol: number];

const GOLD_STEPS: readonly Delta[] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, 0],
];

const KING_STEPS: readonly Delta[] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const ORTHOGONAL_DIRS: readonly Delta[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const DIAGONAL_DIRS: readonly Delta[] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export interface MovePattern {
  steps: readonly Delta[];
  slides: readonly Delta[];
}

/**
 * Returns movement vectors in Sente ('b') coordinates (forward = dRow < 0).
 * For Gote ('w'), negate dRow.
 */
export function getSenteMovePattern(type: BasePieceType, promoted: boolean): MovePattern {
  if (promoted) {
    switch (type) {
      case 'P':
      case 'L':
      case 'N':
      case 'S':
        return { steps: GOLD_STEPS, slides: [] };
      case 'B':
        return { steps: ORTHOGONAL_DIRS, slides: DIAGONAL_DIRS };
      case 'R':
        return { steps: DIAGONAL_DIRS, slides: ORTHOGONAL_DIRS };
      case 'G':
      case 'K':
        break;
    }
  }

  switch (type) {
    case 'P':
      return { steps: [[-1, 0]], slides: [] };
    case 'L':
      return { steps: [], slides: [[-1, 0]] };
    case 'N':
      return {
        steps: [
          [-2, -1],
          [-2, 1],
        ],
        slides: [],
      };
    case 'S':
      return {
        steps: [
          [-1, -1],
          [-1, 0],
          [-1, 1],
          [1, -1],
          [1, 1],
        ],
        slides: [],
      };
    case 'G':
      return { steps: GOLD_STEPS, slides: [] };
    case 'B':
      return { steps: [], slides: DIAGONAL_DIRS };
    case 'R':
      return { steps: [], slides: ORTHOGONAL_DIRS };
    case 'K':
      return { steps: KING_STEPS, slides: [] };
  }
}
