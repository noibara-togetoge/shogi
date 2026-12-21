interface HomeScreenProps {
  tutorialCompleted: number;
  tutorialTotal: number;
  tutorialPercent: number;
  completedUnitsCount: number;
  totalUnits: number;
  tsumeSolved: number;
  tsumeTotal: number;
  tsumePercent: number;
  onOpenTutorials: () => void;
  onOpenTsume: () => void;
  onOpenBotPlay: () => void;
  onOpenFreePlay: () => void;
  onOpenSettings: () => void;
}

export function HomeScreen({
  tutorialCompleted,
  tutorialTotal,
  tutorialPercent,
  completedUnitsCount,
  totalUnits,
  tsumeSolved,
  tsumeTotal,
  tsumePercent,
  onOpenTutorials,
  onOpenTsume,
  onOpenBotPlay,
  onOpenFreePlay,
  onOpenSettings,
}: HomeScreenProps) {
  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-y-auto bg-gradient-to-b from-[#231913] via-[#1a130f] to-[#120d0a] text-stone-100">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-8">
        {/* Top utility row with Settings button */}
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="設定をひらく"
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-700/40 bg-stone-900/85 px-3 py-1.5 text-xs font-bold text-amber-100 shadow-sm hover:bg-stone-800 active:scale-95 transition-all"
          >
            <span aria-hidden="true">⚙️</span>
            <span>設定</span>
          </button>
        </div>

        {/* Hero Header */}
        <header className="mt-1 flex flex-col items-center text-center">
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

        {/* Overall Progress Summary Card */}
        <section
          aria-label="学習進捗サマリー"
          className="mt-5 grid grid-cols-1 gap-3 rounded-2xl border border-amber-700/35 bg-stone-900/80 p-4 shadow-lg shadow-black/30 backdrop-blur-sm sm:grid-cols-2"
        >
          {/* Tutorial Progress */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-sm leading-none" aria-hidden="true">
                  📚
                </span>
                <span className="text-xs font-bold tracking-wide text-amber-100">
                  チュートリアル
                </span>
              </div>
              <span className="text-xs font-extrabold text-amber-400 tabular-nums">
                {tutorialCompleted}/{tutorialTotal} ({tutorialPercent}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-300 transition-all duration-500"
                style={{ width: `${tutorialPercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-stone-400">
              {completedUnitsCount}/{totalUnits} ユニット完了
            </p>
          </div>

          {/* Tsume Progress */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-sm leading-none" aria-hidden="true">
                  🧩
                </span>
                <span className="text-xs font-bold tracking-wide text-rose-100">
                  詰将棋クリア
                </span>
              </div>
              <span className="text-xs font-extrabold text-rose-300 tabular-nums">
                {tsumeSolved}/{tsumeTotal}問 ({tsumePercent}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300 transition-all duration-500"
                style={{ width: `${tsumePercent}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-stone-400">
              {tsumeSolved === tsumeTotal
                ? '全30問制覇おめでとう！'
                : '1手・3手・5手詰めに挑戦しよう'}
            </p>
          </div>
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

          {/* Mode 2: Tsume Shogi */}
          <button
            type="button"
            onClick={onOpenTsume}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-rose-500/45 bg-gradient-to-br from-rose-950/55 via-stone-900/90 to-stone-950 p-4 text-left shadow-lg shadow-black/30 hover:border-rose-400 active:scale-[0.98] transition-all sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/20 text-2xl ring-1 ring-rose-400/40">
                🧩
              </div>
              <span className="rounded-full border border-rose-400/40 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-200 tabular-nums">
                {tsumeSolved === tsumeTotal
                  ? '★ 全30問クリア'
                  : `${tsumeSolved}/${tsumeTotal}問`}
              </span>
            </div>

            <div className="mt-3">
              <h2 className="text-base font-extrabold text-rose-50 group-hover:text-white sm:text-lg">
                詰将棋
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                1手・3手・5手詰めの厳選30問！実戦で役立つ詰みの手筋をパズル感覚で鍛えます。
              </p>
            </div>

            <div className="mt-3 flex items-center text-xs font-bold text-rose-300">
              <span>パズルに挑戦する</span>
              <span className="ml-1 transition-transform group-hover:translate-x-1">
                →
              </span>
            </div>
          </button>

          {/* Mode 3: Bot Battle */}
          <button
            type="button"
            onClick={onOpenBotPlay}
            className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-sky-500/45 bg-gradient-to-br from-sky-950/55 via-stone-900/90 to-stone-950 p-4 text-left shadow-lg shadow-black/30 hover:border-sky-400 active:scale-[0.98] transition-all sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/20 text-2xl ring-1 ring-sky-400/40">
                🤖
              </div>
              <span className="rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-bold text-sky-200">
                Lv.1〜3・駒落ち
              </span>
            </div>

            <div className="mt-3">
              <h2 className="text-base font-extrabold text-sky-50 group-hover:text-white sm:text-lg">
                Bot対戦
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                入門から3手読みAIまで3段階の強さ＆駒落ち対応。後手視点や「待った」も使えます。
              </p>
            </div>

            <div className="mt-3 flex items-center text-xs font-bold text-sky-300">
              <span>AIと対局する</span>
              <span className="ml-1 transition-transform group-hover:translate-x-1">
                →
              </span>
            </div>
          </button>

          {/* Mode 4: Free Play */}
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
        </main>
      </div>
    </div>
  );
}
