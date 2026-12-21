import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TSUME_PROBLEMS,
  getTsumeByDifficulty,
  type TsumeDifficulty,
} from '../data/tsume';

const STORAGE_KEY = 'shogi_tsume_progress_v1';
const VALID_TSUME_IDS = new Set(TSUME_PROBLEMS.map((p) => p.id));

function loadSolvedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is string => typeof id === 'string' && VALID_TSUME_IDS.has(id),
    );
  } catch {
    return [];
  }
}

function saveSolvedIds(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

export function useTsumeProgress() {
  const [solvedList, setSolvedList] = useState<string[]>(() => loadSolvedIds());

  useEffect(() => {
    saveSolvedIds(solvedList);
  }, [solvedList]);

  const solvedSet = useMemo(() => new Set(solvedList), [solvedList]);

  const markSolved = useCallback((id: string) => {
    if (!VALID_TSUME_IDS.has(id)) return;
    setSolvedList((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const resetProgress = useCallback(() => {
    setSolvedList([]);
  }, []);

  const getDifficultyStats = useCallback(
    (difficulty: TsumeDifficulty) => {
      const list = getTsumeByDifficulty(difficulty);
      const total = list.length;
      const solved = list.filter((p) => solvedSet.has(p.id)).length;
      return {
        solved,
        total,
        percent: total > 0 ? Math.round((solved / total) * 100) : 0,
      };
    },
    [solvedSet],
  );

  const totalProblems = TSUME_PROBLEMS.length;
  const totalSolved = solvedSet.size;
  const overallPercent =
    totalProblems > 0 ? Math.round((totalSolved / totalProblems) * 100) : 0;

  return {
    solvedSet,
    markSolved,
    resetProgress,
    getDifficultyStats,
    totalSolved,
    totalProblems,
    overallPercent,
  };
}
