interface HomeScreenProps {
  totalCompleted: number;
  totalSteps: number;
  overallPercent: number;
  completedUnitsCount: number;
  totalUnits: number;
  onOpenTutorials: () => void;
  onOpenFreePlay: () => void;
}

export function HomeScreen({
  totalCompleted,
  totalSteps,
  overallPercent,
  completedUnitsCount,
  totalUnits,
  onOpenTutorials,
  onOpenFreePlay,
}: HomeScreenProps) {
  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-y-auto bg-gradient-to-b from-[#231913] via-[#1a130f] to-[#120d0a] text-stone-100">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-10">
        {/* Hero Header */}
        <header className="flex flex-col items-center text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-200 via-amber-300 to-amber-500 shadow-lg shadow-amber-900/40">
            <span className="font-serif text-3xl font-black text-stone-950 leading-none">
              玉
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-wider text-amber-100 sm:text-3xl">
            3D将棋
          </h1>
          <p className="mt-1 text-xs font-medium text-amber-200/70 sm:text-sm">
            はじめてでも楽しく学べる・遊べる将棋アプリ
          </p>
        </header>

        {/* Overall Tutorial Progress Card */}
        <section
          aria-label="チュートリアル進捗"
          className="mt-5 rounded-2xl border border-amber-700/35 bg-stone-900/80 p-4 shadow-lg shadow-black/30 backdrop-blur-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-base leading-none" aria-hidden="true">
                📚
              </span>
              <span className="text-xs font-bold tracking-wide text-amber-100 sm:text-sm">
                チュートリアル進捗
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-sm font-extrabold text-amber-400">
                {overallPercent}%
              </span>
              <span className="text-xs text-stone-400">
                ({totalCompleted}/{totalSteps} ステップ)
              </span>
            </div>
          </div>

          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 transition-all duration-500"
              style={{ width: `${overallPercent}%` }}
            />
          </div>

          <p className="mt-2 text-[11px] text-stone-400">
            {completedUnitsCount === totalUnits
              ? '全ユニット制覇おめでとうございます！フリー対局も楽しもう！'
              : `${completedUnitsCount}/${totalUnits} ユニット完了 — 1レッスン1〜2分でサクッと学べます`}
          </p>
        </section>

        {/* Mode Selection Grid */}
        <main className="mt-5 grid flex-1 grid-cols-1 content-start gap-3 sm:grid-cols-2 sm:gap-4">
          {/* Mode 1: Tutorial */}
          <button
            type="button"
            onClick={onOpenTutorials}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-500/50 bg-gradient-to-br from-amber-950/70 via-stone-900/90 to-stone-950 p-4 text-left shadow-lg shadow-amber-950/30 hover:border-amber-400 active:scale-[0.98] transition-all sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/20 text-2xl ring-1 ring-amber-400/40">
                🎓
              </div>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 tabular-nums">
                {completedUnitsCount === totalUnits
                  ? '★ 全クリア'
                  : `${completedUnitsCount}/${totalUnits} 完了`}
              </span>
            </div>

            <div className="mt-3">
              <h2 className="text-base font-extrabold text-amber-100 group-hover:text-amber-50 sm:text-lg">
                チュートリアル
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                Unit 1〜8のステップ形式で、駒の動き・成り・反則・詰みまで実践しながら覚えます。
              </p>
            </div>

            <div className="mt-3 flex items-center text-xs font-bold text-amber-400">
              <span>レッスンをはじめる</span>
              <span className="ml-1 transition-transform group-hover:translate-x-1">
                →
              </span>
            </div>
          </button>

          {/* Mode 2: Free Play */}
          <button
            type="button"
            onClick={onOpenFreePlay}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/40 via-stone-900/90 to-stone-950 p-4 text-left shadow-lg shadow-black/30 hover:border-emerald-400/60 active:scale-[0.98] transition-all sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-2xl ring-1 ring-emerald-400/35">
                ♟️
              </div>
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                1人2役
              </span>
            </div>

            <div className="mt-3">
              <h2 className="text-base font-extrabold text-stone-100 group-hover:text-white sm:text-lg">
                フリー対局
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                3D将棋盤で先手・後手を交互に指して遊べます。友達との対局や練習にも最適です。
              </p>
            </div>

            <div className="mt-3 flex items-center text-xs font-bold text-emerald-400">
              <span>対局盤をひらく</span>
              <span className="ml-1 transition-transform group-hover:translate-x-1">
                →
              </span>
            </div>
          </button>

          {/* Mode 3: Tsume Shogi (Coming soon) */}
          <div
            aria-disabled="true"
            className="relative flex flex-col justify-between rounded-2xl border border-stone-800 bg-stone-900/45 p-4 text-left opacity-60 sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-800 text-2xl">
                🧩
              </div>
              <span className="rounded-full border border-stone-700 bg-stone-800 px-2.5 py-0.5 text-[11px] font-bold text-stone-400">
                準備中
              </span>
            </div>

            <div className="mt-3">
              <h2 className="text-base font-bold text-stone-300 sm:text-lg">
                詰将棋
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-400">
                1手詰み〜3手詰みのパズル問題で終盤力を鍛えられます。
              </p>
            </div>
          </div>

          {/* Mode 4: Bot Battle (Coming soon) */}
          <div
            aria-disabled="true"
            className="relative flex flex-col justify-between rounded-2xl border border-stone-800 bg-stone-900/45 p-4 text-left opacity-60 sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-800 text-2xl">
                🤖
              </div>
              <span className="rounded-full border border-stone-700 bg-stone-800 px-2.5 py-0.5 text-[11px] font-bold text-stone-400">
                準備中
              </span>
            </div>

            <div className="mt-3">
              <h2 className="text-base font-bold text-stone-300 sm:text-lg">
                Bot対戦
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-400">
                やさしいAIから本格AIまでレベルを選んで対戦できます。
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
