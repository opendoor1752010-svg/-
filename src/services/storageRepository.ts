import { AppState, ThemeMode } from '../types/system';
import { DEFAULT_ACCENT_HEX, normalizeHex } from './accentTheme';
import { createEmptyShadowEchoState } from './shadowEchoEngine';
import {
  createDefaultAchievements,
  createDefaultSkills,
} from './systemEngine';

const STORAGE_KEY = 'solo_system_awakening_v4';
export const CURRENT_SCHEMA_VERSION = 4;

export interface SystemStorageRepository {
  loadState(): AppState;
  saveState(state: AppState): void;
  clearState(): AppState;
  exportStateJson(): string;
  validateAndImportJson(jsonText: string): {
    ok: boolean;
    state?: AppState;
    error?: string;
  };
}

export function createEmptyState(theme: ThemeMode = 'dark'): AppState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    initialized: false,
    theme,
    accentColor: DEFAULT_ACCENT_HEX,
    soundEnabled: true,
    soundVolume: 0.7,
    quietMode: false,
    player: null,
    domains: [],
    quests: [],
    penalties: [],
    dungeons: [],
    rareDungeons: [],
    skills: createDefaultSkills(),
    achievements: createDefaultAchievements(),
    examHistory: [],
    weaknessTopics: [],
    curseLedger: [],
    shadowEcho: createEmptyShadowEchoState(),
    logs: [],
  };
}

function hydrateStateShape(
  parsed: Partial<AppState>,
  fallbackTheme: ThemeMode = 'dark'
): AppState {
  const theme: ThemeMode = parsed.theme === 'day' ? 'day' : fallbackTheme;
  const accentColor = normalizeHex(parsed.accentColor);
  const soundEnabled = parsed.soundEnabled !== false;
  const quietMode = Boolean(parsed.quietMode);
  const soundVolume =
    typeof parsed.soundVolume === 'number' && Number.isFinite(parsed.soundVolume)
      ? Math.max(0, Math.min(1, parsed.soundVolume))
      : 0.7;
  const defaultAchievements = createDefaultAchievements();
  const savedAchMap = new Map(
    (Array.isArray(parsed.achievements) ? parsed.achievements : []).map((a) => [
      a.id,
      a,
    ])
  );
  const mergedAchievements = defaultAchievements.map((def) => {
    const existing = savedAchMap.get(def.id);
    return existing ? { ...def, ...existing } : def;
  });

  const player = parsed.player
    ? {
        ...parsed.player,
        cleanProofStreak: parsed.player.cleanProofStreak ?? 0,
        penaltiesSurvivedCount: parsed.player.penaltiesSurvivedCount ?? 0,
        recoveryQuestsCompleted: parsed.player.recoveryQuestsCompleted ?? 0,
        consecutiveFocusSessions: parsed.player.consecutiveFocusSessions ?? 0,
        rareDungeonsClearedCount: parsed.player.rareDungeonsClearedCount ?? 0,
      }
    : null;

  const penalties = Array.isArray(parsed.penalties)
    ? parsed.penalties.map((p) => ({
        ...p,
        deadlineAt:
          p.deadlineAt ??
          new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
      }))
    : [];

  const rawShadow = parsed.shadowEcho;
  const shadowEcho = {
    exams:
      rawShadow && typeof rawShadow.exams === 'object' && rawShadow.exams
        ? rawShadow.exams
        : {},
    dungeons:
      rawShadow && typeof rawShadow.dungeons === 'object' && rawShadow.dungeons
        ? rawShadow.dungeons
        : {},
    focus:
      rawShadow && typeof rawShadow.focus === 'object' && rawShadow.focus
        ? rawShadow.focus
        : {},
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    initialized: Boolean(parsed.initialized && player),
    theme,
    accentColor,
    soundEnabled,
    soundVolume,
    quietMode,
    player,
    domains: Array.isArray(parsed.domains) ? parsed.domains : [],
    quests: Array.isArray(parsed.quests) ? parsed.quests : [],
    penalties,
    dungeons: Array.isArray(parsed.dungeons) ? parsed.dungeons : [],
    rareDungeons: Array.isArray(parsed.rareDungeons)
      ? parsed.rareDungeons
      : [],
    skills:
      Array.isArray(parsed.skills) && parsed.skills.length > 0
        ? parsed.skills
        : createDefaultSkills(),
    achievements: mergedAchievements,
    examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
    weaknessTopics: Array.isArray(parsed.weaknessTopics)
      ? parsed.weaknessTopics
      : [],
    curseLedger: Array.isArray(parsed.curseLedger) ? parsed.curseLedger : [],
    shadowEcho,
    logs: Array.isArray(parsed.logs) ? parsed.logs : [],
  };
}

class LocalStorageSystemRepository implements SystemStorageRepository {
  loadState(): AppState {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem('solo_system_awakening_v3') ??
        window.localStorage.getItem('solo_system_awakening_v2');
      if (!raw) {
        return createEmptyState('dark');
      }
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (!parsed || typeof parsed !== 'object') {
        return createEmptyState('dark');
      }
      return hydrateStateShape(parsed, 'dark');
    } catch {
      return createEmptyState('dark');
    }
  }

  saveState(state: AppState): void {
    try {
      const payload: AppState = {
        ...state,
        schemaVersion: CURRENT_SCHEMA_VERSION,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  clearState(): AppState {
    let preservedTheme: ThemeMode = 'dark';
    try {
      const current = this.loadState();
      preservedTheme = current.theme;
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem('solo_system_awakening_v2');
      window.localStorage.removeItem('solo_system_awakening_v1');
    } catch {
      // Ignore storage errors
    }
    return createEmptyState(preservedTheme);
  }

  exportStateJson(): string {
    const state = this.loadState();
    return JSON.stringify(state, null, 2);
  }

  validateAndImportJson(jsonText: string): {
    ok: boolean;
    state?: AppState;
    error?: string;
  } {
    try {
      const parsed = JSON.parse(jsonText) as Partial<AppState>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'صيغة الملف غير صالحة كنسخة نظام.' };
      }
      if (!parsed.player || typeof parsed.player.name !== 'string') {
        return {
          ok: false,
          error: 'الملف لا يحتوي على ملف صياد صالح للاستعادة.',
        };
      }
      if (!Array.isArray(parsed.domains) || !Array.isArray(parsed.quests)) {
        return {
          ok: false,
          error: 'بنية المجالات أو المهام غير مكتملة في النسخة الاحتياطية.',
        };
      }
      const hydrated = hydrateStateShape(parsed, parsed.theme ?? 'dark');
      this.saveState(hydrated);
      return { ok: true, state: hydrated };
    } catch {
      return {
        ok: false,
        error: 'تعذر قراءة الملف. تأكد من اختيار ملف JSON صالح مُصدّر من النظام.',
      };
    }
  }
}

export const storageRepository: SystemStorageRepository =
  new LocalStorageSystemRepository();
