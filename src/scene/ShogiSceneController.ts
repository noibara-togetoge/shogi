import * as THREE from 'three';
import {
  BOARD_SIZE,
  HAND_PIECE_ORDER,
  findKing,
  isInCheck,
  type GameState,
  type HandPieceType,
  type Move,
  type Piece,
  type Player,
  type Position,
} from '../core';
import {
  BOARD_THICKNESS,
  BOARD_TOP_Y,
  BOARD_TOTAL_H,
  BOARD_TOTAL_W,
  CELL_H,
  CELL_W,
  HAND_SLOT_SPACING,
  KOMADAI_D,
  KOMADAI_THICKNESS,
  KOMADAI_TOP_Y,
  KOMADAI_W,
  KOMADAI_Z_OFFSET,
  TOTAL_SCENE_HALF_D,
  TOTAL_SCENE_HALF_W,
  boardToWorld,
  handSlotToWorld,
} from './dimensions';
import { PIECE_SCALES, createShogiPieceGeometry } from './pieceGeometry';
import {
  PieceTextureCache,
  createBoardTopTexture,
  createKomadaiTopTexture,
  createWoodSideTexture,
} from './textures';

export type CameraMode = '3d' | '2d';

export type Selection =
  | { kind: 'board'; pos: Position }
  | { kind: 'hand'; owner: Player; pieceType: HandPieceType }
  | null;

export interface GuideHighlight {
  squares?: Position[];
  handPieces?: { owner: Player; pieceType: HandPieceType }[];
}

export interface TapCallbacks {
  onSquareTap: (pos: Position) => void;
  onHandTap: (owner: Player, pieceType: HandPieceType) => void;
  onBackgroundTap: () => void;
}

interface HitTargetData {
  targetKind: 'square' | 'hand';
  row?: number;
  col?: number;
  owner?: Player;
  pieceType?: HandPieceType;
}

interface ActiveMoveAnimation {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTime: number;
  duration: number;
  arcHeight: number;
  isPromotion: boolean;
  promotedPiece?: Piece;
  swappedTexture: boolean;
  baseRotY: number;
}

interface PieceEntry {
  mesh: THREE.Mesh;
  baseY: number;
  baseRotY: number;
  isSelected: boolean;
  hitData: HitTargetData;
}

const CAMERA_PRESETS: Record<
  CameraMode,
  { elevationDeg: number; fov: number; targetZ: number; fillRatio: number }
> = {
  '3d': { elevationDeg: 52, fov: 38, targetZ: 0.12, fillRatio: 0.94 },
  '2d': { elevationDeg: 89, fov: 32, targetZ: 0.0, fillRatio: 0.94 },
};

export class ShogiSceneController {
  private container: HTMLElement;
  private callbacks: TapCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private textureCache: PieceTextureCache;
  private pieceGeometry: THREE.BufferGeometry;
  private pieceSideMaterial: THREE.MeshStandardMaterial;
  private disposableTextures: THREE.Texture[] = [];
  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

  private boardPiecesGroup = new THREE.Group();
  private handPiecesGroup = new THREE.Group();
  private highlightsGroup = new THREE.Group();
  private hitPlanes: THREE.Mesh[] = [];

  private pieceEntries: PieceEntry[] = [];
  private activeAnimation: ActiveMoveAnimation | null = null;
  private checkHighlightMesh: THREE.Mesh | null = null;
  private guideHighlightMeshes: THREE.Mesh[] = [];

  private cameraMode: CameraMode = '3d';
  private perspective: Player = 'b';
  private pieceAssist = false;
  private desiredCamPos = new THREE.Vector3();
  private desiredLookAt = new THREE.Vector3();
  private currentLookAt = new THREE.Vector3();
  private desiredFov = CAMERA_PRESETS['3d'].fov;
  private cameraInitialized = false;

  private raycaster = new THREE.Raycaster();
  private pointerDownPos: { x: number; y: number } | null = null;
  private suppressNextClickUntil = 0;

  private rafId: number | null = null;
  private lastFrameTime = performance.now();
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: TapCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#211914');

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA_PRESETS['3d'].fov,
      width / height,
      0.5,
      120,
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    container.appendChild(this.renderer.domElement);

