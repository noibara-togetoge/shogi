import { useRef } from 'react';
import { getPieceFullName, getPieceKanji, type BoardMove } from '../core';

interface PromotionModalProps {
  unpromotedMove: BoardMove;
  promotedMove: BoardMove;
  onChoose: (move: BoardMove) => void;
  onCancel: () => void;
}

export function PromotionModal({
  unpromotedMove,
  promotedMove,
  onChoose,
  onCancel,
}: PromotionModalProps) {
  const backdropPointerDownRef = useRef(false);
  const basePiece = unpromotedMove.piece;
  const promotedPiece = { ...basePiece, promoted: true };

  const baseKanji = getPieceKanji(basePiece);
  const promotedKanji = getPieceKanji(promotedPiece);
  const baseName = getPieceFullName(basePiece);
  const promotedName = getPieceFullName(promotedPiece);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[2px] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="成るかどうかの選択"
      onPointerDown={(e) => {
        backdropPointerDownRef.current = e.target === e.currentTarget;
      }}
      onPointerCancel={() => {
        backdropPointerDownRef.current = false;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && backdropPointerDownRef.current) {
          backdropPointerDownRef.current = false;
          onCancel();
        }
      }}
    >
      <div
        className="w-full max-w-xs rounded-2xl border border-amber-500/35 bg-stone-900/95 p-5 shadow-2xl shadow-black/70"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-center text-base font-bold tracking-wide text-amber-100">
          成りますか？
        </h2>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onChoose(promotedMove)}
            className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-red-400/50 bg-gradient-to-b from-amber-100 to-amber-200 px-3 py-4 shadow-md active:scale-95 transition-transform"
          >
            <span className="font-serif text-4xl font-black text-red-700 leading-none">
              {promotedKanji}
            </span>
            <span className="mt-1 rounded-full bg-red-600 px-3 py-0.5 text-xs font-bold text-white shadow-sm">
              成る
            </span>
            <span className="text-[11px] font-medium text-stone-700">{promotedName}</span>
          </button>

          <button
            type="button"
            onClick={() => onChoose(unpromotedMove)}
            className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-amber-700/40 bg-gradient-to-b from-amber-100 to-amber-200 px-3 py-4 shadow-md active:scale-95 transition-transform"
          >
            <span className="font-serif text-4xl font-black text-stone-900 leading-none">
              {baseKanji}
            </span>
            <span className="mt-1 rounded-full bg-stone-800 px-3 py-0.5 text-xs font-bold text-amber-50 shadow-sm">
              成らない
            </span>
            <span className="text-[11px] font-medium text-stone-700">{baseName}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="mt-3 w-full rounded-lg py-2 text-xs font-medium text-stone-400 hover:bg-stone-800/80 hover:text-stone-200 transition-colors"
        >
          キャンセル
        </button>
      </div>
    </div>
  );
}
