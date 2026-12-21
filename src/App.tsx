import { useCallback, useMemo, useState } from 'react';
import { TUTORIAL_UNITS } from './data/tutorials';
import { TSUME_PROBLEMS, getTsumeByDifficulty } from './data/tsume';
import { useTutorialProgress } from './utils/progress';
import { useTsumeProgress } from './utils/tsumeProgress';
import { useSettings } from './utils/settings';
import { HomeScreen } from './components/HomeScreen';
import { TutorialListScreen } from './components/TutorialListScreen';
import { TutorialPlayScreen } from './components/TutorialPlayScreen';
import { TsumeListScreen } from './components/TsumeListScreen';
import { TsumePlayScreen } from './components/TsumePlayScreen';
import { BotPlayScreen } from './components/BotPlayScreen';
import { FreePlayScreen } from './components/FreePlayScreen';
import { SettingsModal } from './components/SettingsModal';

type Screen =
  | { kind: 'home' }
  | { kind: 'tutorial-list' }
  | { kind: 'tutorial-play'; unitId: string }
  | { kind: 'tsume-list' }
  | { kind: 'tsume-play'; problemId: string }
  | { kind: 'bot-play' }
  | { kind: 'free-play' };

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const [showSettings, setShowSettings] = useState(false);

  const tutorialProgress = useTutorialProgress();
  const tsumeProgress = useTsumeProgress();
  const { settings, updateSettings } = useSettings();

  const handleOpenSettings = useCallback(() => setShowSettings(true), []);

  const handleResetAllProgress = useCallback(() => {
    tutorialProgress.resetProgress();
    tsumeProgress.resetProgress();
  }, [tutorialProgress, tsumeProgress]);

  const activeUnitInfo = useMemo(() => {
    if (screen.kind !== 'tutorial-play') return null;
    const idx = TUTORIAL_UNITS.findIndex((u) => u.id === screen.unitId);
    const unit = idx >= 0 ? TUTORIAL_UNITS[idx] : TUTORIAL_UNITS[0];
    const nextUnit =
      idx >= 0 && idx + 1 < TUTORIAL_UNITS.length ? TUTORIAL_UNITS[idx + 1] : null;
    return { unit, nextUnit };
  }, [screen]);

  const activeTsumeInfo = useMemo(() => {
    if (screen.kind !== 'tsume-play') return null;
    const problem =
      TSUME_PROBLEMS.find((p) => p.id === screen.problemId) ?? TSUME_PROBLEMS[0];
    const sameDiff = getTsumeByDifficulty(problem.difficulty);
    const localIdx = sameDiff.findIndex((p) => p.id === problem.id);
    const globalIdx = TSUME_PROBLEMS.findIndex((p) => p.id === problem.id);
    const nextProblem =
      globalIdx >= 0 && globalIdx + 1 < TSUME_PROBLEMS.length
        ? TSUME_PROBLEMS[globalIdx + 1]
        : null;
    return {
      problem,
      problemNumber: localIdx >= 0 ? localIdx + 1 : 1,
      nextProblem,
    };
  }, [screen]);

  let content: React.ReactNode;

  if (screen.kind === 'free-play') {
    content = (
      <FreePlayScreen
        defaultCameraMode={settings.defaultCameraMode}
        pieceAssist={settings.pieceAssist}
        onBackHome={() => setScreen({ kind: 'home' })}
        onOpenSettings={handleOpenSettings}
      />
    );
  } else if (screen.kind === 'bot-play') {
    content = (
      <BotPlayScreen
        defaultCameraMode={settings.defaultCameraMode}
        pieceAssist={settings.pieceAssist}
        onBackHome={() => setScreen({ kind: 'home' })}
        onOpenSettings={handleOpenSettings}
      />
    );
  } else if (screen.kind === 'tsume-list') {
    content = (
      <TsumeListScreen
        solvedSet={tsumeProgress.solvedSet}
        totalSolved={tsumeProgress.totalSolved}
        totalProblems={tsumeProgress.totalProblems}
        getDifficultyStats={tsumeProgress.getDifficultyStats}
        onSelectProblem={(problemId) => setScreen({ kind: 'tsume-play', problemId })}
        onBackHome={() => setScreen({ kind: 'home' })}
        onOpenSettings={handleOpenSettings}
      />
    );
  } else if (screen.kind === 'tsume-play' && activeTsumeInfo) {
    content = (
      <TsumePlayScreen
        problem={activeTsumeInfo.problem}
        problemNumber={activeTsumeInfo.problemNumber}
        nextProblem={activeTsumeInfo.nextProblem}
        defaultCameraMode={settings.defaultCameraMode}
        pieceAssist={settings.pieceAssist}
        onMarkSolved={tsumeProgress.markSolved}
        onSelectProblem={(problemId) => setScreen({ kind: 'tsume-play', problemId })}
        onBackToList={() => setScreen({ kind: 'tsume-list' })}
        onOpenSettings={handleOpenSettings}
      />
    );
  } else if (screen.kind === 'tutorial-list') {
    content = (
      <TutorialListScreen
        totalCompleted={tutorialProgress.totalCompleted}
        totalSteps={tutorialProgress.totalSteps}
        overallPercent={tutorialProgress.overallPercent}
        getUnitStats={tutorialProgress.getUnitStats}
        onSelectUnit={(unitId) => setScreen({ kind: 'tutorial-play', unitId })}
        onBackHome={() => setScreen({ kind: 'home' })}
        onOpenSettings={handleOpenSettings}
      />
    );
  } else if (screen.kind === 'tutorial-play' && activeUnitInfo) {
    content = (
      <TutorialPlayScreen
        unit={activeUnitInfo.unit}
        nextUnit={activeUnitInfo.nextUnit}
        completedSet={tutorialProgress.completedSet}
        defaultCameraMode={settings.defaultCameraMode}
        pieceAssist={settings.pieceAssist}
        onMarkStepCompleted={tutorialProgress.markStepCompleted}
        onBackToList={() => setScreen({ kind: 'tutorial-list' })}
        onSelectUnit={(unitId) => setScreen({ kind: 'tutorial-play', unitId })}
        onOpenSettings={handleOpenSettings}
      />
    );
  } else {
    content = (
      <HomeScreen
        tutorialCompleted={tutorialProgress.totalCompleted}
        tutorialTotal={tutorialProgress.totalSteps}
        tutorialPercent={tutorialProgress.overallPercent}
        completedUnitsCount={tutorialProgress.completedUnitsCount}
        totalUnits={tutorialProgress.totalUnits}
        tsumeSolved={tsumeProgress.totalSolved}
        tsumeTotal={tsumeProgress.totalProblems}
        tsumePercent={tsumeProgress.overallPercent}
        onOpenTutorials={() => setScreen({ kind: 'tutorial-list' })}
        onOpenTsume={() => setScreen({ kind: 'tsume-list' })}
        onOpenBotPlay={() => setScreen({ kind: 'bot-play' })}
        onOpenFreePlay={() => setScreen({ kind: 'free-play' })}
        onOpenSettings={handleOpenSettings}
      />
    );
  }

  return (
    <>
      {content}
      {showSettings && (
        <SettingsModal
          settings={settings}
          onUpdate={updateSettings}
          onResetAllProgress={handleResetAllProgress}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  );
}

export default App;