    this.textureCache = new PieceTextureCache();
    this.pieceGeometry = createShogiPieceGeometry();
    this.disposableGeometries.push(this.pieceGeometry);

    this.pieceSideMaterial = new THREE.MeshStandardMaterial({
      map: this.textureCache.getWoodTexture(),
      roughness: 0.52,
      metalness: 0.04,
    });
    this.disposableMaterials.push(this.pieceSideMaterial);

    this.setupLighting();
    this.buildEnvironment();
    this.buildHitPlanes();

    this.scene.add(this.highlightsGroup);
    this.scene.add(this.boardPiecesGroup);
    this.scene.add(this.handPiecesGroup);

    this.updateCameraTargets(true);

    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handlePointerCancel);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointerdown', this.handleWindowPointerDown, true);
    window.addEventListener('keydown', this.handleWindowKeyDown, true);
    window.addEventListener('click', this.handleWindowClickCapture, true);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.lastFrameTime = performance.now();
    this.animate();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#fff5e4', '#3b281c', 0.92);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2dc', 1.35);
    keyLight.position.set(6, 16, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    const d = 10.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0008;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#ffdfb8', 0.42);
    fillLight.position.set(-7, 9, -6);
    this.scene.add(fillLight);
  }

  private buildEnvironment(): void {
    // Subtle dark tatami/table surface underneath
    const tableGeom = new THREE.PlaneGeometry(60, 60);
    const tableMat = new THREE.MeshStandardMaterial({
      color: '#2a201a',
      roughness: 0.92,
      metalness: 0.02,
    });
    const table = new THREE.Mesh(tableGeom, tableMat);
    table.rotation.x = -Math.PI / 2;
    table.position.y = -BOARD_THICKNESS - 0.01;
    table.receiveShadow = true;
    this.scene.add(table);
    this.disposableGeometries.push(tableGeom);
    this.disposableMaterials.push(tableMat);

    // Shogi Board (将棋盤)
    const boardTopTex = createBoardTopTexture();
    const boardSideTex = createWoodSideTexture('#ba803b', '#87541c', '#d7a25c', 555);
    this.disposableTextures.push(boardTopTex, boardSideTex);

    const boardSideMat = new THREE.MeshStandardMaterial({
      map: boardSideTex,
      roughness: 0.58,
      metalness: 0.04,
    });
    const boardTopMat = new THREE.MeshStandardMaterial({
      map: boardTopTex,
      roughness: 0.48,
      metalness: 0.04,
    });
    const boardBottomMat = new THREE.MeshStandardMaterial({
      color: '#6e451b',
      roughness: 0.8,
    });
    this.disposableMaterials.push(boardSideMat, boardTopMat, boardBottomMat);

    const boardGeom = new THREE.BoxGeometry(
      BOARD_TOTAL_W,
      BOARD_THICKNESS,
      BOARD_TOTAL_H,
    );
    const boardMesh = new THREE.Mesh(boardGeom, [
      boardSideMat,
      boardSideMat,
      boardTopMat,
      boardBottomMat,
      boardSideMat,
      boardSideMat,
    ]);
    boardMesh.position.set(0, BOARD_TOP_Y - BOARD_THICKNESS / 2, 0);
    boardMesh.receiveShadow = true;
    boardMesh.castShadow = true;
    this.scene.add(boardMesh);
    this.disposableGeometries.push(boardGeom);

    // Piece Stands (駒台) — Top (Gote) and Bottom (Sente)
    const komadaiTopTex = createKomadaiTopTexture();
    const komadaiSideTex = createWoodSideTexture('#935d28', '#683d14', '#b87d41', 888);
    this.disposableTextures.push(komadaiTopTex, komadaiSideTex);

    const komadaiTopMat = new THREE.MeshStandardMaterial({
      map: komadaiTopTex,
      roughness: 0.56,
      metalness: 0.04,
    });
    const komadaiSideMat = new THREE.MeshStandardMaterial({
      map: komadaiSideTex,
      roughness: 0.64,
      metalness: 0.04,
    });
    this.disposableMaterials.push(komadaiTopMat, komadaiSideMat);

    const komadaiGeom = new THREE.BoxGeometry(
      KOMADAI_W,
      KOMADAI_THICKNESS,
      KOMADAI_D,
    );
    this.disposableGeometries.push(komadaiGeom);

    const komadaiMaterials = [
      komadaiSideMat,
      komadaiSideMat,
      komadaiTopMat,
      komadaiSideMat,
      komadaiSideMat,
      komadaiSideMat,
    ];

    for (const zSign of [-1, 1]) {
      const stand = new THREE.Mesh(komadaiGeom, komadaiMaterials);
      stand.position.set(
        0,
        KOMADAI_TOP_Y - KOMADAI_THICKNESS / 2,
        zSign * KOMADAI_Z_OFFSET,
      );
      stand.receiveShadow = true;
      stand.castShadow = true;
      this.scene.add(stand);
    }
  }

  private buildHitPlanes(): void {
    const invisibleMat = new THREE.MeshBasicMaterial({
      visible: false,
    });
    this.disposableMaterials.push(invisibleMat);

    const squareGeom = new THREE.PlaneGeometry(CELL_W, CELL_H);
    this.disposableGeometries.push(squareGeom);

    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        const pos = boardToWorld(row, col);
        const mesh = new THREE.Mesh(squareGeom, invisibleMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(pos.x, BOARD_TOP_Y + 0.02, pos.z);
        mesh.userData = {
          targetKind: 'square',
          row,
          col,
        } satisfies HitTargetData;
        this.scene.add(mesh);
        this.hitPlanes.push(mesh);
      }
    }

    const handGeom = new THREE.PlaneGeometry(HAND_SLOT_SPACING * 0.96, KOMADAI_D * 0.96);
    this.disposableGeometries.push(handGeom);

    for (const owner of ['b', 'w'] as const) {
      for (const pieceType of HAND_PIECE_ORDER) {
        const pos = handSlotToWorld(owner, pieceType);
        const mesh = new THREE.Mesh(handGeom, invisibleMat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(pos.x, KOMADAI_TOP_Y + 0.03, pos.z);
        mesh.userData = {
          targetKind: 'hand',
          owner,
          pieceType,
        } satisfies HitTargetData;
        this.scene.add(mesh);
        this.hitPlanes.push(mesh);
      }
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.updateCameraTargets(false);
  }

  public setPerspective(perspective: Player): void {
    if (this.perspective === perspective) return;
    this.perspective = perspective;
    this.updateCameraTargets(false);
  }

  private updateCameraTargets(immediate: boolean): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const aspect = width / height;

    const preset = CAMERA_PRESETS[this.cameraMode];
    const zSign = this.perspective === 'b' ? 1 : -1;
    const elRad = THREE.MathUtils.degToRad(preset.elevationDeg);
    const vFovRad = THREE.MathUtils.degToRad(preset.fov);
    const tanHalfV = Math.tan(vFovRad / 2);
    const tanHalfH = tanHalfV * aspect;

    // Camera basis vectors for elevation `elRad` looking from +Z (Sente) or -Z (Gote)
    const fY = Math.sin(elRad);
    const fZ = Math.cos(elRad);
    const uY = Math.cos(elRad);
    const uZ = -Math.sin(elRad);

    const halfW = TOTAL_SCENE_HALF_W;
    const halfD = TOTAL_SCENE_HALF_D;
    const halfH = 0.58;

    let requiredDist = 10;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = sx * halfW;
          const py = sy * halfH;
          const pz = sz * halfD - preset.targetZ;

          const xProj = Math.abs(px);
          const yProj = Math.abs(py * uY + pz * uZ);
          const zOffset = py * fY + pz * fZ;

          const distForH = zOffset + xProj / (preset.fillRatio * tanHalfH);
          const distForV = zOffset + yProj / (preset.fillRatio * tanHalfV);
          requiredDist = Math.max(requiredDist, distForH, distForV);
        }
      }
    }

    this.desiredLookAt.set(0, -0.08, zSign * preset.targetZ);
    this.desiredCamPos.set(
      0,
      this.desiredLookAt.y + requiredDist * fY,
      this.desiredLookAt.z + zSign * requiredDist * fZ,
    );
    this.desiredFov = preset.fov;

    if (immediate || !this.cameraInitialized) {
      this.camera.fov = this.desiredFov;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.desiredCamPos);
      this.currentLookAt.copy(this.desiredLookAt);
      this.camera.lookAt(this.currentLookAt);
      this.cameraInitialized = true;
    }
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child instanceof THREE.Mesh) {
        if (child.geometry !== this.pieceGeometry) {
          child.geometry.dispose();
        }
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of mats) {
          if (mat !== this.pieceSideMaterial) {
            mat.dispose();
          }
        }
      }
    }
  }

  private createPieceMesh(piece: Piece, showAssist = false): THREE.Mesh {
    const faceTex = this.textureCache.getPieceFaceTexture(piece, showAssist);
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.44,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(this.pieceGeometry, [faceMat, this.pieceSideMaterial]);
    const scale = PIECE_SCALES[piece.type];
    mesh.scale.set(scale, scale, scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  public syncState(
    state: GameState,
    selection: Selection,
    legalTargets: { pos: Position; isCapture: boolean }[],
    animateMove?: Move | null,
    guide?: GuideHighlight | null,
    pieceAssist = false,
  ): void {
    this.pieceAssist = pieceAssist;
    this.clearGroup(this.boardPiecesGroup);
    this.clearGroup(this.handPiecesGroup);
    this.clearGroup(this.highlightsGroup);
    this.pieceEntries = [];
    this.activeAnimation = null;
    this.checkHighlightMesh = null;
    this.guideHighlightMeshes = [];

    // 1. Render board pieces
    for (let row = 0; row < BOARD_SIZE; row++) {
      for (let col = 0; col < BOARD_SIZE; col++) {
        const piece = state.board[row][col];
        if (!piece) continue;

        const isAnimatedDest =
          animateMove !== undefined &&
          animateMove !== null &&
          animateMove.to.row === row &&
          animateMove.to.col === col;

        // If this is a promotion move being animated, start with unpromoted face until apex
        const initialVisualPiece: Piece =
          isAnimatedDest && animateMove.kind === 'move' && animateMove.promote
            ? { ...piece, promoted: false }
            : piece;

        const mesh = this.createPieceMesh(initialVisualPiece, pieceAssist);
        const worldPos = boardToWorld(row, col);
        const baseRotY = piece.owner === 'b' ? 0 : Math.PI;
        mesh.position.set(worldPos.x, worldPos.y, worldPos.z);
        mesh.rotation.y = baseRotY;

        const hitData: HitTargetData = { targetKind: 'square', row, col };
        mesh.userData = hitData;

        const isSelected =
          selection?.kind === 'board' &&
          selection.pos.row === row &&
          selection.pos.col === col;

        this.boardPiecesGroup.add(mesh);
        this.pieceEntries.push({
          mesh,
          baseY: worldPos.y,
          baseRotY,
          isSelected,
          hitData,
        });

        if (isAnimatedDest && animateMove) {
          const startWorld =
            animateMove.kind === 'move'
              ? boardToWorld(animateMove.from.row, animateMove.from.col)
              : handSlotToWorld(animateMove.owner, animateMove.pieceType);

          mesh.position.set(startWorld.x, startWorld.y, startWorld.z);
          this.activeAnimation = {
            mesh,
            startPos: new THREE.Vector3(startWorld.x, startWorld.y, startWorld.z),
            endPos: new THREE.Vector3(worldPos.x, worldPos.y, worldPos.z),
            startTime: performance.now(),
            duration: 240,
            arcHeight: 1.15,
            isPromotion: animateMove.kind === 'move' && animateMove.promote,
            promotedPiece: piece,
            swappedTexture: false,
            baseRotY,
          };
        }
      }
    }

    // 2. Render hand pieces on both komadai
    for (const owner of ['b', 'w'] as const) {
      for (const pieceType of HAND_PIECE_ORDER) {
        const count = state.hands[owner][pieceType];
        if (count <= 0) continue;

        const worldPos = handSlotToWorld(owner, pieceType);
        const baseRotY = owner === 'b' ? 0 : Math.PI;
        const piece: Piece = { type: pieceType, owner, promoted: false };

        const mesh = this.createPieceMesh(piece, pieceAssist);
        mesh.position.set(worldPos.x, worldPos.y, worldPos.z);
        mesh.rotation.y = baseRotY;

        const hitData: HitTargetData = { targetKind: 'hand', owner, pieceType };
        mesh.userData = hitData;

        const isSelected =
          selection?.kind === 'hand' &&
          selection.owner === owner &&
          selection.pieceType === pieceType;

        this.handPiecesGroup.add(mesh);
        this.pieceEntries.push({
          mesh,
          baseY: worldPos.y,
          baseRotY,
          isSelected,
          hitData,
        });

        // If count >= 2, show a crisp count badge at the bottom-right corner of the slot
        if (count >= 2) {
          const badgeTex = this.textureCache.getCountBadgeTexture(count);
          const badgeGeom = new THREE.PlaneGeometry(0.46, 0.46);
          const badgeMat = new THREE.MeshBasicMaterial({
            map: badgeTex,
            transparent: true,
            depthWrite: false,
          });
          const badge = new THREE.Mesh(badgeGeom, badgeMat);
          badge.rotation.set(
            -Math.PI / 2,
            0,
            this.perspective === 'w' ? Math.PI : 0,
          );
          const xSign = this.perspective === 'b' ? 1 : -1;
          badge.position.set(
            worldPos.x + 0.36 * xSign,
            KOMADAI_TOP_Y + 0.28,
            worldPos.z + (owner === 'b' ? 0.36 : -0.36),
          );
          this.handPiecesGroup.add(badge);
        }
      }
    }

    // 3. Render highlights
    this.buildHighlights(state, selection, legalTargets, guide ?? null);
  }

  private addSquareHighlight(
    row: number,
    col: number,
    color: string,
    opacity: number,
    yOffset = 0.006,
    scale = 0.94,
  ): THREE.Mesh {
    const pos = boardToWorld(row, col);
    const geom = new THREE.PlaneGeometry(CELL_W * scale, CELL_H * scale);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, BOARD_TOP_Y + yOffset, pos.z);
    this.highlightsGroup.add(mesh);
    return mesh;
  }

  private addGuideFrame(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
  ): void {
    // Soft translucent cyan fill
    const fillGeom = new THREE.PlaneGeometry(width * 0.92, height * 0.92);
    const fillMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const fillMesh = new THREE.Mesh(fillGeom, fillMat);
    fillMesh.rotation.x = -Math.PI / 2;
    fillMesh.position.set(x, y, z);
    this.highlightsGroup.add(fillMesh);
    this.guideHighlightMeshes.push(fillMesh);

    // Crisp outer border ring built from 4 thin strips
    const thickness = 0.085;
    const outerW = width * 0.96;
    const outerH = height * 0.96;
    const borderMat = new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const strips: [number, number, number, number][] = [
      [0, -outerH / 2 + thickness / 2, outerW, thickness],
      [0, outerH / 2 - thickness / 2, outerW, thickness],
      [-outerW / 2 + thickness / 2, 0, thickness, outerH - thickness * 2],
      [outerW / 2 - thickness / 2, 0, thickness, outerH - thickness * 2],
    ];
    for (const [dx, dz, sw, sh] of strips) {
      const stripGeom = new THREE.PlaneGeometry(sw, sh);
      const stripMesh = new THREE.Mesh(stripGeom, borderMat.clone());
      stripMesh.rotation.x = -Math.PI / 2;
      stripMesh.position.set(x + dx, y + 0.004, z + dz);
      this.highlightsGroup.add(stripMesh);
      this.guideHighlightMeshes.push(stripMesh);
    }
    borderMat.dispose();
  }

  private buildHighlights(
    state: GameState,
    selection: Selection,
    legalTargets: { pos: Position; isCapture: boolean }[],
    guide: GuideHighlight | null,
  ): void {
    // Last move highlight
    if (state.lastMove) {
      if (state.lastMove.kind === 'move') {
        this.addSquareHighlight(
          state.lastMove.from.row,
          state.lastMove.from.col,
          '#f59e0b',
          0.22,
          0.004,
          0.95,
        );
      }
      this.addSquareHighlight(
        state.lastMove.to.row,
        state.lastMove.to.col,
        '#f59e0b',
        0.34,
        0.005,
        0.95,
      );
    }

    // Check highlight on threatened King
    if (isInCheck(state.board, state.turn)) {
      const kingPos = findKing(state.board, state.turn);
      if (kingPos) {
        this.checkHighlightMesh = this.addSquareHighlight(
          kingPos.row,
          kingPos.col,
          '#dc2626',
          0.55,
          0.007,
          0.98,
        );
      }
    }

    // Selection highlight
    if (selection?.kind === 'board') {
      this.addSquareHighlight(
        selection.pos.row,
        selection.pos.col,
        '#fbbf24',
        0.5,
        0.008,
        0.95,
      );
    } else if (selection?.kind === 'hand') {
      const pos = handSlotToWorld(selection.owner, selection.pieceType);
      const geom = new THREE.PlaneGeometry(HAND_SLOT_SPACING * 0.88, KOMADAI_D * 0.82);
      const mat = new THREE.MeshBasicMaterial({
        color: '#fbbf24',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const pad = new THREE.Mesh(geom, mat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(pos.x, KOMADAI_TOP_Y + 0.008, pos.z);
      this.highlightsGroup.add(pad);
    }

    // Legal destination highlights
    for (const target of legalTargets) {
      const color = target.isCapture ? '#f97316' : '#10b981';
      const boost = this.pieceAssist ? 0.14 : 0;
      this.addSquareHighlight(
        target.pos.row,
        target.pos.col,
        color,
        (target.isCapture ? 0.48 : 0.38) + boost,
        0.009,
        this.pieceAssist ? 0.94 : 0.9,
      );

      // Center indicator dot for non-capture moves so legal squares pop cleanly
      if (!target.isCapture) {
        const pos = boardToWorld(target.pos.row, target.pos.col);
        const dotGeom = new THREE.CircleGeometry(this.pieceAssist ? 0.18 : 0.14, 20);
        const dotMat = new THREE.MeshBasicMaterial({
          color: '#d1fae5',
          transparent: true,
          opacity: this.pieceAssist ? 0.94 : 0.82,
          depthWrite: false,
        });
        const dot = new THREE.Mesh(dotGeom, dotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(pos.x, BOARD_TOP_Y + 0.012, pos.z);
        this.highlightsGroup.add(dot);
      }
    }

    // Tutorial guided highlights (pulsing sky-cyan frames)
    if (guide?.squares) {
      for (const sq of guide.squares) {
        const pos = boardToWorld(sq.row, sq.col);
        this.addGuideFrame(pos.x, BOARD_TOP_Y + 0.013, pos.z, CELL_W, CELL_H);
      }
    }
    if (guide?.handPieces) {
      for (const hp of guide.handPieces) {
        const pos = handSlotToWorld(hp.owner, hp.pieceType);
        this.addGuideFrame(
          pos.x,
          KOMADAI_TOP_Y + 0.012,
          pos.z,
          HAND_SLOT_SPACING * 0.9,
          KOMADAI_D * 0.86,
        );
      }
    }
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWindowPointerDown = (): void => {
    this.suppressNextClickUntil = 0;
  };

  private handleWindowKeyDown = (): void => {
    this.suppressNextClickUntil = 0;
  };

  private handleWindowClickCapture = (e: MouseEvent): void => {
    if (this.suppressNextClickUntil === 0) return;
    const shouldSuppress = performance.now() <= this.suppressNextClickUntil;
    this.suppressNextClickUntil = 0;
    if (shouldSuppress) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!e.isPrimary) return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerCancel = (): void => {
    this.pointerDownPos = null;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!e.isPrimary || !this.pointerDownPos) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    this.pointerDownPos = null;

    // Treat as a tap only if finger/mouse barely moved
    if (Math.hypot(dx, dy) > 14) return;

    // Prevent the trailing compatibility click event from firing on overlays
    // (such as PromotionModal) that mount synchronously in response to this tap.
    this.suppressNextClickUntil = performance.now() + 500;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );

    this.raycaster.setFromCamera(ndc, this.camera);

    const targets: THREE.Object3D[] = [
      ...this.pieceEntries.map((entry) => entry.mesh),
      ...this.hitPlanes,
    ];
    const hits = this.raycaster.intersectObjects(targets, false);

    if (hits.length === 0) {
      this.callbacks.onBackgroundTap();
      return;
    }

    const data = hits[0].object.userData as HitTargetData | undefined;
    if (!data) {
      this.callbacks.onBackgroundTap();
      return;
    }

    if (data.targetKind === 'square' && data.row !== undefined && data.col !== undefined) {
      this.callbacks.onSquareTap({ row: data.row, col: data.col });
    } else if (data.targetKind === 'hand' && data.owner && data.pieceType) {
      this.callbacks.onHandTap(data.owner, data.pieceType);
    } else {
      this.callbacks.onBackgroundTap();
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.updateCameraTargets(true);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;

    // 1. Smooth camera interpolation (3D <-> 2D)
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camera.position.lerp(this.desiredCamPos, camLerp);
    this.currentLookAt.lerp(this.desiredLookAt, camLerp);

    if (Math.abs(this.camera.fov - this.desiredFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.desiredFov, camLerp);
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.currentLookAt);

    // 2. Smooth lift & glow for selected piece
    const selectLerp = 1 - Math.exp(-14 * dt);
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);

    for (const entry of this.pieceEntries) {
      if (this.activeAnimation && this.activeAnimation.mesh === entry.mesh) {
        continue;
      }

      const targetY = entry.isSelected ? entry.baseY + 0.26 + pulse * 0.04 : entry.baseY;
      const targetRotX = entry.isSelected ? -0.1 : 0;

      entry.mesh.position.y = THREE.MathUtils.lerp(entry.mesh.position.y, targetY, selectLerp);
      entry.mesh.rotation.x = THREE.MathUtils.lerp(entry.mesh.rotation.x, targetRotX, selectLerp);

      const mats = entry.mesh.material;
      if (Array.isArray(mats) && mats[0] instanceof THREE.MeshStandardMaterial) {
        const emissiveIntensity = entry.isSelected ? 0.3 + pulse * 0.15 : 0;
        mats[0].emissive.setHex(entry.isSelected ? 0x996515 : 0x000000);
        mats[0].emissiveIntensity = emissiveIntensity;
      }
    }

    // 3. Parabolic move animation
    if (this.activeAnimation) {
      const anim = this.activeAnimation;
      const rawT = Math.min((now - anim.startTime) / anim.duration, 1);
      // Ease-out cubic for horizontal slide
      const easeT = 1 - Math.pow(1 - rawT, 3);

      anim.mesh.position.lerpVectors(anim.startPos, anim.endPos, easeT);
      anim.mesh.position.y += Math.sin(rawT * Math.PI) * anim.arcHeight;

      if (anim.isPromotion) {
        // Flip cleanly around Z axis in mid-air and swap face texture at apex
        if (rawT >= 0.5 && !anim.swappedTexture && anim.promotedPiece) {
          anim.swappedTexture = true;
          const mats = anim.mesh.material;
          if (Array.isArray(mats) && mats[0] instanceof THREE.MeshStandardMaterial) {
            mats[0].map = this.textureCache.getPieceFaceTexture(
              anim.promotedPiece,
              this.pieceAssist,
            );
            mats[0].needsUpdate = true;
          }
        }
        anim.mesh.rotation.z = Math.sin(rawT * Math.PI) * 0.45;
      }

      if (rawT >= 1) {
        anim.mesh.position.copy(anim.endPos);
        anim.mesh.rotation.set(0, anim.baseRotY, 0);
        this.activeAnimation = null;
      }
    }

    // 4. Subtle pulse on check warning highlight
    if (this.checkHighlightMesh) {
      const mat = this.checkHighlightMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.48 + 0.18 * Math.sin(now * 0.008);
    }

    // 5. Gentle pulse on tutorial guide highlights
    if (this.guideHighlightMeshes.length > 0) {
      const guidePulse = 0.5 + 0.5 * Math.sin(now * 0.0055);
      for (let i = 0; i < this.guideHighlightMeshes.length; i++) {
        const mesh = this.guideHighlightMeshes[i];
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const isFill = i % 5 === 0;
        mat.opacity = isFill
          ? 0.18 + guidePulse * 0.2
          : 0.65 + guidePulse * 0.32;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handlePointerCancel);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('pointerdown', this.handleWindowPointerDown, true);
    window.removeEventListener('keydown', this.handleWindowKeyDown, true);
    window.removeEventListener('click', this.handleWindowClickCapture, true);

    this.clearGroup(this.boardPiecesGroup);
    this.clearGroup(this.handPiecesGroup);
    this.clearGroup(this.highlightsGroup);

    for (const tex of this.disposableTextures) tex.dispose();
    for (const geom of this.disposableGeometries) geom.dispose();
    for (const mat of this.disposableMaterials) mat.dispose();
    this.textureCache.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
