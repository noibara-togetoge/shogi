import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyMove,
  findMoveByUsi,
  getAllLegalMoves,
  getGameStatus,
  getLegalDropsFor,
  getLegalMovesFrom,
  isInCheck,
  moveToUsi,
  parseSfen,
  type BoardMove,
  type GameState,
  type HandPieceType,
  type Move,
  type Player,
  type Position,
} from '../core';
import { TSUME_DIFFICULTY_META, type TsumeProblem } from '../data/tsume';
import type { CameraMode, Selection } from '../scene';
import { soundManager } from '../utils/sound';
import { ShogiCanvas, type LegalTarget } from './ShogiCanvas';
import { PromotionModal } from './PromotionModal';
import { ConfettiBurst } from './ConfettiBurst';

interface PendingPromotion {
  unpromoted: BoardMove;
  promoted: BoardMove;
}

interface TsumePlayScreenProps {
  problem: TsumeProblem;
  problemNumber: number;
  nextProblem: TsumeProblem | null;
  defaultCameraMode: CameraMode;
  pieceAssist: boolean;
  onMarkSolved: (problemId: string) => void;
  onSelectProblem: (problemId: string) => void;
  onBackToList: () => void;
  onOpenSettings: () => void;
}

export function TsumePlayScreen({
  problem,
  problemNumber,
  nextProblem,
  defaultCameraMode,
  pieceAssist,
  onMarkSolved,
  onSelectProblem,
  onBackToList,
  onOpenSettings,
}: TsumePlayScreenProps) {
  const [gameState, setGameState] = useState<GameState>(() => parseSfen(problem.sfen));
  const [plyIndex, setPlyIndex] = useState<number>(0);
  const [selection, setSelection] = useState<Selection>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [lastAnimatedMove, setLastAnimatedMove] = useState<Move | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>(defaultCameraMode);

  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'info'; text: string } | null>(
    null,
  );
  const [isLocked, setIsLocked] = useState(false);
  const [isShowingAnswer, setIsShowingAnswer] = useState(false);
  const [isCleared, setIsCleared] = useState(false);

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const resetProblem = useCallback(() => {
    clearTimers();
    setGameState(parseSfen(problem.sfen));
    setPlyIndex(0);
    setSelection(null);
    setPendingPromotion(null);
    setLastAnimatedMove(null);
    setShowHint(false);
    setFeedback(null);
    setIsLocked(false);
    setIsShowingAnswer(false);
    setIsCleared(false);
  }, [clearTimers, problem.sfen]);

  useEffect(() => {
    resetProblem();
  }, [problem.id, resetProblem]);

  useEffect(() => {
    setCameraMode(defaultCameraMode);
  }, [defaultCameraMode]);

  useEffect(() => clearTimers, [clearTimers]);

  const canInteract =
    !isLocked && !isCleared && !isShowingAnswer && gameState.turn === 'b';

  const selectedLegalMoves = useMemo<Move[]>(() => {
    if (!selection || !canInteract) return [];
    if (selection.kind === 'board') {
      return getLegalMovesFrom(gameState, selection.pos);
    }
    return getLegalDropsFor(gameState, selection.pieceType);
  }, [gameState, selection, canInteract]);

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

  const handlePlayerMove = useCallback(
    (move: Move) => {
      const prevState = gameState;
      const isCapture =
        move.kind === 'move' && prevState.board[move.to.row][move.to.col] !== null;
      const isPromote = move.kind === 'move' && move.promote;
      const nextState = applyMove(prevState, move);
      const status = getGameStatus(nextState);
      const usi = moveToUsi(move);

      setGameState(nextState);
      setSelection(null);
      setPendingPromotion(null);
      setLastAnimatedMove(move);

      // 1. Any legal move that delivers immediate checkmate is accepted as a valid solution!
      if (status.kind === 'checkmate') {
        soundManager.playMove(isCapture, isPromote);
        schedule(() => soundManager.playSuccess(), 180);
        setFeedback(null);
        setIsCleared(true);
        onMarkSolved(problem.id);
        return;
      }

      // 2. Non-check move -> immediately notify and rollback
      if (!isInCheck(nextState.board, 'w')) {
        soundManager.playError();
        setFeedback({
          kind: 'error',
          text: '王手になっていません！玉を狙う手を指しましょう。',
        });
        setIsLocked(true);
        schedule(() => {
          setGameState(prevState);
          setLastAnimatedMove(null);
          setIsLocked(false);
        }, 700);
        return;
      }

      // 3. Check if move matches official solution (or promote/unpromote equivalent with same defender reply)
      const expectedUsi = problem.solution[plyIndex];
      const nextDefenderUsi = problem.solution[plyIndex + 1];
      const stripPlus = (s: string) => s.replace(/\+$/, '');
      const isSameLine =
        usi === expectedUsi ||
        (expectedUsi !== undefined &&
          stripPlus(usi) === stripPlus(expectedUsi) &&
          nextDefenderUsi !== undefined &&
          findMoveByUsi(nextState, nextDefenderUsi) !== null);

      if (isSameLine && nextDefenderUsi) {
        soundManager.playMove(isCapture, isPromote);
        setFeedback({ kind: 'info', text: 'ナイス王手！玉方が応手します…' });
        setIsLocked(true);

        schedule(() => {
          const defMove = findMoveByUsi(nextState, nextDefenderUsi);
          if (defMove) {
            const defCapture =
              defMove.kind === 'move' &&
              nextState.board[defMove.to.row][defMove.to.col] !== null;
            const afterDef = applyMove(nextState, defMove);
            soundManager.playMove(defCapture, defMove.kind === 'move' && defMove.promote);
            setGameState(afterDef);
            setLastAnimatedMove(defMove);
            setPlyIndex((p) => p + 2);
          }
          setFeedback(null);
          setIsLocked(false);
        }, 420);
        return;
      }

      // 4. Wrong check -> briefly show defender escaping, then auto-rollback
      soundManager.playMove(isCapture, isPromote);
      setIsLocked(true);
      const escapeMoves = getAllLegalMoves(nextState);
      if (escapeMoves.length > 0) {
        schedule(() => {
          const escape = escapeMoves[0];
          const afterEscape = applyMove(nextState, escape);
          soundManager.playError();
          setGameState(afterEscape);
          setLastAnimatedMove(escape);
          setFeedback({
            kind: 'error',
            text: '惜しい！玉に逃げられました（不正解）',
          });

          schedule(() => {
            setGameState(prevState);
            setLastAnimatedMove(null);
            setIsLocked(false);
          }, 760);
        }, 320);
      } else {
        soundManager.playError();
        setFeedback({
          kind: 'error',
          text: '惜しい！玉に逃げられました（不正解）',
        });
        schedule(() => {
          setGameState(prevState);
          setLastAnimatedMove(null);
          setIsLocked(false);
        }, 720);
      }
    },
    [gameState, plyIndex, problem.id, problem.solution, schedule, onMarkSolved],
  );

  const handleShowAnswer = useCallback(() => {
    clearTimers();
    const initial = parseSfen(problem.sfen);
    setGameState(initial);
    setPlyIndex(0);
    setSelection(null);
    setPendingPromotion(null);
    setLastAnimatedMove(null);
    setIsCleared(false);
    setIsLocked(true);
    setIsShowingAnswer(true);
    setFeedback({ kind: 'info', text: '正解手順を再生しています…' });

    let stateCursor = initial;
    problem.solution.forEach((usi, idx) => {
      schedule(() => {
        const mv = findMoveByUsi(stateCursor, usi);
        if (!mv) return;
        const cap =
          mv.kind === 'move' && stateCursor.board[mv.to.row][mv.to.col] !== null;
        stateCursor = applyMove(stateCursor, mv);
        soundManager.playMove(cap, mv.kind === 'move' && mv.promote);
        setGameState(stateCursor);
        setLastAnimatedMove(mv);
        setPlyIndex(idx + 1);

        if (idx === problem.solution.length - 1) {
          setFeedback({
            kind: 'info',
            text: `正解手順の再生完了！「やり直す」で自力クリアに挑戦してみましょう。`,
          });
          setIsShowingAnswer(false);
        }
      }, 650 * (idx + 1));
    });
  }, [clearTimers, problem.sfen, problem.solution, schedule]);

  const handleSquareTap = useCallback(
    (pos: Position) => {
      if (!canInteract || pendingPromotion) return;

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
          handlePlayerMove(matching[0]);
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
      if (piece && piece.owner === 'b') {
        setSelection({ kind: 'board', pos });
        setLastAnimatedMove(null);
        return;
      }

      setSelection(null);
      setLastAnimatedMove(null);
    },
    [
      canInteract,
      pendingPromotion,
      selection,
      selectedLegalMoves,
      gameState.board,
      handlePlayerMove,
    ],
  );

  const handleHandTap = useCallback(
    (owner: Player, pieceType: HandPieceType) => {
      if (!canInteract || pendingPromotion) return;

      if (owner !== 'b' || gameState.hands[owner][pieceType] <= 0) {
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
    [canInteract, pendingPromotion, gameState.hands, selection],
  );

  const handleBackgroundTap = useCallback(() => {
    if (pendingPromotion) return;
    setSelection(null);
    setLastAnimatedMove(null);
  }, [pendingPromotion]);

  const remainingMoves = Math.max(0, problem.movesToMate - plyIndex);
  const diffMeta = TSUME_DIFFICULTY_META[problem.difficulty];

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#211914] text-stone-100">
      {/* Header */}
      <header className="z-10 flex shrink-0 items-center justify-between gap-2 border-b border-amber-900/40 bg-stone-950/90 px-3 py-2 backdrop-blur-md sm:px-5">
        <button
          type="button"
          onClick={onBackToList}
          className="inline-flex items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-800 active:scale-95 transition-all"
        >
          <span aria-hidden="true">←</span>
          <span>一覧</span>
        </button>

        <div className="flex min-w-0 flex-col items-center">
          <div className="flex items-center gap-1.5">
            <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
              {diffMeta.shortLabel}・第{problemNumber}問
            </span>
            <span className="rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-extrabold text-rose-200 tabular-nums">
              残り{remainingMoves}手
            </span>
          </div>
          <h1 className="mt-0.5 truncate text-xs font-extrabold text-amber-100 sm:text-sm">
            {problem.title}
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCameraMode((m) => (m === '3d' ? '2d' : '3d'))}
            className="inline-flex items-center gap-1 rounded-xl border border-amber-700/50 bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-amber-100 hover:bg-stone-800 active:scale-95 transition-all"
            title="視点切替"
          >
            <span aria-hidden="true">{cameraMode === '3d' ? '📐' : '⬆️'}</span>
            <span className="hidden sm:inline">
              {cameraMode === '3d' ? '真上' : '3D'}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="設定"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900 text-sm text-stone-200 hover:bg-stone-800 active:scale-95 transition-all"
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* Inline Status / Hint Banner */}
      {(feedback || showHint) && (
        <section className="z-10 shrink-0 border-b border-amber-900/30 bg-stone-950/85 px-3 py-2 backdrop-blur-sm sm:px-5">
          <div className="mx-auto max-w-xl">
            {feedback && (
              <div
                role="status"
                aria-live="polite"
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                  feedback.kind === 'error'
                    ? 'border-amber-400/55 bg-amber-500/15 text-amber-200'
                    : 'border-sky-400/45 bg-sky-500/15 text-sky-200'
                }`}
              >
                {feedback.text}
              </div>
            )}
            {showHint && !feedback && (
              <div className="rounded-lg border border-sky-400/40 bg-sky-950/60 px-3 py-1.5 text-xs text-sky-200">
                <span className="font-bold">💡 ヒント: </span>
                {problem.hint}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 3D Board Viewport */}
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
      </main>

      {/* Footer Action Bar */}
      <footer className="z-10 flex shrink-0 items-center justify-center gap-2 border-t border-amber-900/40 bg-stone-950/90 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setShowHint((prev) => !prev);
          }}
          className={`flex flex-1 max-w-[130px] items-center justify-center gap-1 rounded-xl border px-2.5 py-2.5 text-xs font-bold active:scale-95 transition-all sm:text-sm ${
            showHint
              ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
              : 'border-amber-700/50 bg-stone-900 text-amber-100 hover:bg-stone-800'
          }`}
        >
          <span aria-hidden="true">💡</span>
          <span>ヒント</span>
        </button>

        <button
          type="button"
          disabled={isShowingAnswer}
          onClick={handleShowAnswer}
          className="flex flex-1 max-w-[140px] items-center justify-center gap-1 rounded-xl border border-rose-500/40 bg-stone-900 px-2.5 py-2.5 text-xs font-bold text-rose-200 hover:bg-stone-800 disabled:opacity-50 active:scale-95 transition-all sm:text-sm"
        >
          <span aria-hidden="true">👁️</span>
          <span>答えを見る</span>
        </button>

        <button
          type="button"
          onClick={resetProblem}
          className="flex flex-1 max-w-[130px] items-center justify-center gap-1 rounded-xl border border-stone-700 bg-stone-900 px-2.5 py-2.5 text-xs font-bold text-stone-200 hover:bg-stone-800 active:scale-95 transition-all sm:text-sm"
        >
          <span aria-hidden="true">↺</span>
          <span>やり直す</span>
        </button>
      </footer>

      {/* Promotion Modal */}
      {pendingPromotion && (
        <PromotionModal
          unpromotedMove={pendingPromotion.unpromoted}
          promotedMove={pendingPromotion.promoted}
          onChoose={(move) => handlePlayerMove(move)}
          onCancel={() => setPendingPromotion(null)}
        />
      )}

      {/* Clear Modal */}
      {isCleared && (
        <>
          <ConfettiBurst />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="詰将棋クリア"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-sm rounded-3xl border border-emerald-400/60 bg-gradient-to-b from-stone-900 via-stone-950 to-stone-950 p-6 text-center shadow-2xl shadow-black/80">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-3xl ring-2 ring-emerald-400/60">
                🎉
              </div>
              <p className="mt-3 text-xs font-extrabold tracking-widest text-emerald-400">
                CHECKMATE!
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-amber-50">
                お見事！詰みです
              </h2>
              <p className="mt-2 rounded-xl border border-stone-800 bg-stone-900/80 px-3.5 py-2.5 text-left text-xs leading-relaxed text-stone-200">
                {problem.explanation}
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                {nextProblem && (
                  <button
                    type="button"
                    onClick={() => onSelectProblem(nextProblem.id)}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-3 text-sm font-extrabold text-stone-950 shadow-lg hover:brightness-105 active:scale-[0.98] transition-all"
                  >
                    次の問題「{nextProblem.title}」へ →
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToList}
                  className="w-full rounded-xl border border-stone-700 bg-stone-900 py-2.5 text-sm font-bold text-stone-200 hover:bg-stone-800 active:scale-[0.98] transition-all"
                >
                  一覧へ戻る
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
