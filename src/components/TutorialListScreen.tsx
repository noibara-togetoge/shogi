import { TUTORIAL_UNITS, type TutorialUnit } from '../data/tutorials';

interface UnitStats {
  completed: number;
  total: number;
  percent: number;
  isComplete: boolean;
}

interface TutorialListScreenProps {
  totalCompleted: number;
  totalSteps: number;
  overallPercent: number;
  getUnitStats: (unit: TutorialUnit) => UnitStats;
  onSelectUnit: (unitId: string) => void;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

export function TutorialListScreen({
  totalCompleted,
  totalSteps,
  overallPercent,
  getUnitStats,
  onSelectUnit,
  onBackHome,
  onOpenSettings,
}: TutorialListScreenProps) {
  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-gradient-to-b from-[#231913] via-[#1a130f] to-[#120d0a] text-stone-100">
      {/* Top Bar */}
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
          チュートリアル一覧
        </h1>

        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300 tabular-nums">
            {totalCompleted}/{totalSteps}
          </span>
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

      {/* Scrollable Unit Cards */}
      <main className="flex-1 overflow-y-auto px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto max-w-2xl">
          {/* Mini overall progress bar */}
          <div className="mb-4 rounded-2xl border border-amber-800/35 bg-stone-900/75 px-4 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-300">
                全体の達成度（どのUnitからでも挑戦OK）
              </span>
              <span className="font-extrabold text-amber-400 tabular-nums">
                {overallPercent}%
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {TUTORIAL_UNITS.map((unit) => {
              const stats = getUnitStats(unit);
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => onSelectUnit(unit.id)}
                  className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-md active:scale-[0.98] transition-all ${
                    stats.isComplete
                      ? 'border-amber-400/55 bg-gradient-to-br from-amber-950/50 via-stone-900/90 to-stone-950'
                      : 'border-stone-700/60 bg-stone-900/80 hover:border-amber-500/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-800/90 text-lg ring-1 ring-amber-500/25"
                          aria-hidden="true"
                        >
                          {unit.icon}
                        </span>
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-amber-300">
                          UNIT {unit.number}
                        </span>
                      </div>

                      {stats.isComplete ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-stone-950 shadow-sm">
                          <span aria-hidden="true">★</span>
                          <span>クリア</span>
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-stone-400 tabular-nums">
                          {stats.completed}/{stats.total}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-2.5 text-base font-extrabold text-amber-50 group-hover:text-amber-200">
                      {unit.title}
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold text-amber-300/80">
                      {unit.subtitle}
                    </p>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-stone-400">
                      {unit.description}
                    </p>
                  </div>

                  {/* Card Progress Bar */}
                  <div className="mt-3.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          stats.isComplete
                            ? 'bg-gradient-to-r from-amber-400 to-yellow-300'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${stats.percent}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
