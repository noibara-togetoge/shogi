import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BOT_LEVEL_LIST,
  HANDICAP_LIST,
  applyMove,
  chooseBotMove,
  createHandicapSfen,
  findMoveByUsi,
  getGameStatus,
  getLegalDropsFor,
  getLegalMovesFrom,
  getPlayerLabel,
  getPositionKey,
  opponent,
  parseSfen,
  type BoardMove,
  type BotLevel,
  type GameState,
  type HandPieceType,
  type Handicap,
  type Move,
  type Player,
  type Position,
} from '../core';
import type { BotWorkerRequest, BotWorkerResponse } from '../workers/botWorker';
import type { CameraMode, Selection } from '../scene';
import { soundManager } from '../utils/sound';
import { ShogiCanvas, type LegalTarget } from './ShogiCanvas';
import { PromotionModal } from './PromotionModal';
import { ConfettiBurst } from './ConfettiBurst';

interface PendingPromotion {
  unpromoted: BoardMove;
  promoted: BoardMove;
}

type MatchOutcome =
  | { kind: 'checkmate'; winner: Player }
  | { kind: 'stalemate'; winner: Player }
  | { kind: 'resign'; winner: Player }
  | { kind: 'sennichite' };

interface BotPlayScreenProps {
  defaultCameraMode: CameraMode;
  pieceAssist: boolean;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

const MIN_BOT_THINK_MS = 420;

export function BotPlayScreen({
  defaultCameraMode,
  pieceAssist,
  onBackHome,
  onOpenSettings,
}: BotPlayScreenProps) {
  // Setup options
  const [level, setLevel] = useState<BotLevel>(1);
  const [playerSide, setPlayerSide] = useState<Player>('b');
  const [handicap, setHandicap] = useState<Handicap>('even');
  const [phase, setPhase] = useState<'setup' | 'playing'>('setup');

  // Active game state
  const [gameState, setGameState] = useState<GameState>(() =>
    parseSfen(createHandicapSfen('b', 'even')),
  );
  const [history, setHistory] = useState<GameState[]>([]);
  const [selection, setSelection] = useState<Selection>(null);
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);
  const [lastAnimatedMove, setLastAnimatedMove] = useState<Move | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>(defaultCameraMode);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [outcome, setOutcome] = useState<MatchOutcome | null>(null);
  const [showResignConfirm, setShowResignConfirm] = useState(false);

  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const thinkTimerRef = useRef<number | null>(null);

  const botSide: Player = opponent(playerSide);

  useEffect(() => {
    setCameraMode(defaultCameraMode);
  }, [defaultCameraMode]);

