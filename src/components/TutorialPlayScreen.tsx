import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyMove,
  findMoveByUsi,
  getAllLegalMoves,
  getLegalDropsFor,
  getLegalMovesFrom,
  moveToUsi,
  parseSfen,
  type BoardMove,
  type GameState,
  type HandPieceType,
  type Move,
  type Player,
  type Position,
} from '../core';
import type {
  MoveTutorialStep,
  QuizTutorialStep,
  TutorialStep,
  TutorialUnit,
} from '../data/tutorials';
import type { CameraMode, GuideHighlight, Selection } from '../scene';
import { soundManager } from '../utils/sound';
import { ShogiCanvas, type LegalTarget } from './ShogiCanvas';
import { PromotionModal } from './PromotionModal';
import { ConfettiBurst } from './ConfettiBurst';

interface PendingPromotion {
  unpromoted: BoardMove;
  promoted: BoardMove;
}

interface TutorialPlayScreenProps {
  unit: TutorialUnit;
  nextUnit: TutorialUnit | null;
  completedSet: ReadonlySet<string>;
  defaultCameraMode: CameraMode;
  pieceAssist: boolean;
  onMarkStepCompleted: (stepId: string) => void;
  onBackToList: () => void;
  onSelectUnit: (unitId: string) => void;
  onOpenSettings: () => void;
}

declare global {
  interface Window {
    __shogiTutorialDebug?: {
      getUnitId: () => string;
      getStepIndex: () => number;
      getStep: () => TutorialStep;
      getState: () => GameState;
      playUsi: (usi: string) => boolean;
      chooseQuiz: (index: number) => void;
      isStepCleared: () => boolean;
      isUnitCompleted: () => boolean;
    };
  }
}

