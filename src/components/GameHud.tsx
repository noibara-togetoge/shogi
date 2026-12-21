import { getPlayerLabel, type GameStatus, type Player } from '../core';
import type { CameraMode } from '../scene';

interface GameHeaderProps {
  turn: Player;
  moveNumber: number;
  status: GameStatus;
  onBackHome?: () => void;
  onOpenSettings?: () => void;
}

export function GameHeader({
  turn,
  moveNumber,
  status,
  onBackHome,
  onOpenSettings,
}: GameHeaderProps) {
  const isSente = turn === 'b';
  const isFinished = status.kind === 'checkmate' || status.kind === 'stalemate';

  let statusText: string | null = null;
  let statusClass = '';

  if (status.kind === 'check') {
    statusText = '王手！';
    statusClass =
      'bg-red-600/90 text-white border-red-400/60 shadow-red-900/40 animate-pulse';
  } else if (status.kind === 'checkmate') {
    statusText = `${getPlayerLabel(status.winner)}の勝ち（詰み）`;
    statusClass = 'bg-amber-500 text-stone-950 border-amber-300 shadow-amber-900/40';
  } else if (status.kind === 'stalemate') {
    statusText = `${getPlayerLabel(status.winner)}の勝ち`;
    statusClass = 'bg-amber-500 text-stone-950 border-amber-300 shadow-amber-900/40';
  }

  return (
    <header className="z-10 flex shrink-0 items-center justify-between gap-2 border-b border-amber-900/40 bg-stone-950/90 px-3 py-2.5 backdrop-blur-md sm:px-5">
      <div className="flex items-center gap-2">
        {onBackHome && (
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1 rounded-xl border border-stone-700/80 bg-stone-900 px-2.5 py-1 text-xs font-bold text-stone-200 hover:bg-stone-800 active:scale-95 transition-all"
          >
            <span aria-hidden="true">←</span>
            <span className="hidden xs:inline sm:inline">ホーム</span>
          </button>
        )}

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tracking-wide sm:px-3 sm:text-sm ${
            isFinished
              ? 'border-stone-700 bg-stone-800 text-stone-300'
              : isSente
                ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                : 'border-sky-400/50 bg-sky-500/20 text-sky-200'
          }`}
        >
          <span aria-hidden="true" className="text-sm leading-none">
            {isSente ? '▲' : '▽'}
          </span>
          <span>{isFinished ? '対局終了' : `${getPlayerLabel(turn)}の手番`}</span>
        </span>

        <span className="text-xs font-medium text-stone-400 tabular-nums">
          {moveNumber}手目
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        {statusText ? (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-full border px-3 py-1 text-xs font-extrabold tracking-wide shadow-md sm:text-sm ${statusClass}`}
          >
            {statusText}
          </div>
        ) : (
          <span className="text-xs font-semibold tracking-wider text-amber-200/70">
            フリー対局
          </span>
        )}
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="設定"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-700/80 bg-stone-900 text-sm text-stone-200 hover:bg-stone-800 active:scale-95 transition-all"
          >
            ⚙️
          </button>
        )}
      </div>
    </header>
  );
}

interface GameFooterProps {
  cameraMode: CameraMode;
  onToggleCamera: () => void;
  onReset: () => void;
}

export function GameFooter({
  cameraMode,
  onToggleCamera,
  onReset,
}: GameFooterProps) {
  return (
    <footer className="z-10 flex shrink-0 items-center justify-center gap-3 border-t border-amber-900/40 bg-stone-950/90 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
      <button
        type="button"
        onClick={onToggleCamera}
        className="flex flex-1 max-w-[180px] items-center justify-center gap-2 rounded-xl border border-amber-700/50 bg-stone-900 px-3.5 py-2.5 text-xs font-bold text-amber-100 shadow-sm hover:bg-stone-800 active:scale-95 transition-all sm:text-sm"
      >
        <span aria-hidden="true" className="text-base leading-none">
          {cameraMode === '3d' ? '📐' : '⬆️'}
        </span>
        <span>{cameraMode === '3d' ? '真上視点へ' : '3D視点へ'}</span>
      </button>

      <button
        type="button"
        onClick={onReset}
        className="flex flex-1 max-w-[180px] items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2.5 text-xs font-bold text-stone-200 shadow-sm hover:bg-stone-800 active:scale-95 transition-all sm:text-sm"
      >
        <span aria-hidden="true" className="text-base leading-none">
          ↺
        </span>
        <span>リセット</span>
      </button>
    </footer>
  );
}