  // Setup Web Worker for non-blocking AI search
  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../workers/botWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
    return () => {
      if (thinkTimerRef.current !== null) {
        window.clearTimeout(thinkTimerRef.current);
        thinkTimerRef.current = null;
      }
      worker?.terminate();
      workerRef.current = null;
    };
  }, []);

  const clearPendingThink = useCallback(() => {
    requestIdRef.current += 1;
    if (thinkTimerRef.current !== null) {
      window.clearTimeout(thinkTimerRef.current);
      thinkTimerRef.current = null;
    }
    setIsBotThinking(false);
  }, []);

  const checkRepetition = useCallback(
    (nextState: GameState, pastStates: GameState[]): boolean => {
      const targetKey = getPositionKey(nextState);
      let count = 1;
      for (const s of pastStates) {
        if (getPositionKey(s) === targetKey) {
          count += 1;
          if (count >= 4) return true;
        }
      }
      return false;
    },
    [],
  );

  const startMatch = useCallback(
    (
      chosenLevel: BotLevel = level,
      chosenSide: Player = playerSide,
      chosenHandicap: Handicap = handicap,
    ) => {
      clearPendingThink();
      const initial = parseSfen(createHandicapSfen(chosenSide, chosenHandicap));
      setLevel(chosenLevel);
      setPlayerSide(chosenSide);
      setHandicap(chosenHandicap);
      setGameState(initial);
      setHistory([initial]);
      setSelection(null);
      setPendingPromotion(null);
      setLastAnimatedMove(null);
      setOutcome(null);
      setShowResignConfirm(false);
      setPhase('playing');
    },
    [clearPendingThink, level, playerSide, handicap],
  );

  const status = useMemo(() => getGameStatus(gameState), [gameState]);
  const isFinished = outcome !== null;
  const isPlayerTurn =
    phase === 'playing' && !isFinished && gameState.turn === playerSide;

  const commitMove = useCallback(
    (move: Move, currentState: GameState, currentHistory: GameState[]) => {
      const isCapture =
        move.kind === 'move' && currentState.board[move.to.row][move.to.col] !== null;
      const isPromote = move.kind === 'move' && move.promote;
      const nextState = applyMove(currentState, move);
      const nextHistory = [...currentHistory, nextState];
      const nextStatus = getGameStatus(nextState);

      soundManager.playMove(isCapture, isPromote);
      setGameState(nextState);
      setHistory(nextHistory);
      setSelection(null);
      setPendingPromotion(null);
      setLastAnimatedMove(move);

      if (nextStatus.kind === 'checkmate') {
        setOutcome({ kind: 'checkmate', winner: nextStatus.winner });
        if (nextStatus.winner === playerSide) {
          window.setTimeout(() => soundManager.playSuccess(), 180);
        } else {
          window.setTimeout(() => soundManager.playError(), 180);
        }
        return;
      }

      if (nextStatus.kind === 'stalemate') {
        setOutcome({ kind: 'stalemate', winner: nextStatus.winner });
        return;
      }

      if (checkRepetition(nextState, currentHistory)) {
        setOutcome({ kind: 'sennichite' });
        return;
      }

      if (nextStatus.kind === 'check') {
        window.setTimeout(() => soundManager.playCheck(), 90);
      }
    },
    [checkRepetition, playerSide],
  );

  // Trigger Bot move asynchronously via Web Worker whenever it is Bot's turn
  useEffect(() => {
    if (phase !== 'playing' || isFinished || gameState.turn !== botSide) {
      return;
    }

    const reqId = ++requestIdRef.current;
    const startedAt = performance.now();
    setIsBotThinking(true);

    const applyBotResult = (moveUsi: string | null) => {
      if (requestIdRef.current !== reqId) return;
      const elapsed = performance.now() - startedAt;
      const waitMs = Math.max(0, MIN_BOT_THINK_MS - elapsed);

      thinkTimerRef.current = window.setTimeout(() => {
        if (requestIdRef.current !== reqId) return;
        thinkTimerRef.current = null;
        setIsBotThinking(false);

        if (!moveUsi) {
          setOutcome({ kind: 'checkmate', winner: playerSide });
          soundManager.playSuccess();
          return;
        }

        const move = findMoveByUsi(gameState, moveUsi);
        if (move) {
          commitMove(move, gameState, history);
        } else {
          setOutcome({ kind: 'checkmate', winner: playerSide });
        }
      }, waitMs);
    };

    const worker = workerRef.current;
    if (worker) {
      const handleMessage = (event: MessageEvent<BotWorkerResponse>) => {
        if (event.data.requestId !== reqId) return;
        worker.removeEventListener('message', handleMessage);
        applyBotResult(event.data.moveUsi);
      };
      worker.addEventListener('message', handleMessage);
      const req: BotWorkerRequest = {
        requestId: reqId,
        state: gameState,
        level,
      };
      worker.postMessage(req);

      return () => {
        worker.removeEventListener('message', handleMessage);
      };
    } else {
      // Fallback if Worker is unavailable in test/embedded browsers
      thinkTimerRef.current = window.setTimeout(() => {
        const mv = chooseBotMove(gameState, level);
        const usi = mv
          ? mv.kind === 'drop'
            ? `${mv.pieceType}*${9 - mv.to.col}${'abcdefghi'[mv.to.row]}`
            : `${9 - mv.from.col}${'abcdefghi'[mv.from.row]}${9 - mv.to.col}${'abcdefghi'[mv.to.row]}${mv.promote ? '+' : ''}`
          : null;
        applyBotResult(usi);
      }, 60);
    }
  }, [phase, isFinished, gameState, history, botSide, playerSide, level, commitMove]);

  const selectedLegalMoves = useMemo<Move[]>(() => {
    if (!selection || !isPlayerTurn) return [];
    if (selection.kind === 'board') {
      return getLegalMovesFrom(gameState, selection.pos);
    }
    return getLegalDropsFor(gameState, selection.pieceType);
  }, [gameState, selection, isPlayerTurn]);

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

  const handleSquareTap = useCallback(
    (pos: Position) => {
      if (!isPlayerTurn || pendingPromotion) return;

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
          commitMove(matching[0], gameState, history);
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
      if (piece && piece.owner === playerSide) {
        setSelection({ kind: 'board', pos });
        setLastAnimatedMove(null);
        return;
      }

      setSelection(null);
      setLastAnimatedMove(null);
    },
    [
      isPlayerTurn,
      pendingPromotion,
      selection,
      selectedLegalMoves,
      gameState,
      history,
      playerSide,
      commitMove,
    ],
  );

  const handleHandTap = useCallback(
    (owner: Player, pieceType: HandPieceType) => {
      if (!isPlayerTurn || pendingPromotion) return;

      if (owner !== playerSide || gameState.hands[owner][pieceType] <= 0) {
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
    [isPlayerTurn, pendingPromotion, playerSide, gameState.hands, selection],
  );

  const handleBackgroundTap = useCallback(() => {
    if (pendingPromotion) return;
    setSelection(null);
    setLastAnimatedMove(null);
  }, [pendingPromotion]);

  // Undo back to the player's previous turn (typically 2 plies: Bot's move + player's move)
  const canUndo = useMemo(() => {
    if (phase !== 'playing' || isFinished) return false;
    // Find an earlier index in `history` (strictly before current) where turn === playerSide
    for (let i = history.length - 2; i >= 0; i--) {
      if (history[i].turn === playerSide) return true;
    }
    return false;
  }, [phase, isFinished, history, playerSide]);

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    clearPendingThink();
    let targetIdx = -1;
    for (let i = history.length - 2; i >= 0; i--) {
      if (history[i].turn === playerSide) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx < 0) return;

    const nextHistory = history.slice(0, targetIdx + 1);
    const targetState = nextHistory[targetIdx];
    setHistory(nextHistory);
    setGameState(targetState);
    setSelection(null);
    setPendingPromotion(null);
    setLastAnimatedMove(null);
  }, [canUndo, clearPendingThink, history, playerSide]);

  const handleConfirmResign = useCallback(() => {
    clearPendingThink();
    setShowResignConfirm(false);
    setOutcome({ kind: 'resign', winner: botSide });
    soundManager.playError();
  }, [clearPendingThink, botSide]);

  const currentLevelLabel =
    BOT_LEVEL_LIST.find((l) => l.level === level)?.label ?? `Lv.${level}`;
  const currentHandicapLabel =
    HANDICAP_LIST.find((h) => h.id === handicap)?.label ?? '平手';

  // =========================================================================
  // Setup Screen
  // =========================================================================
  if (phase === 'setup') {
    return (
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-gradient-to-b from-[#231913] via-[#1a130f] to-[#120d0a] text-stone-100">
        <header className="z-10 flex shrink-0 items-center justify-between gap-2 border-b border-amber-900/40 bg-stone-950/90 px-3 py-2.5 backdrop-blur-md sm:px-5">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900 px-3 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-800 active:scale-95 transition-all"
          >
            <span aria-hidden="true">←</span>
            <span>ホーム</span>
          </button>

          <h1 className="text-sm font-extrabold tracking-wide text-amber-100 sm:text-base">
            Bot対戦の設定
          </h1>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="設定"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900 text-sm text-stone-200 hover:bg-stone-800 active:scale-95 transition-all"
          >
            ⚙️
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="mx-auto flex max-w-xl flex-col gap-5">
            {/* Level Selection */}
            <section>
              <h2 className="text-xs font-extrabold tracking-wider text-amber-300">
                1. Botの強さ
              </h2>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {BOT_LEVEL_LIST.map((item) => {
                  const selected = level === item.level;
                  return (
                    <button
                      key={item.level}
                      type="button"
                      onClick={() => setLevel(item.level)}
                      className={`flex flex-col rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                        selected
                          ? 'border-amber-400 bg-amber-500/20 shadow-md shadow-amber-950/40'
                          : 'border-stone-700/70 bg-stone-900/80 hover:border-amber-600/60'
                      }`}
                    >
                      <span className="text-sm font-extrabold text-amber-100">
                        {item.label}
                      </span>
                      <span className="mt-0.5 text-[11px] font-bold text-amber-300/90">
                        {item.subtitle}
                      </span>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-stone-300">
                        {item.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Turn Selection */}
            <section>
              <h2 className="text-xs font-extrabold tracking-wider text-amber-300">
                2. あなたの手番
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {(
                  [
                    {
                      side: 'b' as const,
                      mark: '▲',
                      label: '先手（先に指す）',
                      desc: '通常の視点でスタート',
                    },
                    {
                      side: 'w' as const,
                      mark: '▽',
                      label: '後手（Botが先手）',
                      desc: '盤面が自動で後手視点に反転',
                    },
                  ] as const
                ).map((opt) => {
                  const selected = playerSide === opt.side;
                  return (
                    <button
                      key={opt.side}
                      type="button"
                      onClick={() => setPlayerSide(opt.side)}
                      className={`flex flex-col rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                        selected
                          ? 'border-sky-400 bg-sky-500/20 shadow-md'
                          : 'border-stone-700/70 bg-stone-900/80 hover:border-sky-500/50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-base">{opt.mark}</span>
                        <span className="text-xs font-extrabold text-stone-100 sm:text-sm">
                          {opt.label}
                        </span>
                      </div>
                      <span className="mt-1 text-[11px] text-stone-400">{opt.desc}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Handicap Selection */}
            <section>
              <h2 className="text-xs font-extrabold tracking-wider text-amber-300">
                3. 手合い割（Botが駒を落とします）
              </h2>
              <div className="mt-2 grid grid-cols-2 gap-2.5">
                {HANDICAP_LIST.map((item) => {
                  const selected = handicap === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setHandicap(item.id)}
                      className={`flex flex-col rounded-2xl border p-3 text-left transition-all active:scale-[0.98] ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/20 shadow-md'
                          : 'border-stone-700/70 bg-stone-900/80 hover:border-emerald-500/50'
                      }`}
                    >
                      <span className="text-sm font-extrabold text-stone-100">
                        {item.label}
                      </span>
                      <span className="mt-0.5 text-[11px] text-stone-300">
                        {item.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Start Button */}
            <button
              type="button"
              onClick={() => startMatch(level, playerSide, handicap)}
              className="mt-1 w-full rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 py-3.5 text-base font-extrabold tracking-wide text-stone-950 shadow-lg shadow-amber-950/50 hover:brightness-105 active:scale-[0.98] transition-all"
            >
              対局スタート！
            </button>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // Playing Screen
  // =========================================================================
  const playerWon =
    outcome !== null &&
    outcome.kind !== 'sennichite' &&
    outcome.winner === playerSide;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#211914] text-stone-100">
      {/* Header */}
      <header className="z-10 flex shrink-0 items-center justify-between gap-2 border-b border-amber-900/40 bg-stone-950/90 px-3 py-2 backdrop-blur-md sm:px-5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              clearPendingThink();
              onBackHome();
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900 px-2.5 py-1.5 text-xs font-bold text-stone-200 hover:bg-stone-800 active:scale-95 transition-all"
          >
            <span aria-hidden="true">←</span>
            <span className="hidden sm:inline">ホーム</span>
          </button>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-extrabold ${
                  isFinished
                    ? 'border-stone-700 bg-stone-800 text-stone-300'
                    : isPlayerTurn
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                      : 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                }`}
              >
                {isFinished
                  ? '終局'
                  : isPlayerTurn
                    ? `${playerSide === 'b' ? '▲' : '▽'} あなたの手番`
                    : `${botSide === 'b' ? '▲' : '▽'} Botの手番`}
              </span>
              <span className="text-[11px] font-medium text-stone-400 tabular-nums">
                {gameState.moveNumber}手目
              </span>
            </div>
            <span className="mt-0.5 truncate text-[10px] font-semibold text-stone-400">
              {currentLevelLabel} ・ {currentHandicapLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isBotThinking ? (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/50 bg-sky-500/20 px-2.5 py-1 text-xs font-bold text-sky-200"
            >
              <span className="inline-block h-2.5 w-2.5 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" />
              <span>Bot思考中...</span>
            </span>
          ) : status.kind === 'check' && !isFinished ? (
            <span
              role="status"
              aria-live="polite"
              className="rounded-full border border-red-400/60 bg-red-600/90 px-2.5 py-1 text-xs font-extrabold text-white animate-pulse"
            >
              王手！
            </span>
          ) : null}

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

      {/* 3D Board Viewport */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        <ShogiCanvas
          state={gameState}
          selection={selection}
          legalTargets={legalTargets}
          cameraMode={cameraMode}
          perspective={playerSide}
          pieceAssist={pieceAssist}
          animateMove={lastAnimatedMove}
          onSquareTap={handleSquareTap}
          onHandTap={handleHandTap}
          onBackgroundTap={handleBackgroundTap}
        />
      </main>

      {/* Footer Controls */}
      <footer className="z-10 flex shrink-0 items-center justify-center gap-2 border-t border-amber-900/40 bg-stone-950/90 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
        <button
          type="button"
          disabled={!canUndo}
          onClick={handleUndo}
          className="flex flex-1 max-w-[130px] items-center justify-center gap-1 rounded-xl border border-stone-700 bg-stone-900 px-2.5 py-2.5 text-xs font-bold text-stone-200 hover:bg-stone-800 disabled:opacity-40 active:scale-95 transition-all sm:text-sm"
        >
          <span aria-hidden="true">↶</span>
          <span>待った</span>
        </button>

        <button
          type="button"
          onClick={() => setCameraMode((m) => (m === '3d' ? '2d' : '3d'))}
          className="flex flex-1 max-w-[140px] items-center justify-center gap-1 rounded-xl border border-amber-700/50 bg-stone-900 px-2.5 py-2.5 text-xs font-bold text-amber-100 hover:bg-stone-800 active:scale-95 transition-all sm:text-sm"
        >
          <span aria-hidden="true">{cameraMode === '3d' ? '📐' : '⬆️'}</span>
          <span>{cameraMode === '3d' ? '真上視点' : '3D視点'}</span>
        </button>

        <button
          type="button"
          disabled={isFinished}
          onClick={() => setShowResignConfirm(true)}
          className="flex flex-1 max-w-[130px] items-center justify-center gap-1 rounded-xl border border-rose-500/40 bg-stone-900 px-2.5 py-2.5 text-xs font-bold text-rose-200 hover:bg-stone-800 disabled:opacity-40 active:scale-95 transition-all sm:text-sm"
        >
          <span aria-hidden="true">🏳️</span>
          <span>投了</span>
        </button>
      </footer>

      {/* Promotion Modal */}
      {pendingPromotion && (
        <PromotionModal
          unpromotedMove={pendingPromotion.unpromoted}
          promotedMove={pendingPromotion.promoted}
          onChoose={(move) => commitMove(move, gameState, history)}
          onCancel={() => setPendingPromotion(null)}
        />
      )}

      {/* Resign Confirmation Dialog */}
      {showResignConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="投了の確認"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
          onClick={() => setShowResignConfirm(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-rose-500/40 bg-stone-900/95 p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-extrabold text-amber-100">
              投了しますか？
            </h2>
            <p className="mt-2 text-xs text-stone-300">
              現在の対局を終了し、Botの勝利となります。
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setShowResignConfirm(false)}
                className="rounded-xl border border-stone-700 bg-stone-800 py-2.5 text-xs font-bold text-stone-200 hover:bg-stone-700 active:scale-95 transition-all"
              >
                対局を続ける
              </button>
              <button
                type="button"
                onClick={handleConfirmResign}
                className="rounded-xl bg-rose-600 py-2.5 text-xs font-extrabold text-white hover:bg-rose-500 active:scale-95 transition-all"
              >
                投了する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Result Modal */}
      {outcome && (
        <>
          {playerWon && <ConfettiBurst />}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="対局結果"
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-sm rounded-3xl border border-amber-400/55 bg-gradient-to-b from-stone-900 via-stone-950 to-stone-950 p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/20 text-4xl ring-2 ring-amber-400/50">
                {outcome.kind === 'sennichite'
                  ? '🤝'
                  : playerWon
                    ? '🏆'
                    : '🤖'}
              </div>
              <p className="mt-3 text-xs font-extrabold tracking-widest text-amber-400">
                {outcome.kind === 'sennichite'
                  ? 'DRAW'
                  : playerWon
                    ? 'YOU WIN!'
                    : 'GAME OVER'}
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-amber-50">
                {outcome.kind === 'sennichite'
                  ? '千日手（引き分け）'
                  : playerWon
                    ? 'あなたの勝利！'
                    : 'Botの勝利'}
              </h2>
              <p className="mt-2 text-xs text-stone-300">
                {outcome.kind === 'sennichite'
                  ? '同一局面が4回出現したため、千日手で引き分けとなりました。'
                  : outcome.kind === 'resign'
                    ? `${getPlayerLabel(playerSide)}の投了により、${currentLevelLabel}の勝ちとなりました。`
                    : `${gameState.moveNumber - 1}手で${getPlayerLabel(outcome.winner)}の詰みとなりました。`}
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-3 text-sm font-extrabold text-stone-950 shadow-lg hover:brightness-105 active:scale-[0.98] transition-all"
                >
                  もう一局（条件を選んで再戦）
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearPendingThink();
                    onBackHome();
                  }}
                  className="w-full rounded-xl border border-stone-700 bg-stone-900 py-2.5 text-sm font-bold text-stone-200 hover:bg-stone-800 active:scale-[0.98] transition-all"
                >
                  ホームへ戻る
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
