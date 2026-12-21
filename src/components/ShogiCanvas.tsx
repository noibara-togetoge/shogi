import { useEffect, useRef } from 'react';
import type { GameState, HandPieceType, Move, Player, Position } from '../core';
import {
  ShogiSceneController,
  type CameraMode,
  type GuideHighlight,
  type Selection,
} from '../scene';

export interface LegalTarget {
  pos: Position;
  isCapture: boolean;
}

interface ShogiCanvasProps {
  state: GameState;
  selection: Selection;
  legalTargets: LegalTarget[];
  cameraMode: CameraMode;
  perspective?: Player;
  pieceAssist?: boolean;
  animateMove: Move | null;
  guide?: GuideHighlight | null;
  onSquareTap: (pos: Position) => void;
  onHandTap: (owner: Player, pieceType: HandPieceType) => void;
  onBackgroundTap: () => void;
}

export function ShogiCanvas({
  state,
  selection,
  legalTargets,
  cameraMode,
  perspective = 'b',
  pieceAssist = false,
  animateMove,
  guide = null,
  onSquareTap,
  onHandTap,
  onBackgroundTap,
}: ShogiCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ShogiSceneController | null>(null);

  const callbacksRef = useRef({ onSquareTap, onHandTap, onBackgroundTap });
  callbacksRef.current = { onSquareTap, onHandTap, onBackgroundTap };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const controller = new ShogiSceneController(el, {
      onSquareTap: (pos) => callbacksRef.current.onSquareTap(pos),
      onHandTap: (owner, pieceType) => callbacksRef.current.onHandTap(owner, pieceType),
      onBackgroundTap: () => callbacksRef.current.onBackgroundTap(),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    controllerRef.current?.setPerspective(perspective);
  }, [perspective]);

  useEffect(() => {
    controllerRef.current?.syncState(
      state,
      selection,
      legalTargets,
      animateMove,
      guide,
      pieceAssist,
    );
  }, [state, selection, legalTargets, animateMove, guide, pieceAssist, perspective]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full touch-none cursor-pointer"
      aria-label="3D将棋盤"
    />
  );
}
