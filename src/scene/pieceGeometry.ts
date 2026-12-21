import * as THREE from 'three';
import type { BasePieceType } from '../core';

export const PIECE_SCALES: Record<BasePieceType, number> = {
  K: 1.0,
  R: 0.96,
  B: 0.96,
  G: 0.92,
  S: 0.92,
  N: 0.87,
  L: 0.86,
  P: 0.81,
};

const BASE_PIECE_W = 0.82;
const BASE_PIECE_L = 0.92;
const BASE_PIECE_THICKNESS = 0.22;

/**
 * Creates a tapered, beveled pentagonal Shogi piece geometry (将棋駒).
 * Local axes after orientation:
 *   +X = right
 *   +Y = up (resting on y = 0)
 *   -Z = pointed tip (Sente forward direction)
 * Material groups:
 *   0 = front/back caps (kanji face on top)
 *   1 = side/bevel walls (plain wood)
 */
export function createShogiPieceGeometry(): THREE.BufferGeometry {
  const halfW = BASE_PIECE_W / 2;
  const halfL = BASE_PIECE_L / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-halfW * 0.94, -halfL);
  shape.lineTo(halfW * 0.94, -halfL);
  shape.lineTo(halfW * 0.78, halfL * 0.42);
  shape.lineTo(0, halfL);
  shape.lineTo(-halfW * 0.78, halfL * 0.42);
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: BASE_PIECE_THICKNESS,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    curveSegments: 1,
  };

  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);

  // Normalize UVs on the front/back caps so the canvas kanji texture fits cleanly
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;

  // Apply gentle wedge taper (thicker at bottom y = -halfL, thinner at tip y = +halfL)
  // while keeping the bottom flat on z = 0 before rotation.
  let minZ = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z < minZ) minZ = z;
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i) - minZ;

    // t = 0 at base (-halfL), t = 1 at pointed tip (+halfL)
    const t = THREE.MathUtils.clamp((y + halfL) / BASE_PIECE_L, 0, 1);
    const taper = 1.0 - t * 0.32;
    const taperedZ = z * taper;

    pos.setZ(i, taperedZ);

    // Map UV cleanly for cap faces (u across width, v from base to tip)
    const u = THREE.MathUtils.clamp(x / BASE_PIECE_W + 0.5, 0, 1);
    const v = THREE.MathUtils.clamp(y / BASE_PIECE_L + 0.5, 0, 1);
    uv.setXY(i, u, v);
  }

  // Rotate so extruded +Z becomes +Y (up), and shape +Y (tip) becomes -Z (forward)
  geom.rotateX(-Math.PI / 2);

  // Ensure bottom sits exactly on y = 0
  geom.computeBoundingBox();
  if (geom.boundingBox) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
  }

  geom.computeVertexNormals();
  return geom;
}
