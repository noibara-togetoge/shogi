import { useCallback, useEffect, useMemo, useState } from 'react';
import { ALL_TUTORIAL_STEPS, TUTORIAL_UNITS, type TutorialUnit } from '../data/tutorials';

const STORAGE_KEY = 'shogi_tutorial_progress_v1';

const VALID_STEP_IDS = new Set(ALL_TUTORIAL_STEPS.map((s) => s.id));

function loadCompletedStepIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is string => typeof id === 'string' && VALID_STEP_IDS.has(id),
    );
  } catch {
    return [];
  }
}

function saveCompletedStepIds(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function useTutorialProgress() {
  const [completedList, setCompletedList] = useState<string[]>(() =>
    loadCompletedStepIds(),
  );

  useEffect(() => {
    saveCompletedStepIds(completedList);
  }, [completedList]);

  const completedSet = useMemo(() => new Set(completedList), [completedList]);

  const markStepCompleted = useCallback((stepId: string) => {
    if (!VALID_STEP_IDS.has(stepId)) return;
    setCompletedList((prev) => (prev.includes(stepId) ? prev : [...prev, stepId]));
  }, []);

  const resetProgress = useCallback(() => {
    setCompletedList([]);
  }, []);

  const getUnitStats = useCallback(
    (unit: TutorialUnit) => {
      const total = unit.steps.length;
      const completed = unit.steps.filter((s) => completedSet.has(s.id)).length;
      return {
        completed,
        total,
        percent: total > 0 ? Math.round((completed / total) * 100) : 0,
        isComplete: completed === total && total > 0,
      };
    },
    [completedSet],
  );

  const completedUnitsCount = useMemo(
    () => TUTORIAL_UNITS.filter((u) => getUnitStats(u).isComplete).length,
    [getUnitStats],
  );

  const totalSteps = ALL_TUTORIAL_STEPS.length;
  const totalCompleted = completedSet.size;
  const overallPercent =
    totalSteps > 0 ? Math.round((totalCompleted / totalSteps) * 100) : 0;

  return {
    completedSet,
    markStepCompleted,
    resetProgress,
    getUnitStats,
    completedUnitsCount,
    totalUnits: TUTORIAL_UNITS.length,
    totalCompleted,
    totalSteps,
    overallPercent,
  };
}
