import { useState } from 'react';
import {
  TSUME_DIFFICULTY_META,
  getTsumeByDifficulty,
  type TsumeDifficulty,
} from '../data/tsume';

interface DifficultyStats {
  solved: number;
  total: number;
  percent: number;
}

interface TsumeListScreenProps {
  solvedSet: ReadonlySet<string>;
  totalSolved: number;
  totalProblems: number;
  getDifficultyStats: (difficulty: TsumeDifficulty) => DifficultyStats;
  onSelectProblem: (problemId: string) => void;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

const DIFFICULTIES: TsumeDifficulty[] = ['beginner', 'intermediate', 'advanced'];

export function TsumeListScreen({
  solvedSet,
  totalSolved,
  totalProblems,
  getDifficultyStats,
  onSelectProblem,
  onBackHome,
  onOpenSettings,
}: TsumeListScreenProps) {
  const [activeTab, setActiveTab] = useState<TsumeDifficulty>('beginner');

  const problems = getTsumeByDifficulty(activeTab);
  const currentStats = getDifficultyStats(activeTab);
  const meta = TSUME_DIFFICULTY_META[activeTab];

  const barGradient =
    activeTab === 'beginner'
      ? 'from-emerald-500 to-teal-300'
      : activeTab === 'intermediate'
        ? 'from-amber-500 to-yellow-300'
        : 'from-rose-500 to-orange-300';

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-gradient-to-b from-[#231913] via-[#1a130f] to-[#120d0a] text-stone-100">
      {/* Header */}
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
          詰将棋パズル
        </h1>

        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300 tabular-nums">
            {totalSolved}/{totalProblems}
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

      {/* Difficulty Tabs */}
      <div className="shrink-0 border-b border-amber-900/30 bg-stone-950/75 px-3 py-2.5 sm:px-6">
        <div className="mx-auto grid max-w-2xl grid-cols-3 gap-2" role="tablist">
          {DIFFICULTIES.map((diff) => {
            const dMeta = TSUME_DIFFICULTY_META[diff];
            const dStats = getDifficultyStats(diff);
            const active = activeTab === diff;
            return (
              <button
                key={diff}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(diff)}
                className={`flex flex-col items-center rounded-xl border px-2 py-2 text-center transition-all active:scale-95 ${
                  active
                    ? diff === 'beginner'
                      ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-100 shadow-md'
                      : diff === 'intermediate'
                        ? 'border-amber-400/70 bg-amber-500/20 text-amber-100 shadow-md'
                        : 'border-rose-400/70 bg-rose-500/20 text-rose-100 shadow-md'
                    : 'border-stone-800 bg-stone-900/70 text-stone-400 hover:bg-stone-800/80 hover:text-stone-200'
                }`}
              >
                <span className="text-xs font-extrabold sm:text-sm">
                  {dMeta.shortLabel}
                </span>
                <span className="mt-0.5 text-[10px] font-bold opacity-85 tabular-nums">
                  {dStats.solved}/{dStats.total} クリア
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main List */}
      <main className="flex-1 overflow-y-auto px-4 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="mx-auto max-w-2xl">
          {/* Active Difficulty Progress */}
          <div className="mb-4 rounded-2xl border border-amber-800/35 bg-stone-900/75 px-4 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-200">{meta.label} の進捗</span>
              <span className="font-extrabold text-amber-300 tabular-nums">
                {currentStats.solved}/{currentStats.total} ({currentStats.percent}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-800">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${barGradient} transition-all duration-500`}
                style={{ width: `${currentStats.percent}%` }}
              />
            </div>
          </div>

          {/* Problem Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {problems.map((problem, index) => {
              const solved = solvedSet.has(problem.id);
              return (
                <button
                  key={problem.id}
                  type="button"
                  onClick={() => onSelectProblem(problem.id)}
                  className={`group flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left shadow-sm active:scale-[0.98] transition-all ${
                    solved
                      ? 'border-emerald-400/50 bg-gradient-to-br from-emerald-950/45 via-stone-900/90 to-stone-950'
                      : 'border-stone-700/60 bg-stone-900/80 hover:border-amber-500/50'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums ${
                        solved
                          ? 'bg-emerald-500 text-stone-950 shadow-sm'
                          : 'bg-stone-800 text-amber-300 ring-1 ring-amber-500/30'
                      }`}
                    >
                      {solved ? '✓' : `#${index + 1}`}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-stone-400">
                          第{index + 1}問・{problem.movesToMate}手詰め
                        </span>
                      </div>
                      <h2 className="truncate text-sm font-extrabold text-amber-50 group-hover:text-amber-200">
                        {problem.title}
                      </h2>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      solved
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-stone-800 text-stone-400 group-hover:text-amber-300'
                    }`}
                  >
                    {solved ? 'クリア済' : '挑戦 →'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