export function TutorialPlayScreen({
  unit,
  nextUnit,
  completedSet,
  defaultCameraMode,
  pieceAssist,
  onMarkStepCompleted,
  onBackToList,
  onSelectUnit,
  onOpenSettings,
}: TutorialPlayScreenProps) {
  // Start at the first uncompleted step in this unit (or step 0 if all completed)
  const initialIndex = useMemo(() => {
    const firstIncomplete = unit.steps.findIndex((s) => !completedSet.has(s.id));
    return firstIncomplete >= 0 ? firstIncomplete : 0;
    // Only calculate on unit switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit.id]);

  const [stepIndex, setStepIndex] = useState<number>(initialIndex);
  const step = unit.steps[stepIndex] ?? unit.steps[0];

  const [gameState, setGameState] = useState<GameState>(() => parseSfen(step.sfen));
  const [followUpIndex, setFollowUpIndex] = useState<number>(-1);
  const [selection, setSelection] = useState<Selection>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [lastAnimatedMove, setLastAnimatedMove] = useState<Move | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>(defaultCameraMode);

  useEffect(() => {
    setCameraMode(defaultCameraMode);
  }, [defaultCameraMode]);

  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'info'; text: string } | null>(
    null,
  );
  const [isWaitingOpponent, setIsWaitingOpponent] = useState(false);
  const [isStepCleared, setIsStepCleared] = useState(false);
  const [showUnitComplete, setShowUnitComplete] = useState(false);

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

  const loadStep = useCallback(
    (targetStep: TutorialStep) => {
      clearTimers();
      setGameState(parseSfen(targetStep.sfen));
      setFollowUpIndex(-1);
      setSelection(null);
      setPendingPromotion(null);
      setLastAnimatedMove(null);
      setShowHint(false);
      setFeedback(null);
      setIsWaitingOpponent(false);
      setIsStepCleared(false);
    },
    [clearTimers],
  );

  // Reset when unit changes
  useEffect(() => {
    const firstIncomplete = unit.steps.findIndex((s) => !completedSet.has(s.id));
    const idx = firstIncomplete >= 0 ? firstIncomplete : 0;
    setStepIndex(idx);
    setShowUnitComplete(false);
    loadStep(unit.steps[idx]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit.id]);

  // Cleanup timers on unmount
  useEffect(() => clearTimers, [clearTimers]);

  const activeFollowUp =
    step.type === 'move' && followUpIndex >= 0 ? step.followUp?.[followUpIndex] : undefined;

  const currentInstruction = activeFollowUp?.nextInstruction ?? step.instruction;
  const currentHint = activeFollowUp?.nextHint ?? step.hint;
  const currentExpectedMoves =
    step.type === 'move'
      ? (activeFollowUp?.expectedMoves ?? step.expectedMoves)
      : [];

  const currentGuide = useMemo<GuideHighlight | null>(() => {
    if (isStepCleared || isWaitingOpponent) return null;
    const squares = activeFollowUp?.highlightSquares ?? step.highlightSquares;
    const handPieces = activeFollowUp?.highlightHandPieces ?? step.highlightHandPieces;
    if (!squares?.length && !handPieces?.length) return null;
    return { squares, handPieces };
  }, [isStepCleared, isWaitingOpponent, activeFollowUp, step]);

  const canInteractBoard =
    step.type === 'move' && !isStepCleared && !isWaitingOpponent && !showUnitComplete;

  const selectedLegalMoves = useMemo<Move[]>(() => {
    if (!selection || !canInteractBoard) return [];
    if (selection.kind === 'board') {
      return getLegalMovesFrom(gameState, selection.pos);
    }
    return getLegalDropsFor(gameState, selection.pieceType);
  }, [gameState, selection, canInteractBoard]);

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
      if (step.type !== 'move') return;
      const moveStep: MoveTutorialStep = step;
      const usi = moveToUsi(move);
      const isCapture =
        move.kind === 'move' && gameState.board[move.to.row][move.to.col] !== null;
      const isPromote = move.kind === 'move' && move.promote;
      const nextState = applyMove(gameState, move);

      setGameState(nextState);
      setSelection(null);
      setPendingPromotion(null);
      setLastAnimatedMove(move);

      const isExpected = currentExpectedMoves.includes(usi);

      if (!isExpected) {
        soundManager.playError();
        setFeedback({
          kind: 'error',
          text:
            moveStep.wrongMoveMessage ??
            `惜しい！${currentHint}`,
        });
        setShowHint(true);
        setIsWaitingOpponent(true);

        // Briefly show the move, then reset to the step's initial position for instant retry
        schedule(() => {
          setGameState(parseSfen(moveStep.sfen));
          setFollowUpIndex(-1);
          setSelection(null);
          setPendingPromotion(null);
          setLastAnimatedMove(null);
          setIsWaitingOpponent(false);
        }, 720);
        return;
      }

      // Expected move matched! Check if there is a follow-up opponent response
      soundManager.playMove(isCapture, isPromote);
      setFeedback(null);
      setShowHint(false);

      const nextFollowIdx = followUpIndex + 1;
      const nextFollow = moveStep.followUp?.[nextFollowIdx];

      if (nextFollow) {
        setIsWaitingOpponent(true);
        setFeedback({ kind: 'info', text: 'ナイス！相手が応手します…' });

        schedule(() => {
          const oppMove =
            nextFollow.opponentMove === 'random'
              ? getAllLegalMoves(nextState)[0] ?? null
              : findMoveByUsi(nextState, nextFollow.opponentMove);

          if (oppMove) {
            const oppCapture =
              oppMove.kind === 'move' &&
              nextState.board[oppMove.to.row][oppMove.to.col] !== null;
            const afterOpp = applyMove(nextState, oppMove);
            soundManager.playMove(oppCapture, oppMove.kind === 'move' && oppMove.promote);
            setGameState(afterOpp);
            setLastAnimatedMove(oppMove);
          }
          setFollowUpIndex(nextFollowIdx);
          setFeedback(null);
          setIsWaitingOpponent(false);
        }, 520);
        return;
      }

      // Step completed!
      schedule(() => soundManager.playSuccess(), 160);
      setIsStepCleared(true);
      onMarkStepCompleted(moveStep.id);
    },
    [
      step,
      gameState,
      currentExpectedMoves,
      currentHint,
      followUpIndex,
      schedule,
      onMarkStepCompleted,
    ],
  );

  const handleSquareTap = useCallback(
    (pos: Position) => {
      if (!canInteractBoard || pendingPromotion) return;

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
      if (piece && piece.owner === gameState.turn) {
        setSelection({ kind: 'board', pos });
        setLastAnimatedMove(null);
        return;
      }

      setSelection(null);
      setLastAnimatedMove(null);
    },
    [
      canInteractBoard,
      pendingPromotion,
      selection,
      selectedLegalMoves,
      gameState,
      handlePlayerMove,
    ],
  );

  const handleHandTap = useCallback(
    (owner: Player, pieceType: HandPieceType) => {
      if (!canInteractBoard || pendingPromotion) return;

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
    [canInteractBoard, pendingPromotion, gameState, selection],
  );

  const handleBackgroundTap = useCallback(() => {
    if (pendingPromotion) return;
    setSelection(null);
    setLastAnimatedMove(null);
  }, [pendingPromotion]);

  const handleQuizChoose = useCallback(
    (optionIndex: number) => {
      if (step.type !== 'quiz' || isStepCleared) return;
      const quizStep: QuizTutorialStep = step;
      if (optionIndex === quizStep.correctOptionIndex) {
        soundManager.playSuccess();
        setFeedback(null);
        setShowHint(false);
        setIsStepCleared(true);
        onMarkStepCompleted(quizStep.id);
      } else {
        soundManager.playError();
        const opt = quizStep.quizOptions[optionIndex];
        setFeedback({
          kind: 'error',
          text: opt?.wrongFeedback ?? `惜しい！ヒント: ${quizStep.hint}`,
        });
      }
    },
    [step, isStepCleared, onMarkStepCompleted],
  );

  const handleNextStep = useCallback(() => {
    const nextIdx = stepIndex + 1;
    if (nextIdx < unit.steps.length) {
      setStepIndex(nextIdx);
      loadStep(unit.steps[nextIdx]);
    } else {
      setShowUnitComplete(true);
    }
  }, [stepIndex, unit.steps, loadStep]);

  const handleSelectStepDot = useCallback(
    (idx: number) => {
      setStepIndex(idx);
      setShowUnitComplete(false);
      loadStep(unit.steps[idx]);
    },
    [unit.steps, loadStep],
  );

  // Debug hook for browser automation tests
  useEffect(() => {
    window.__shogiTutorialDebug = {
      getUnitId: () => unit.id,
      getStepIndex: () => stepIndex,
      getStep: () => step,
      getState: () => gameState,
      playUsi: (usi: string) => {
        if (!canInteractBoard) return false;
        const move = findMoveByUsi(gameState, usi);
        if (!move) return false;
        handlePlayerMove(move);
        return true;
      },
      chooseQuiz: (index: number) => handleQuizChoose(index),
      isStepCleared: () => isStepCleared,
      isUnitCompleted: () => showUnitComplete,
    };
    return () => {
      delete window.__shogiTutorialDebug;
    };
  }, [
    unit.id,
    stepIndex,
    step,
    gameState,
    canInteractBoard,
    handlePlayerMove,
    handleQuizChoose,
    isStepCleared,
    showUnitComplete,
  ]);

  const isLastStep = stepIndex === unit.steps.length - 1;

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
          <span className="truncate text-xs font-extrabold text-amber-200 sm:text-sm">
            Unit {unit.number}: {unit.title}
          </span>
          {/* Step Progress Dots */}
          <div className="mt-1 flex items-center gap-1.5" aria-label="ステップ進捗">
            {unit.steps.map((s, i) => {
              const done = completedSet.has(s.id);
              const active = i === stepIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectStepDot(i)}
                  aria-label={`ステップ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    active
                      ? 'w-5 bg-amber-400'
                      : done
                        ? 'w-2 bg-emerald-400'
                        : 'w-2 bg-stone-600'
                  }`}
                />
              );
            })}
          </div>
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

      {/* Instruction Card */}
      <section className="z-10 shrink-0 border-b border-amber-900/30 bg-stone-950/85 px-3 py-2.5 backdrop-blur-sm sm:px-5">
        <div className="mx-auto max-w-xl rounded-xl border border-amber-600/35 bg-stone-900/90 px-3.5 py-2.5 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-300 tabular-nums">
              STEP {stepIndex + 1}/{unit.steps.length}
            </span>
            <h2 className="flex-1 truncate text-xs font-extrabold text-amber-100 sm:text-sm">
              {step.title}
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-stone-200 sm:text-[13px]">
            {currentInstruction}
          </p>

          {/* Inline Hint or Gentle Error Feedback */}
          {feedback && (
            <div
              role="status"
              aria-live="polite"
              className={`mt-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                feedback.kind === 'error'
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-sky-400/40 bg-sky-500/15 text-sky-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {showHint && !feedback && (
            <div className="mt-2 rounded-lg border border-sky-400/40 bg-sky-950/60 px-2.5 py-1.5 text-xs text-sky-200">
              <span className="font-bold">💡 ヒント: </span>
              {currentHint}
            </div>
          )}
        </div>
      </section>

      {/* 3D Board Viewport */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        <ShogiCanvas
          state={gameState}
          selection={selection}
          legalTargets={legalTargets}
          cameraMode={cameraMode}
          pieceAssist={pieceAssist}
          animateMove={lastAnimatedMove}
          guide={currentGuide}
          onSquareTap={handleSquareTap}
          onHandTap={handleHandTap}
          onBackgroundTap={handleBackgroundTap}
        />

        {/* Step Clear Overlay Banner */}
        {isStepCleared && !showUnitComplete && (
          <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center bg-gradient-to-t from-black/85 via-black/55 to-transparent px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-8">
            <div
              role="dialog"
              aria-label="ステップクリア"
              className="w-full max-w-md rounded-2xl border border-emerald-400/60 bg-stone-900/95 p-4 shadow-2xl shadow-black/80 backdrop-blur-md"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-sm font-black text-stone-950">
                  ✓
                </span>
                <span className="text-base font-extrabold text-emerald-300">
                  正解！クリア
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-200 sm:text-sm">
                {step.successMessage}
              </p>
              <button
                type="button"
                onClick={handleNextStep}
                className="mt-3.5 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 py-2.5 text-sm font-extrabold text-stone-950 shadow-md hover:brightness-105 active:scale-[0.98] transition-all"
              >
                {isLastStep ? 'ユニット完了！ 🎉' : '次のステップへ →'}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Controls: Quiz Choices OR Move Action Bar */}
      {step.type === 'quiz' ? (
        <footer className="z-10 shrink-0 border-t border-amber-900/40 bg-stone-950/95 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
          <div className="mx-auto flex max-w-xl flex-col gap-2">
            {step.quizOptions.map((opt, idx) => (
              <button
                key={opt.label}
                type="button"
                disabled={isStepCleared}
                onClick={() => handleQuizChoose(idx)}
                className="flex items-center gap-2.5 rounded-xl border border-amber-600/40 bg-stone-900 px-3.5 py-2.5 text-left text-xs font-bold text-amber-50 hover:border-amber-400 hover:bg-stone-800 active:scale-[0.99] disabled:opacity-50 transition-all sm:text-sm"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-xs font-extrabold text-amber-300">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </footer>
      ) : (
        <footer className="z-10 flex shrink-0 items-center justify-center gap-2.5 border-t border-amber-900/40 bg-stone-950/90 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setShowHint((prev) => !prev);
            }}
            className={`flex flex-1 max-w-[160px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold active:scale-95 transition-all sm:text-sm ${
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
            onClick={() => loadStep(step)}
            className="flex flex-1 max-w-[160px] items-center justify-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3 py-2.5 text-xs font-bold text-stone-200 hover:bg-stone-800 active:scale-95 transition-all sm:text-sm"
          >
            <span aria-hidden="true">↺</span>
            <span>やり直す</span>
          </button>
        </footer>
      )}

      {/* Promotion Modal */}
      {pendingPromotion && (
        <PromotionModal
          unpromotedMove={pendingPromotion.unpromoted}
          promotedMove={pendingPromotion.promoted}
          onChoose={(move) => handlePlayerMove(move)}
          onCancel={() => setPendingPromotion(null)}
        />
      )}

      {/* Unit Complete Celebration Modal + Confetti */}
      {showUnitComplete && (
        <>
          <ConfettiBurst />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="ユニット完了"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-sm rounded-3xl border border-amber-400/60 bg-gradient-to-b from-stone-900 via-stone-950 to-stone-950 p-6 text-center shadow-2xl shadow-amber-950/50">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/20 text-4xl ring-2 ring-amber-400/60">
                🎉
              </div>
              <p className="mt-3 text-xs font-extrabold tracking-widest text-amber-400">
                UNIT {unit.number} COMPLETE
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-amber-50">
                {unit.title} クリア！
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-stone-300">
                全 {unit.steps.length} ステップを達成しました！この調子でどんどん将棋をマスターしましょう。
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                {nextUnit && (
                  <button
                    type="button"
                    onClick={() => onSelectUnit(nextUnit.id)}
                    className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-3 text-sm font-extrabold text-stone-950 shadow-lg hover:brightness-105 active:scale-[0.98] transition-all"
                  >
                    次の Unit {nextUnit.number}「{nextUnit.title}」へ →
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBackToList}
                  className="w-full rounded-xl border border-stone-700 bg-stone-900 py-2.5 text-sm font-bold text-stone-200 hover:bg-stone-800 active:scale-[0.98] transition-all"
                >
                  ユニット一覧へ戻る
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
