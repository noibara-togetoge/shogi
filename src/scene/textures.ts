import * as THREE from 'three';
import { BOARD_SIZE, getPieceKanji, getSenteMovePattern, type Piece } from '../core';
import {
  BOARD_INNER_H,
  BOARD_INNER_W,
  BOARD_MARGIN_X,
  BOARD_MARGIN_Z,
  BOARD_TOTAL_H,
  BOARD_TOTAL_W,
} from './dimensions';

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawWoodGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: {
    baseColor: string;
    grainDark: string;
    grainLight: string;
    vertical: boolean;
    seed: number;
    lineCount: number;
  },
): void {
  const { baseColor, grainDark, grainLight, vertical, seed, lineCount } = options;
  const rand = seededRandom(seed);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, width, height);

  // Soft warm tonal bands
  const grad = vertical
    ? ctx.createLinearGradient(0, 0, width, 0)
    : ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(255, 240, 200, 0.12)');
  grad.addColorStop(0.35, 'rgba(130, 75, 20, 0.08)');
  grad.addColorStop(0.68, 'rgba(255, 235, 185, 0.10)');
  grad.addColorStop(1, 'rgba(110, 60, 15, 0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Organic wood fibers
  for (let i = 0; i < lineCount; i++) {
    const isLight = rand() > 0.55;
    ctx.strokeStyle = isLight ? grainLight : grainDark;
    ctx.globalAlpha = 0.06 + rand() * 0.14;
    ctx.lineWidth = 0.8 + rand() * 2.4;

    ctx.beginPath();
    if (vertical) {
      const baseX = rand() * width;
      const freq = 0.004 + rand() * 0.008;
      const amp = 2 + rand() * 8;
      const phase = rand() * Math.PI * 2;
      ctx.moveTo(baseX, 0);
      for (let y = 0; y <= height; y += 24) {
        const x = baseX + Math.sin(y * freq + phase) * amp;
        ctx.lineTo(x, y);
      }
    } else {
      const baseY = rand() * height;
      const freq = 0.004 + rand() * 0.008;
      const amp = 2 + rand() * 7;
      const phase = rand() * Math.PI * 2;
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= width; x += 24) {
        const y = baseY + Math.sin(x * freq + phase) * amp;
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

const RANK_KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function createBoardTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1112;
  const ctx = canvas.getContext('2d')!;

  drawWoodGrain(ctx, canvas.width, canvas.height, {
    baseColor: '#d9a45b',
    grainDark: '#9e6625',
    grainLight: '#f3d192',
    vertical: true,
    seed: 1024,
    lineCount: 160,
  });

  // Subtle vignette around board edge
  const edgeGrad = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.width * 0.34,
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.width * 0.72,
  );
  edgeGrad.addColorStop(0, 'rgba(255, 245, 215, 0.06)');
  edgeGrad.addColorStop(1, 'rgba(70, 38, 10, 0.16)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const marginX = (BOARD_MARGIN_X / BOARD_TOTAL_W) * canvas.width;
  const marginZ = (BOARD_MARGIN_Z / BOARD_TOTAL_H) * canvas.height;
  const innerW = (BOARD_INNER_W / BOARD_TOTAL_W) * canvas.width;
  const innerH = (BOARD_INNER_H / BOARD_TOTAL_H) * canvas.height;
  const cellW = innerW / BOARD_SIZE;
  const cellH = innerH / BOARD_SIZE;

  // Grid lines
  ctx.strokeStyle = '#23160c';
  ctx.lineWidth = 2.6;

  for (let i = 0; i <= BOARD_SIZE; i++) {
    const x = marginX + i * cellW;
    ctx.beginPath();
    ctx.moveTo(x, marginZ);
    ctx.lineTo(x, marginZ + innerH);
    ctx.stroke();

    const y = marginZ + i * cellH;
    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(marginX + innerW, y);
    ctx.stroke();
  }

  // Outer grid border slightly bolder
  ctx.lineWidth = 4.2;
  ctx.strokeRect(marginX, marginZ, innerW, innerH);

  // 4 Star points (星)
  ctx.fillStyle = '#1e130a';
  const starCoords = [
    [3, 3],
    [6, 3],
    [3, 6],
    [6, 6],
  ];
  for (const [col, row] of starCoords) {
    const sx = marginX + col * cellW;
    const sy = marginZ + row * cellH;
    ctx.beginPath();
    ctx.arc(sx, sy, 6.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle coordinate markers (9..1 along top, 一..九 along right)
  ctx.fillStyle = 'rgba(42, 24, 10, 0.72)';
  ctx.font = '600 22px "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let col = 0; col < BOARD_SIZE; col++) {
    const label = String(BOARD_SIZE - col);
    const x = marginX + (col + 0.5) * cellW;
    ctx.fillText(label, x, marginZ * 0.52);
  }

  for (let row = 0; row < BOARD_SIZE; row++) {
    const label = RANK_KANJI[row];
    const y = marginZ + (row + 0.5) * cellH;
    ctx.fillText(label, marginX + innerW + marginX * 0.5, y);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

export function createWoodSideTexture(
  baseColor: string,
  grainDark: string,
  grainLight: string,
  seed: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  drawWoodGrain(ctx, canvas.width, canvas.height, {
    baseColor,
    grainDark,
    grainLight,
    vertical: false,
    seed,
    lineCount: 90,
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export function createKomadaiTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  drawWoodGrain(ctx, canvas.width, canvas.height, {
    baseColor: '#b97e42',
    grainDark: '#7d4c1c',
    grainLight: '#d8a66a',
    vertical: false,
    seed: 2048,
    lineCount: 95,
  });

  // Subtle decorative inset line
  ctx.strokeStyle = 'rgba(55, 28, 10, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 12, canvas.width - 28, canvas.height - 24);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export class PieceTextureCache {
  private faceCache = new Map<string, THREE.CanvasTexture>();
  private badgeCache = new Map<number, THREE.CanvasTexture>();
  private pieceWoodTexture: THREE.CanvasTexture;

  constructor() {
    this.pieceWoodTexture = createWoodSideTexture('#e4c282', '#bd924c', '#f5dca8', 777);
  }

  getWoodTexture(): THREE.CanvasTexture {
    return this.pieceWoodTexture;
  }

  getPieceFaceTexture(
    piece: Pick<Piece, 'type' | 'owner' | 'promoted'>,
    showAssist = false,
  ): THREE.CanvasTexture {
    const key = `${piece.type}_${piece.owner}_${piece.promoted ? '1' : '0'}_${showAssist ? 'a' : 'n'}`;
    const existing = this.faceCache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Warm Japanese Tsuge (boxwood) grain
    drawWoodGrain(ctx, 256, 256, {
      baseColor: '#edd095',
      grainDark: '#c79f59',
      grainLight: '#f9e6ba',
      vertical: true,
      seed: 311 + key.charCodeAt(0) * 13,
      lineCount: 55,
    });

    // Subtle warm center sheen
    const sheen = ctx.createRadialGradient(128, 134, 12, 128, 134, 125);
    sheen.addColorStop(0, 'rgba(255, 248, 226, 0.22)');
    sheen.addColorStop(1, 'rgba(130, 82, 24, 0.14)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 256);

    const kanji = getPieceKanji(piece);
    const isPromoted = piece.promoted;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = showAssist
      ? '900 116px "Hiragino Mincho ProN", "Yu Mincho", "BIZ UDMincho", "MS PMincho", "Hiragino Kaku Gothic ProN", serif'
      : '900 132px "Hiragino Mincho ProN", "Yu Mincho", "BIZ UDMincho", "MS PMincho", "Hiragino Kaku Gothic ProN", serif';

    // Subtle carved highlight
    ctx.fillStyle = 'rgba(255, 245, 220, 0.55)';
    ctx.fillText(kanji, 129, 147);

    // Main sumi-black or crimson-red ink
    ctx.fillStyle = isPromoted ? '#c41c1c' : '#1b120b';
    ctx.fillText(kanji, 128, 145);

    // Beginner piece-movement assist dots around the piece perimeter
    if (showAssist) {
      const pattern = getSenteMovePattern(piece.type, piece.promoted);
      const cx = 128;
      const cy = 142;

      const drawDot = (dx: number, dy: number, isSlide: boolean, isKnight = false) => {
        const dist = isKnight ? 92 : 84;
        const angle = Math.atan2(dy, dx);
        const px = cx + Math.cos(angle) * dist;
        const py = cy + Math.sin(angle) * (dy < 0 ? dist * 0.98 : dist * 0.88);

        ctx.save();
        ctx.translate(px, py);
        if (isSlide) {
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(12, 0);
          ctx.lineTo(-7, -8);
          ctx.lineTo(-4, 0);
          ctx.lineTo(-7, 8);
          ctx.closePath();
          ctx.fillStyle = isPromoted ? '#dc2626' : '#0284c7';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, isKnight ? 8.5 : 7.5, 0, Math.PI * 2);
          ctx.fillStyle = isKnight ? '#d97706' : isPromoted ? '#dc2626' : '#059669';
          ctx.fill();
          ctx.lineWidth = 2.2;
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.stroke();
        }
        ctx.restore();
      };

      for (const [dRow, dCol] of pattern.steps) {
        const isKnight = Math.abs(dRow) === 2;
        drawDot(dCol, dRow, false, isKnight);
      }
      for (const [dRow, dCol] of pattern.slides) {
        drawDot(dCol, dRow, true, false);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;

    this.faceCache.set(key, texture);
    return texture;
  }

  getCountBadgeTexture(count: number): THREE.CanvasTexture {
    const existing = this.badgeCache.get(count);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 128, 128);

    // Dark amber-brown pill circle with golden border
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 20, 14, 0.92)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#f59e0b';
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font =
      '800 54px "Hiragino Kaku Gothic ProN", "Yu Gothic UI", system-ui, sans-serif';
    ctx.fillText(`×${count}`, 64, 66);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    this.badgeCache.set(count, texture);
    return texture;
  }

  dispose(): void {
    this.pieceWoodTexture.dispose();
    for (const tex of this.faceCache.values()) {
      tex.dispose();
    }
    for (const tex of this.badgeCache.values()) {
      tex.dispose();
    }
    this.faceCache.clear();
    this.badgeCache.clear();
  }
}
