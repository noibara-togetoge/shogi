import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  applyMove,
  createInitialState,
  getAllLegalMoves,
  getGameStatus,
  getLegalDropsFor,
  getLegalMovesFrom,
  parseSfen,
  toSfen,
  type BoardMove,
  type GameState,
  type HandPieceType,
  type Move,
  type Player,
  type Position,
} from '../core';
import type { CameraMode, Selection } from '../scene';
import { soundManager } from '../utils/sound';
import { ShogiCanvas, type LegalTarget } from './ShogiCanvas';
import { GameFooter, GameHeader } from './GameHud';
import { PromotionModal } from './PromotionModal';

interface PendingPromotion {
  unpromoted: BoardMove;
  promoted: BoardMove;
}

interface FreePlayScreenProps {
  defaultCameraMode: CameraMode;
  pieceAssist: boolean;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

declare global {
  interface Window {
    __shogiDebug?: {
      loadSfen: (sfen: string) => void;
      getSfen: () => string;
      getState: () => GameState;
      getStatus: () => ReturnType<typeof getGameStatus>;
      getLegalMoves: () => Move[];
      tapSquare: (row: number, col: number) => void;
      tapHand: (owner: Player, pieceType: HandPieceType) => void;
      toggleCamera: () => void;
      reset: () => void;
    };
  }
}

export function FreePlayScreen({
  defaultCameraMode,
  pieceAssist,
  onBackHome,
  onOpenSettings,
}: FreePlayScreenProps) {
  const [gameState, setGameState] = useState<GameState>(() => createInitialState());
  const [selection, setSelection] = useState<Selection>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>(defaultCameraMode);
  const [lastAnimatedMove, setLastAnimatedMove] = useState<Move | null>(null);

  useEffect(() => {
    setCameraMode(defaultCameraMode);
  }, [defaultCameraMode]);

  const status = useMemo(() => getGameStatus(gameState), [gameState]);
  const isFinished = status.kind === 'checkmate' || status.kind === 'stalemate';

  const selectedLegalMoves = useMemo<Move[]>(() => {
    if (!selection || isFinished) return [];
    if (selection.kind === 'board') {
      return getLegalMovesFrom(gameState, selection.pos);
    }
    return getLegalDropsFor(gameState, selection.pieceType);
  }, [gameState, selection, isFinished]);

  const legalTargets = useMemo<LegalTarget[]>(() => {
    const map = new Map<string, LegalTarget>();
    for (const move of selectedLegalMoves) {
      const key = `${move.to.row},${move.to.col}`;
      if (!map.has(key)) {
        const isCapture =
          move.kind === 'move' && gameState.board[move.to.row][move.to.col] !== null;
        map.set(key, { pos: move.to, isCapture });
      }
    }
    return Array.from(map.values());
  }, [selectedLegalMoves, gameState.board]);

  const commitMove = useCallback(
    (move: Move) => {
      const isCapture =
        move.kind === 'move' && gameState.board[move.to.row][move.to.col] !== null;
      const isPromote = move.kind === 'move' && move.promote;
      const next = applyMove(gameState, move);
      const nextStatus = getGameStatus(next);

      soundManager.playMove(isCapture, isPromote);
      if (nextStatus.kind === 'checkmate' || nextStatus.kind === 'stalemate') {
        window.setTimeout(() => soundManager.playSuccess(), 180);
      } else if (nextStatus.kind === 'check') {
        window.setTimeout(() => soundManager.playCheck(), 90);
      }

      setGameState(next);
      setSelection(null);
      setPendingPromotion(null);
      setLastAnimatedMove(move);
    },
    [gameState],
  );

  const handleSquareTap = useCallback(
    (pos: Position) => {
      if (isFinished || pendingPromotion) return;

      if (selection) {
        const matching = selectedLegalMoves.filter(
          (m) => m.to.row === pos.row && m.to.col === pos.col,
        );

        if (
          matching.length === 2 &&
          matching[0].kind === 'move' &&
          matching[1].kind === 'move'
        ) {
          const unpromoted = matching.find(
            (m) => m.kind === 'move' && !m.promote,
          ) as BoardMove;
          const promoted = matching.find(
            (m) => m.kind === 'move' && m.promote,
          ) as BoardMove;
          setPendingPromotion({ unpromoted, promoted });
          return;
        }

        if (matching.length === 1) {
          commitMove(matching[0]);
          return;
        }

        if (
          selection.kind === 'board' &&
          selection.pos.row === pos.row &&
          selection.pos.col === pos.col
        ) {
          setSelection(null);
          setLastAnimatedMove(null);
          return;
        }
      }

      const piece = gameState.board[pos.row]?.[pos.col];
      if (piece && piece.owner === gameState.turn) {
        setSelection({ kind: 'board', pos });
        setLastAnimatedMove(null);
        return;
      }

      setSelection(null);
      setLastAnimatedMove(null);
    },
    [gameState, isFinished, pendingPromotion, selection, selectedLegalMoves, commitMove],
  );

  const handleHandTap = useCallback(
    (owner: Player, pieceType: HandPieceType) => {
      if (isFinished || pendingPromotion) return;

      if (owner !== gameState.turn || gameState.hands[owner][pieceType] <= 0) {
        setSelection(null);
        setLastAnimatedMove(null);
        return;
      }

      if (
        selection?.kind === 'hand' &&
        selection.owner === owner &&
        selection.pieceType === pieceType
      ) {
        setSelection(null);
        setLastAnimatedMove(null);
        return;
      }

      setSelection({ kind: 'hand', owner, pieceType });
      setLastAnimatedMove(null);
    },
    [gameState, isFinished, pendingPromotion, selection],
  );

  const handleBackgroundTap = useCallback(() => {
    if (pendingPromotion) return;
    setSelection(null);
    setLastAnimatedMove(null);
  }, [pendingPromotion]);

  const handleToggleCamera = useCallback(() => {
    setCameraMode((prev) => (prev === '3d' ? '2d' : '3d'));
  }, []);

  const handleReset = useCallback(() => {
    setGameState(createInitialState());
    setSelection(null);
    setPendingPromotion(null);
    setLastAnimatedMove(null);
  }, []);

  useEffect(() => {
    window.__shogiDebug = {
      loadSfen: (sfen: string) => {
        setGameState(parseSfen(sfen));
        setSelection(null);
        setPendingPromotion(null);
        setLastAnimatedMove(null);
      },
      getSfen: () => toSfen(gameState),
      getState: () => gameState,
      getStatus: () => status,
      getLegalMoves: () => getAllLegalMoves(gameState),
      tapSquare: (row: number, col: number) => handleSquareTap({ row, col }),
      tapHand: (owner: Player, pieceType: HandPieceType) => handleHandTap(owner, pieceType),
      toggleCamera: handleToggleCamera,
      reset: handleReset,
    };
    return () => {
      delete window.__shogiDebug;
    };
  }, [gameState, status, handleSquareTap, handleHandTap, handleToggleCamera, handleReset]);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#211914]">
      <GameHeader
        turn={gameState.turn}
        moveNumber={gameState.moveNumber}
        status={status}
        onBackHome={onBackHome}
        onOpenSettings={onOpenSettings}
      />

      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        <ShogiCanvas
          state={gameState}
          selection={selection}
          legalTargets={legalTargets}
          cameraMode={cameraMode}
          pieceAssist={pieceAssist}
          animateMove={lastAnimatedMove}
          onSquareTap={handleSquareTap}
          onHandTap={handleHandTap}
          onBackgroundTap={handleBackgroundTap}
        />

        {isFinished && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center px-4">
            <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-amber-400/50 bg-stone-950/90 px-4 py-2.5 shadow-xl backdrop-blur-md">
              <span className="text-sm font-bold text-amber-200">
                {status.kind === 'checkmate'
                  ? `${status.winner === 'b' ? '先手' : '後手'}の勝利（詰み）`
                  : `${status.winner === 'b' ? '先手' : '後手'}の勝利`}
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950 hover:bg-amber-400 active:scale-95 transition-all"
              >
                もう一局
              </button>
            </div>
          </div>
        )}
      </main>

      <GameFooter
        cameraMode={cameraMode}
        onToggleCamera={handleToggleCamera}
        onReset={handleReset}
      />

      {pendingPromotion && (
        <PromotionModal
          unpromotedMove={pendingPromotion.unpromoted}
          promotedMove={pendingPromotion.promoted}
          onChoose={(move) => commitMove(move)}
          onCancel={() => setPendingPromotion(null)}
        />
      )}
    </div>
  );
}
