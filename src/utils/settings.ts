import { useCallback, useEffect, useState } from 'react';
import type { CameraMode } from '../scene';
import { soundManager } from './sound';

export interface AppSettings {
  soundEnabled: boolean;
  pieceAssist: boolean;
  defaultCameraMode: CameraMode;
}

const STORAGE_KEY = 'shogi_app_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  pieceAssist: false,
  defaultCameraMode: '3d',
};

function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean'
          ? parsed.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      pieceAssist:
        typeof parsed.pieceAssist === 'boolean'
          ? parsed.pieceAssist
          : DEFAULT_SETTINGS.pieceAssist,
      defaultCameraMode:
        parsed.defaultCameraMode === '2d' || parsed.defaultCameraMode === '3d'
          ? parsed.defaultCameraMode
          : DEFAULT_SETTINGS.defaultCameraMode,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  useEffect(() => {
    saveSettings(settings);
    soundManager.setEnabled(settings.soundEnabled);
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  return {
    settings,
    updateSettings,
  };
}
