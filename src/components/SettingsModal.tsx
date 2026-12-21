import { useRef, useState } from 'react';
import type { AppSettings } from '../utils/settings';
import { soundManager } from '../utils/sound';

interface SettingsModalProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onResetAllProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdate,
  onResetAllProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const backdropPointerDownRef = useRef(false);

  const handleToggleSound = () => {
    const next = !settings.soundEnabled;
    onUpdate({ soundEnabled: next });
    soundManager.setEnabled(next);
    if (next) {
      soundManager.unlock();
      soundManager.playMove(false, false);
    }
  };

  const handleConfirmReset = () => {
    onResetAllProgress();
    setConfirmReset(false);
    setResetDone(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="アプリ設定"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onPointerCancel={() => {
        backdropPointerDownRef.current = false;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && backdropPointerDownRef.current) {
          backdropPointerDownRef.current = false;
          onClose();
        }
      }}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-amber-500/40 bg-stone-900/95 p-5 text-stone-100 shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-lg">
              ⚙️
            </span>
            <h2 className="text-base font-extrabold tracking-wide text-amber-100">
              設定
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-700 bg-stone-800 text-xs font-bold text-stone-300 hover:bg-stone-700 active:scale-95 transition-all"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3.5">
          {/* Sound Effect Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-stone-950/75 px-3.5 py-3">
            <div>
              <div className="text-sm font-bold text-stone-100">効果音</div>
              <div className="text-[11px] text-stone-400">
                駒音・王手・クリア時のチャイム
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={handleToggleSound}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                settings.soundEnabled ? 'bg-emerald-500' : 'bg-stone-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Piece Movement Assist Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-800 bg-stone-950/75 px-3.5 py-3">
            <div>
              <div className="text-sm font-bold text-stone-100">
                駒の利きアシスト
              </div>
              <div className="text-[11px] text-stone-400">
                各駒に動ける方向ドットを表示・移動先を強調
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.pieceAssist}
              onClick={() => onUpdate({ pieceAssist: !settings.pieceAssist })}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                settings.pieceAssist ? 'bg-amber-500' : 'bg-stone-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  settings.pieceAssist ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Default Camera Perspective */}
          <div className="rounded-2xl border border-stone-800 bg-stone-950/75 px-3.5 py-3">
            <div className="text-sm font-bold text-stone-100">
              デフォルトカメラ視点
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { mode: '3d' as const, label: '📐 3D（斜め）' },
                  { mode: '2d' as const, label: '⬆️ 2D（真上）' },
                ] as const
              ).map((opt) => {
                const active = settings.defaultCameraMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => onUpdate({ defaultCameraMode: opt.mode })}
                    className={`rounded-xl border py-2 text-xs font-extrabold transition-all active:scale-95 ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-stone-700 bg-stone-900 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reset Learning Progress */}
          <div className="rounded-2xl border border-rose-900/50 bg-rose-950/20 px-3.5 py-3">
            <div className="text-sm font-bold text-rose-200">
              学習データのリセット
            </div>
            <p className="mt-0.5 text-[11px] text-stone-400">
              チュートリアルと詰将棋のクリア記録を初期化します。
            </p>

            {resetDone ? (
              <p className="mt-2.5 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-center text-xs font-bold text-emerald-300">
                ✓ 学習データをリセットしました
              </p>
            ) : confirmReset ? (
              <div className="mt-2.5 flex flex-col gap-2">
                <p className="text-[11px] font-bold text-rose-300">
                  本当にすべての進捗を消去しますか？
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-xl border border-stone-700 bg-stone-800 py-2 text-xs font-bold text-stone-200 hover:bg-stone-700 active:scale-95 transition-all"
                  >
                    キャンセル
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="rounded-xl bg-rose-600 py-2 text-xs font-extrabold text-white hover:bg-rose-500 active:scale-95 transition-all"
                  >
                    消去する
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="mt-2.5 w-full rounded-xl border border-rose-500/40 bg-stone-900 py-2 text-xs font-bold text-rose-300 hover:bg-rose-950/50 active:scale-95 transition-all"
              >
                進捗データをリセット
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-stone-800 py-2.5 text-xs font-bold text-stone-200 hover:bg-stone-700 active:scale-95 transition-all"
        >
          閉じる
        </button>
      </div>
    </div>
  );
}
