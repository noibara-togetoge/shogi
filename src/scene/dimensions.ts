import { BOARD_SIZE, HAND_PIECE_ORDER, type HandPieceType, type Player } from '../core';

export const CELL_W = 1.0;
export const CELL_H = 1.09;

export const BOARD_INNER_W = BOARD_SIZE * CELL_W; // 9.0
export const BOARD_INNER_H = BOARD_SIZE * CELL_H; // 9.81

export const BOARD_MARGIN_X = 0.44;
export const BOARD_MARGIN_Z = 0.46;

export const BOARD_TOTAL_W = BOARD_INNER_W + BOARD_MARGIN_X * 2; // 9.88
export const BOARD_TOTAL_H = BOARD_INNER_H + BOARD_MARGIN_Z * 2; // 10.73
export const BOARD_THICKNESS = 0.72;
export const BOARD_TOP_Y = 0;

export const KOMADAI_GAP = 0.42;
export const KOMADAI_W = BOARD_TOTAL_W; // 9.88
export const KOMADAI_D = 1.48;
export const KOMADAI_THICKNESS = 0.44;
export const KOMADAI_TOP_Y = -0.14;

export const KOMADAI_Z_OFFSET =
  BOARD_TOTAL_H / 2 + KOMADAI_GAP + KOMADAI_D / 2; // 6.525

export const HAND_SLOT_SPACING = 1.28;

export const TOTAL_SCENE_HALF_W = BOARD_TOTAL_W / 2 + 0.15;
export const TOTAL_SCENE_HALF_D = KOMADAI_Z_OFFSET + KOMADAI_D / 2 + 0.15;

export function boardToWorld(row: number, col: number): { x: number; y: number; z: number } {
  return {
    x: (col - 4) * CELL_W,
    y: BOARD_TOP_Y,
    z: (row - 4) * CELL_H,
  };
}

export function handSlotToWorld(
  owner: Player,
  pieceType: HandPieceType,
): { x: number; y: number; z: number } {
  const index = HAND_PIECE_ORDER.indexOf(pieceType);
  const slotX = (index - (HAND_PIECE_ORDER.length - 1) / 2) * HAND_SLOT_SPACING;
  const z = owner === 'b' ? KOMADAI_Z_OFFSET : -KOMADAI_Z_OFFSET;
  return {
    x: slotX,
    y: KOMADAI_TOP_Y,
    z,
  };
}
