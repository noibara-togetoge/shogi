import { useMemo, useState } from 'react';
import { TUTORIAL_UNITS } from './data/tutorials';
import { useTutorialProgress } from './utils/progress';
import { HomeScreen } from './components/HomeScreen';
import { TutorialListScreen } from './components/TutorialListScreen';
import { TutorialPlayScreen } from './components/TutorialPlayScreen';
import { FreePlayScreen } from './components/FreePlayScreen';

type Screen =
  | { kind: 'home' }
  | { kind: 'tutorial-list' }
  | { kind: 'tutorial-play'; unitId: string }
  | { kind: 'free-play' };

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const progress = useTutorialProgress();

  const activeUnitInfo = useMemo(() => {
    if (screen.kind !== 'tutorial-play') return null;
    const idx = TUTORIAL_UNITS.findIndex((u) => u.id === screen.unitId);
    const unit = idx >= 0 ? TUTORIAL_UNITS[idx] : TUTORIAL_UNITS[0];
    const nextUnit =
      idx >= 0 && idx + 1 < TUTORIAL_UNITS.length ? TUTORIAL_UNITS[idx + 1] : null;
    return { unit, nextUnit };
  }, [screen]);

  if (screen.kind === 'free-play') {
    return <FreePlayScreen onBackHome={() => setScreen({ kind: 'home' })} />;
  }

  if (screen.kind === 'tutorial-list') {
    return (
      <TutorialListScreen
        totalCompleted={progress.totalCompleted}
        totalSteps={progress.totalSteps}
        overallPercent={progress.overallPercent}
        getUnitStats={progress.getUnitStats}
        onSelectUnit={(unitId) => setScreen({ kind: 'tutorial-play', unitId })}
        onBackHome={() => setScreen({ kind: 'home' })}
      />
    );
  }

  if (screen.kind === 'tutorial-play' && activeUnitInfo) {
    return (
      <TutorialPlayScreen
        unit={activeUnitInfo.unit}
        nextUnit={activeUnitInfo.nextUnit}
        completedSet={progress.completedSet}
        onMarkStepCompleted={progress.markStepCompleted}
        onBackToList={() => setScreen({ kind: 'tutorial-list' })}
        onSelectUnit={(unitId) => setScreen({ kind: 'tutorial-play', unitId })}
      />
    );
  }

  return (
    <HomeScreen
      totalCompleted={progress.totalCompleted}
      totalSteps={progress.totalSteps}
      overallPercent={progress.overallPercent}
      completedUnitsCount={progress.completedUnitsCount}
      totalUnits={progress.totalUnits}
      onOpenTutorials={() => setScreen({ kind: 'tutorial-list' })}
      onOpenFreePlay={() => setScreen({ kind: 'free-play' })}
    />
  );
}

export default App;
