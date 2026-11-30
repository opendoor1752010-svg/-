import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  CheckSquare,
  ClipboardCheck,
  Layers,
  Moon,
  ScrollText,
  Sun,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AppScreen,
  AppState,
  DomainColor,
  DomainIconKey,
  DomainItem,
  DungeonBoss,
  DungeonMilestone,
  ExamAttempt,
  ExamQuestion,
  MotivationStyle,
  ObservationPing,
  OnboardingInput,
  PeakWindow,
  PenaltyTask,
  PlayerProfile,
  ProofAttachment,
  QuestItem,
  QuestProof,
  QuestTab,
  RareDungeonItem,
  StatKey,
  ThemeMode,
  WeaknessTopicStat,
} from './types/system';
import {
  createEmptyState,
  storageRepository,
} from './services/storageRepository';
import {
  DIFFICULTY_STAMINA_COST,
  DUNGEON_SUMMON_STAMINA_COST,
  QUEST_SYNC_COOLDOWN_MS,
  STAT_META,
  activateOverdriveMode,
  applyDomainExp,
  applyExpAndLevels,
  applyTitleGovernance,
  buildInitialStateFromOnboarding,
  buildSystemProofSeal,
  computeDungeonSummonCooldownMs,
  computePlayerStatModifiers,
  computeQuestExpBreakdown,
  computeQuestExpReward,
  computeQuestMinFocusMinutes,
  computeRecoveryCooldownMs,
  createEmptyProof,
  createLog,
  createSystemPenaltyTask,
  domainExpForLevel,
  evaluateAchievements,
  evaluateBurnoutTrigger,
  evaluateDungeonSummonEligibility,
  evaluateRecoveryEligibility,
  formatCountdownMs,
  generateRecoveryQuestsForWeakTopics,
  generateSecretQuestForPlayer,
  generateSystemDailyQuests,
  generateSystemDungeonBoss,
  getRankBadgeClasses,
  isBurnoutShieldActive,
  uid,
  updateDailyStreak,
  verifyQuestProofSubmission,
} from './services/systemEngine';
import {
  DEFAULT_ACCENT_HEX,
  applySystemAccentCssVars,
  normalizeHex,
} from './services/accentTheme';
import {
  installGlobalUiSoundEngine,
  playSystemSound,
  setSoundPreferences,
} from './services/soundEffects';
import {
  formatDurationSecondsArabic,
  maybeDropRareDungeonKey,
} from './services/rareDungeonEngine';
import {
  getActiveCurseTopicCounts,
  processRunMistakesAndRedemptions,
} from './services/curseLedgerEngine';
import {
  ExamShadowComparison,
  evaluateAndRecordDungeonShadow,
  evaluateAndRecordExamShadow,
  evaluateAndRecordFocusShadow,
} from './services/shadowEchoEngine';
import {
  MAX_OBSERVATION_PINGS_PER_CYCLE,
  OBSERVATION_COOLDOWN_MS,
  OBSERVATION_CYCLE_MS,
  evaluateObservationPing,
} from './services/observationEngine';
import { BootScreen } from './components/BootScreen';
import { OnboardingWizard } from './components/OnboardingWizard';
import { StatusWindow } from './components/StatusWindow';
import { QuestsDungeons } from './components/QuestsDungeons';
import { ExamsWeaknessRadar } from './components/ExamsWeaknessRadar';
import { DomainsSkillTree } from './components/DomainsSkillTree';
import { SystemLogSettings } from './components/SystemLogSettings';
import { FocusTimerModal } from './components/FocusTimerModal';
import { LevelUpInfo, LevelUpOverlay } from './components/LevelUpOverlay';
import {
  ProofSubmissionModal,
  ProofTarget,
} from './components/ProofSubmissionModal';
import { RareKeyDropOverlay } from './components/RareKeyDropOverlay';
import { RareDungeonRunModal } from './components/RareDungeonRunModal';
import {
  RareDungeonClearInfo,
  RareDungeonClearOverlay,
} from './components/RareDungeonClearOverlay';
import { ObservationPingHud } from './components/ObservationPingHud';
import {
  DungeonTrialModal,
  DungeonTrialResult,
} from './components/DungeonTrialModal';

type AppViewMode = 'boot' | 'onboarding' | 'app';

export default function App() {
  const [state, setState] = useState<AppState>(() => storageRepository.loadState());
  const [viewMode, setViewMode] = useState<AppViewMode>('boot');
  const [isRerunOnboarding, setIsRerunOnboarding] = useState(false);
  const [activeScreen, setActiveScreen] = useState<AppScreen>('status');
  const [questInitialTab, setQuestInitialTab] = useState<QuestTab>('daily');
  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [focusQuestId, setFocusQuestId] = useState<string | null>(null);
  const [focusPenaltyId, setFocusPenaltyId] = useState<string | null>(null);
  const [proofTarget, setProofTarget] = useState<ProofTarget | null>(null);
  const [levelUpInfo, setLevelUpInfo] = useState<LevelUpInfo | null>(null);
  const [droppedRareKey, setDroppedRareKey] = useState<RareDungeonItem | null>(
    null
  );
  const [activeRareDungeonRun, setActiveRareDungeonRun] =
    useState<RareDungeonItem | null>(null);
  const [activeDungeonTrialBoss, setActiveDungeonTrialBoss] =
    useState<DungeonBoss | null>(null);
  const [isExamRunningInTab, setIsExamRunningInTab] = useState(false);
  const [rareDungeonClearInfo, setRareDungeonClearInfo] =
    useState<RareDungeonClearInfo | null>(null);
  const [pendingLevelUpAfterRare, setPendingLevelUpAfterRare] =
    useState<LevelUpInfo | null>(null);
  const [activeObservationPing, setActiveObservationPing] =
    useState<ObservationPing | null>(null);
  const [hudToast, setHudToast] = useState<{
    message: string;
    tone: 'cyan' | 'gold' | 'crimson';
  } | null>(null);

  const observationTrackerRef = useRef({
    lastPingMs: 0,
    cycleStartMs: Date.now(),
    countInCycle: 0,
    lastProgressMs: Date.now(),
  });

  // Sync Tailwind dark class and dynamic System Accent CSS variables on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    applySystemAccentCssVars(state.accentColor, state.theme);
  }, [state.theme, state.accentColor]);

  // Persist to LocalStorage repository whenever state changes
  useEffect(() => {
    storageRepository.saveState(state);
  }, [state]);

  // Sync Web Audio preferences & install universal UI sound listener
  useEffect(() => {
    setSoundPreferences(state.soundEnabled, state.soundVolume);
  }, [state.soundEnabled, state.soundVolume]);

  useEffect(() => {
    setSoundPreferences(state.soundEnabled, state.soundVolume);
    return installGlobalUiSoundEngine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'cyan' | 'gold' | 'crimson' = 'cyan') => {
      setHudToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!hudToast) return;
    const timer = window.setTimeout(() => setHudToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [hudToast]);

  const isFocusedActivity =
    focusModalOpen ||
    Boolean(activeRareDungeonRun) ||
    Boolean(activeDungeonTrialBoss) ||
    isExamRunningInTab;

  const markRealProgress = useCallback(() => {
    observationTrackerRef.current.lastProgressMs = Date.now();
  }, []);

  const triggerObservationCheck = useCallback(
    (
      triggerReason:
        | 'linger'
        | 'swift_completion'
        | 'deadline_check'
        | 'navigation'
    ) => {
      if (viewMode !== 'app' || !state.initialized || !state.player) return;
      const nowMs = Date.now();
      const tracker = observationTrackerRef.current;

      if (nowMs - tracker.cycleStartMs >= OBSERVATION_CYCLE_MS) {
        tracker.cycleStartMs = nowMs;
        tracker.countInCycle = 0;
      }

      if (tracker.countInCycle >= MAX_OBSERVATION_PINGS_PER_CYCLE) return;
      if (nowMs - tracker.lastPingMs < OBSERVATION_COOLDOWN_MS) return;

      const ping = evaluateObservationPing({
        player: state.player,
        quests: state.quests,
        penalties: state.penalties,
        weaknessTopics: state.weaknessTopics,
        curseLedger: state.curseLedger,
        triggerReason,
        nowMs,
      });

      if (!ping) return;

      tracker.lastPingMs = nowMs;
      tracker.countInCycle += 1;
      setActiveObservationPing(ping);
      setState((prev) => ({
        ...prev,
        logs: [
          createLog(
            'observation',
            'مراقبة النظام',
            `${ping.message}${ping.subtext ? ` — ${ping.subtext}` : ''}`,
            ping.createdAt
          ),
          ...prev.logs,
        ].slice(0, 120),
      }));

      if (!isFocusedActivity && state.soundEnabled && !state.quietMode) {
        playSystemSound('observation', state.soundEnabled, state.soundVolume);
      }
    },
    [
      viewMode,
      state.initialized,
      state.player,
      state.quests,
      state.penalties,
      state.weaknessTopics,
      state.curseLedger,
      state.soundEnabled,
      state.soundVolume,
      state.quietMode,
      isFocusedActivity,
    ]
  );

  // Auto-dismiss observation HUD ping cleanly
  useEffect(() => {
    if (!activeObservationPing) return;
    const timer = window.setTimeout(() => setActiveObservationPing(null), 8500);
    return () => window.clearTimeout(timer);
  }, [activeObservationPing]);

  // Background low-probability observation checks (never on first arrival)
  useEffect(() => {
    if (viewMode !== 'app' || !state.initialized || !state.player) return;
    const interval = window.setInterval(() => {
      const idleMs = Date.now() - observationTrackerRef.current.lastProgressMs;
      if (idleMs >= 42000) {
        triggerObservationCheck('linger');
      } else {
        triggerObservationCheck('deadline_check');
      }
    }, 45000);
    return () => window.clearInterval(interval);
  }, [viewMode, state.initialized, state.player, triggerObservationCheck]);

  const openRareDungeonsTab = useCallback(() => {
    setQuestInitialTab('rare_dungeons');
    setActiveScreen('quests');
  }, []);

  const handleContinueExisting = useCallback(() => {
    setViewMode('app');
  }, []);

  const handleStartOnboarding = () => {
    setIsRerunOnboarding(false);
    setViewMode('onboarding');
  };

  const handleCompleteOnboarding = (input: OnboardingInput) => {
    const nextState = buildInitialStateFromOnboarding(input, state.theme);
    setState({
      ...nextState,
      soundEnabled: state.soundEnabled,
      soundVolume: state.soundVolume,
      quietMode: state.quietMode,
    });
    setActiveScreen('status');
    setViewMode('app');
    markRealProgress();
    playSystemSound('overdrive');
    showToast('تم تفعيل نافذة الحالة وإسناد مهام النظام بنجاح', 'cyan');
  };

  const handleResetAll = () => {
    const fresh = storageRepository.clearState();
    setState({
      ...fresh,
      theme: state.theme,
      accentColor: DEFAULT_ACCENT_HEX,
      soundEnabled: state.soundEnabled,
      soundVolume: state.soundVolume,
      quietMode: state.quietMode,
    });
    setActiveObservationPing(null);
    setActiveScreen('status');
    setViewMode('boot');
  };

  const handleImportBackup = (importedState: AppState) => {
    setState({
      ...importedState,
      logs: [
        createLog(
          'system',
          'استعادة نسخة احتياطية',
          `تمت استعادة تقدم الصياد "${importedState.player?.name ?? ''}" بنجاح.`
        ),
        ...importedState.logs,
      ],
    });
    setActiveScreen('status');
    setViewMode('app');
    playSystemSound('success', importedState.soundEnabled, importedState.soundVolume);
    showToast('تمت استعادة النسخة الاحتياطية بنجاح', 'gold');
  };

  const handleToggleTheme = (theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }));
  };

  const handleChangeAccentColor = (hex: string) => {
    const normalized = normalizeHex(hex);
    setState((prev) => ({ ...prev, accentColor: normalized }));
  };

  const handleToggleSound = (soundEnabled: boolean) => {
    setSoundPreferences(soundEnabled, state.soundVolume);
    setState((prev) => ({ ...prev, soundEnabled }));
    if (soundEnabled) {
      playSystemSound('toggle', true, state.soundVolume);
    }
    showToast(
      soundEnabled ? 'تم تفعيل محرك صوت النظام' : 'تم كتم صوت النظام',
      'cyan'
    );
  };

  const handleChangeSoundVolume = (soundVolume: number) => {
    const clamped = Math.max(0, Math.min(1, soundVolume));
    setSoundPreferences(state.soundEnabled, clamped);
    setState((prev) => ({ ...prev, soundVolume: clamped }));
  };

  const handleToggleQuietMode = (quietMode: boolean) => {
    setState((prev) => ({ ...prev, quietMode }));
    showToast(
      quietMode
        ? 'تم تفعيل الوضع الهادئ لإشعارات المراقبة'
        : 'تم إعادة الوضع القياسي لإشعارات المراقبة',
      'cyan'
    );
  };

  // --- Stat Allocation (Triggers PER Secret Quest reveal if threshold met) ---
  const handleAllocateStat = (stat: StatKey) => {
    let secretRevealed = false;
    setState((prev) => {
      if (!prev.player || prev.player.statPoints <= 0) return prev;
      const newVal = prev.player.stats[stat] + 1;
      const updatedPlayer = {
        ...prev.player,
        statPoints: prev.player.statPoints - 1,
        stats: {
          ...prev.player.stats,
          [stat]: newVal,
        },
      };

      const maybeSecret =
        stat === 'per'
          ? generateSecretQuestForPlayer(updatedPlayer, prev.domains, prev.quests)
          : null;
      if (maybeSecret) secretRevealed = true;

      const logsToAdd = [
        createLog(
          'stat',
          `تطوير سمة ${STAT_META[stat].code} (${STAT_META[stat].ar})`,
          `ارتفعت قيمة ${STAT_META[stat].ar} إلى ${newVal}.`
        ),
      ];
      if (maybeSecret) {
        logsToAdd.unshift(
          createLog(
            'quest',
            'كشف مهمة سرية عبر الإدراك!',
            `تجاوزت سمة PER (${newVal}) العتبة المطلوبة وكشف النظام: ${maybeSecret.title}.`
          )
        );
      }

      return {
        ...prev,
        player: updatedPlayer,
        quests: maybeSecret ? [maybeSecret, ...prev.quests] : prev.quests,
        logs: [...logsToAdd, ...prev.logs],
      };
    });

    if (secretRevealed) {
      playSystemSound('overdrive');
      showToast('بفضل الإدراك PER كشف النظام مهمة سرية بمكافآت مضاعفة!', 'gold');
    } else {
      playSystemSound('stat');
    }
  };

  // --- Strict Cause- & Condition-Gated Recovery (Never Unrestricted) ---
  const handleRecoverStamina = () => {
    let feedbackMsg = '';
    let feedbackTone = 'cyan' as 'cyan' | 'crimson';

    setState((prev) => {
      if (!prev.player) return prev;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const eligibility = evaluateRecoveryEligibility(
        prev.player,
        prev.penalties,
        prev.skills,
        nowMs
      );

      if (!eligibility.allowed) {
        const timeSuffix =
          eligibility.remainingMs > 0
            ? ` (${formatCountdownMs(eligibility.remainingMs)})`
            : '';
        feedbackMsg = `${eligibility.reason}${timeSuffix}`;
        feedbackTone = 'crimson';
        const logType =
          eligibility.blockCode === 'burnout_lock'
            ? 'burnout'
            : eligibility.blockCode === 'penalty_lock'
              ? 'penalty'
              : 'system';
        return {
          ...prev,
          logs: [
            createLog('system' === logType ? 'system' : logType, 'رفض طلب الاستشفاء من النظام', `${eligibility.reason}${timeSuffix}`),
            ...prev.logs,
          ],
        };
      }

      const mods = computePlayerStatModifiers(prev.player, prev.skills, nowMs);
      const rawStaminaGain = Math.round(
        (28 + mods.recoveryBonus) * mods.overdriveRecoveryMultiplier
      );
      const nextStamina = Math.min(
        mods.maxStamina,
        prev.player.stamina + rawStaminaGain
      );
      const fatigueDrop =
        22 +
        mods.vitRecoveryBonus +
        (prev.player.fatigue >= 85 ? 25 : 0);
      const nextFatigue = Math.max(0, prev.player.fatigue - fatigueDrop);
      const activePenaltiesCount = prev.penalties.filter(
        (p) => p.status !== 'resolved'
      ).length;

      const hadShield = Boolean(prev.player.burnoutShieldUntil);
      const cooldownMs = computeRecoveryCooldownMs(prev.player.stats.vit);
      const cooldownMins = Math.round(cooldownMs / 60000);
      const cooldownUntil = new Date(nowMs + cooldownMs).toISOString();

      const titled = applyTitleGovernance(
        {
          ...prev.player,
          stamina: nextStamina,
          fatigue: nextFatigue,
          consecutiveFocusSessions: 0,
          burnoutShieldUntil: undefined,
          lastRecoveryAt: nowIso,
          recoveryCooldownUntil: cooldownUntil,
        },
        activePenaltiesCount
      );

      const newLogs = [
        createLog(
          hadShield ? 'burnout' : 'system',
          hadShield
            ? 'فك درع الاحتراق ومنح الاستشفاء'
            : 'منح الاستشفاء من النظام',
          `السبب المعتمد: ${eligibility.causeLabel ?? 'إجهاد مستحق'} — استُعيدت الطاقة إلى ${nextStamina}/${mods.maxStamina} وانخفض الإرهاق إلى ${nextFatigue}% (فترة تهدئة الاستشفاء: ${cooldownMins} د بفضل VIT ${prev.player.stats.vit}).`
        ),
      ];
      if (titled.titleLog) newLogs.unshift(titled.titleLog);

      feedbackMsg = `تم منح الاستشفاء (${eligibility.causeLabel ?? 'سبب معتمد'}) · التهدئة ${cooldownMins} د`;
      feedbackTone = 'cyan';

      return {
        ...prev,
        player: titled.updatedPlayer,
        logs: [...newLogs, ...prev.logs],
      };
    });

    if (feedbackMsg) {
      playSystemSound(feedbackTone === 'crimson' ? 'warning' : 'success');
      showToast(feedbackMsg, feedbackTone);
    }
  };

  // --- System Quest Sync / Regeneration (No Manual User Creation) ---
  const handleSyncQuests = () => {
    let feedbackMsg = '';
    let feedbackTone = 'cyan' as 'cyan' | 'crimson';

    setState((prev) => {
      if (!prev.player) return prev;

      const activePenalties = prev.penalties.filter(
        (p) => p.status !== 'resolved'
      );
      if (activePenalties.length > 0) {
        feedbackMsg =
          'مرفوض من النظام: أكمل مهام منطقة العقاب النشطة أولاً قبل طلب مهام جديدة.';
        feedbackTone = 'crimson';
        return {
          ...prev,
          logs: [
            createLog(
              'system',
              'تعذرت مزامنة المهام',
              'يمنع النظام توليد مهام جديدة أثناء وجود عقوبات نشطة في منطقة العقاب.'
            ),
            ...prev.logs,
          ],
        };
      }

      const activeQuests = prev.quests.filter((q) => q.status !== 'claimed');
      const lastSyncMs = prev.player.lastQuestSyncAt
        ? new Date(prev.player.lastQuestSyncAt).getTime()
        : 0;
      const elapsed = Date.now() - lastSyncMs;

      if (activeQuests.length >= 2 && elapsed < QUEST_SYNC_COOLDOWN_MS) {
        const minsLeft = Math.max(
          1,
          Math.ceil((QUEST_SYNC_COOLDOWN_MS - elapsed) / 60000)
        );
        feedbackMsg = `المزامنة في فترة تهدئة (${minsLeft} دقيقة متبقية). أنجز المهام الحالية أولاً.`;
        feedbackTone = 'crimson';
        return prev;
      }

      const newlyGenerated = generateSystemDailyQuests(
        prev.player,
        prev.domains,
        prev.quests,
        4
      );
      const secretQuest = generateSecretQuestForPlayer(
        prev.player,
        prev.domains,
        [...newlyGenerated, ...prev.quests]
      );
      const allNew = secretQuest
        ? [secretQuest, ...newlyGenerated]
        : newlyGenerated;

      if (allNew.length === 0) {
        feedbackMsg = 'لديك مهام كافية تغطي جميع مجالاتك الحالية.';
        feedbackTone = 'cyan';
        return prev;
      }

      feedbackMsg = `أسند النظام ${allNew.length} مهام جديدة مكيّفة لمسارك.`;
      feedbackTone = 'cyan';

      return {
        ...prev,
        player: {
          ...prev.player,
          lastQuestSyncAt: new Date().toISOString(),
        },
        quests: [...allNew, ...prev.quests],
        logs: [
          createLog(
            'system',
            'مزامنة وتوليد مهام النظام',
            `قام النظام بتوليد ${allNew.length} مهام جديدة بناءً على أضعف المجالات وساعاتك اليومية.`
          ),
          ...prev.logs,
        ],
      };
    });

    if (feedbackMsg) {
      playSystemSound(feedbackTone === 'crimson' ? 'warning' : 'primary');
      showToast(feedbackMsg, feedbackTone);
    }
  };

  // --- System-Gated Summon Dungeon Boss (Strictly governed by objective System conditions) ---
  const handleSummonDungeon = () => {
    let feedbackMsg = '';
    let feedbackTone = 'cyan' as 'cyan' | 'crimson';

    setState((prev) => {
      if (!prev.player) return prev;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const eligibility = evaluateDungeonSummonEligibility({
        player: prev.player,
        domains: prev.domains,
        dungeons: prev.dungeons,
        penalties: prev.penalties,
        skills: prev.skills,
        nowMs,
      });

      if (!eligibility.allowed) {
        const timeSuffix =
          eligibility.remainingMs > 0
            ? ` (${formatCountdownMs(eligibility.remainingMs)})`
            : '';
        feedbackMsg = `${eligibility.reason}${timeSuffix}`;
        feedbackTone = 'crimson';
        const logType =
          eligibility.blockCode === 'penalty_lock'
            ? 'penalty'
            : eligibility.blockCode === 'burnout_lock'
              ? 'burnout'
              : 'boss';
        return {
          ...prev,
          logs: [
            createLog(
              logType,
              'رفض استدعاء زنزانة من النظام',
              `${eligibility.reason}${timeSuffix}`
            ),
            ...prev.logs,
          ],
        };
      }

      const boss = generateSystemDungeonBoss(
        prev.player,
        prev.domains,
        prev.dungeons
      );
      if (!boss) {
        feedbackMsg = 'أضف مجالاً واحداً على الأقل لاستدعاء زنزانة.';
        feedbackTone = 'crimson';
        return {
          ...prev,
          logs: [
            createLog('boss', 'رفض استدعاء زنزانة من النظام', feedbackMsg),
            ...prev.logs,
          ],
        };
      }

      const mods = computePlayerStatModifiers(prev.player, prev.skills, nowMs);
      const cooldownMs = computeDungeonSummonCooldownMs(prev.player.stats.agi);
      const cooldownMins = Math.round(cooldownMs / 60000);
      const cooldownUntil = new Date(nowMs + cooldownMs).toISOString();
      const fatigueGain = Math.max(
        4,
        Math.round(8 * mods.effectiveFatigueMultiplier)
      );

      let updatedPlayer: PlayerProfile = {
        ...prev.player,
        stamina: Math.max(0, prev.player.stamina - DUNGEON_SUMMON_STAMINA_COST),
        fatigue: Math.min(100, prev.player.fatigue + fatigueGain),
        lastDungeonSummonAt: nowIso,
        dungeonCooldownUntil: cooldownUntil,
      };

      const burnoutEval = evaluateBurnoutTrigger(updatedPlayer, nowMs);
      updatedPlayer = burnoutEval.updatedPlayer;

      const extraLogs = [];
      if (burnoutEval.burnoutLog) extraLogs.unshift(burnoutEval.burnoutLog);

      feedbackMsg = `فتح النظام بوابة: ${boss.name} (-${DUNGEON_SUMMON_STAMINA_COST} طاقة · تهدئة ${cooldownMins} د)`;
      feedbackTone = 'cyan';

      return {
        ...prev,
        player: updatedPlayer,
        dungeons: [boss, ...prev.dungeons],
        logs: [
          createLog(
            'boss',
            `استدعاء زنزانة النظام: ${boss.name}`,
            `رتبة الزنزانة ${boss.rank} — صحة الزعيم ${boss.maxHp} HP (استهلاك -${DUNGEON_SUMMON_STAMINA_COST} طاقة وتهدئة ${cooldownMins} د).`,
            nowIso
          ),
          ...extraLogs,
          ...prev.logs,
        ],
      };
    });

    if (feedbackMsg) {
      playSystemSound(feedbackTone === 'crimson' ? 'warning' : 'primary');
      showToast(feedbackMsg, feedbackTone);
    }
  };

  // --- Proof Submission & Verification ---
  const handleOpenQuestProof = (quest: QuestItem) => {
    if (
      state.player &&
      isBurnoutShieldActive(state.player) &&
      (quest.difficulty === 'B' ||
        quest.difficulty === 'A' ||
        quest.difficulty === 'S')
    ) {
      playSystemSound('warning');
      showToast(
        'المهام الثقيلة (B/A/S) مقفولة مؤقتاً بسبب درع الحماية من الاحتراق.',
        'crimson'
      );
      return;
    }

    const minReq = state.player
      ? computeQuestMinFocusMinutes(quest.estimatedMinutes, state.player.stats.agi)
      : Math.max(5, Math.floor(quest.estimatedMinutes * 0.5));

    setProofTarget({
      kind: 'quest',
      id: quest.id,
      title: quest.title,
      estimatedMinutes: quest.estimatedMinutes,
      minFocusRequired: minReq,
      focusMinutesLogged: quest.focusMinutesLogged,
      existingProof: quest.proof,
    });
  };

  const handleOpenPenaltyProof = (penalty: PenaltyTask) => {
    setProofTarget({
      kind: 'penalty',
      id: penalty.id,
      title: penalty.title,
      estimatedMinutes: penalty.estimatedMinutes,
      minFocusRequired: Math.max(5, Math.floor(penalty.estimatedMinutes * 0.5)),
      focusMinutesLogged: penalty.focusMinutesLogged,
      existingProof: penalty.proof,
    });
  };

  const handleOpenMilestoneProof = (
    boss: DungeonBoss,
    milestone: DungeonMilestone
  ) => {
    if (state.player && isBurnoutShieldActive(state.player)) {
      playSystemSound('warning');
      showToast(
        'الزنزانات والزعماء مقفلون حالياً بسبب درع الحماية من الاحتراق.',
        'crimson'
      );
      return;
    }

    setProofTarget({
      kind: 'milestone',
      id: milestone.id,
      bossId: boss.id,
      title: `${boss.name} — ${milestone.title}`,
      estimatedMinutes: 25,
      focusMinutesLogged: 0,
      existingProof: createEmptyProof(),
    });
  };

  const handleSubmitProof = ({
    target,
    summaryText,
    attachment,
  }: {
    target: ProofTarget;
    summaryText: string;
    attachment?: ProofAttachment;
  }): { verified: boolean; reason: string; proof: QuestProof } => {
    const effectiveEstForVerify = target.minFocusRequired
      ? target.minFocusRequired * 2
      : target.estimatedMinutes;

    const result = verifyQuestProofSubmission({
      summaryText,
      attachment,
      focusMinutesLogged: target.focusMinutesLogged,
      requiredEstimatedMinutes: effectiveEstForVerify,
    });

    const prev = state;
    if (!prev.player) {
      return { verified: result.verified, reason: result.reason, proof: result.proof };
    }

    const nowMs = Date.now();
    const activePenaltiesCount = prev.penalties.filter(
      (p) => p.status !== 'resolved'
    ).length;

    if (!result.verified) {
      const nextRejected = prev.player.rejectedProofCount + 1;
      const titled = applyTitleGovernance(
        {
          ...prev.player,
          rejectedProofCount: nextRejected,
          cleanProofStreak: 0,
        },
        activePenaltiesCount
      );

      const newLogs = [
        createLog(
          'proof',
          `رفض إثبات: ${target.title}`,
          `${result.reason} (${result.proof.seal?.sealCode ?? ''})`
        ),
      ];
      if (titled.titleLog) newLogs.unshift(titled.titleLog);

      setState({
        ...prev,
        player: titled.updatedPlayer,
        quests:
          target.kind === 'quest'
            ? prev.quests.map((q) =>
                q.id === target.id ? { ...q, proof: result.proof } : q
              )
            : prev.quests,
        penalties:
          target.kind === 'penalty'
            ? prev.penalties.map((p) =>
                p.id === target.id ? { ...p, proof: result.proof } : p
              )
            : prev.penalties,
        logs: [...newLogs, ...prev.logs],
      });

      playSystemSound('rejected');
      showToast('تم رفض الإثبات — راجع سبب الرفض', 'crimson');
      return { verified: false, reason: result.reason, proof: result.proof };
    }

    // Proof Verified!
    const mods = computePlayerStatModifiers(prev.player, prev.skills, nowMs);
    const activeRecoveryCount = prev.quests.filter(
      (q) => q.isRecoveryQuest && q.status !== 'claimed'
    ).length;
    const nextVerified = prev.player.verifiedProofCount + 1;
    const nextCleanStreak = prev.player.cleanProofStreak + 1;
    const streakedPlayer = updateDailyStreak({
      ...prev.player,
      verifiedProofCount: nextVerified,
      cleanProofStreak: nextCleanStreak,
    });

    let baseUpdatedPlayer = streakedPlayer;
    let nextQuests = prev.quests;
    let nextPenalties = prev.penalties;
    let nextDungeons = prev.dungeons;
    let enrichedProof: QuestProof = result.proof;
    let rareCandidateName: string | undefined;
    let droppedKeyItem: RareDungeonItem | null = null;

    // Roll Rare Key Drop before finalizing Seal Breakdown on quests
    let nextRareDungeons = prev.rareDungeons;
    const rareLogs = [];
    if (target.kind === 'quest') {
      const verifiedQuest = prev.quests.find((item) => item.id === target.id);
      if (verifiedQuest) {
        const candidateKey = maybeDropRareDungeonKey({
          player: streakedPlayer,
          domains: prev.domains,
          existingRareDungeons: prev.rareDungeons,
          sourceQuestTitle: verifiedQuest.title,
          difficulty: verifiedQuest.difficulty,
        });
        if (candidateKey) {
          droppedKeyItem = candidateKey;
          rareCandidateName = candidateKey.keyName;
          nextRareDungeons = [candidateKey, ...prev.rareDungeons];
          rareLogs.push(
            createLog(
              'rare_dungeon',
              `سقوط مفتاح زنزانة نادرة: ${candidateKey.keyName}`,
              `كشف النظام "${candidateKey.dungeonName}" (رتبة ${candidateKey.rank}). الموقع: ${candidateKey.locationInApp}.`
            )
          );
        }
      }
    }

    let primaryLog = createLog(
      'proof',
      `اعتماد إثبات: ${target.title}`,
      result.reason
    );
    let shouldActivateOverdriveReason: string | null =
      streakedPlayer.streakDays >= 3 && nextCleanStreak >= 2
        ? `انضباط متواصل (${streakedPlayer.streakDays} أيام التزام)`
        : null;

    if (target.kind === 'quest') {
      const q = prev.quests.find((item) => item.id === target.id);
      const baseCost = q ? DIFFICULTY_STAMINA_COST[q.difficulty] : 10;
      const vitMitigation = Math.min(0.45, prev.player.stats.vit * 0.008);
      const staminaCost = Math.max(
        3,
        Math.round(baseCost * (1 - vitMitigation))
      );
      const recoveryStackTax = activeRecoveryCount * 3;
      const fatigueGain = Math.max(
        2,
        Math.round(
          (baseCost * 0.65 + recoveryStackTax) * mods.effectiveFatigueMultiplier
        )
      );
      baseUpdatedPlayer = {
        ...streakedPlayer,
        stamina: Math.max(0, streakedPlayer.stamina - staminaCost),
        fatigue: Math.min(100, streakedPlayer.fatigue + fatigueGain),
      };

      if (q) {
        const expBd = computeQuestExpBreakdown(q, prev.player, prev.skills, nowMs);
        enrichedProof = {
          ...result.proof,
          seal: buildSystemProofSeal({
            verdict: 'verified',
            channelsUsed: result.channelsUsed,
            reason: result.reason,
            decidedAt: result.proof.verifiedAt,
            rewardBreakdown: {
              baseExp: q.expReward,
              finalExp: expBd.finalExp,
              intBonusPct: expBd.intBonusPct,
              strBonusPct: expBd.strBonusPct,
              agiSpeedBonusPct: expBd.agiSpeedBonusPct,
              perSecretBonusPct: expBd.perSecretBonusPct,
              overdriveBonusPct: expBd.overdriveBonusPct,
              fatiguePenaltyPct: expBd.fatiguePenaltyPct,
              staminaCost,
              fatigueGain,
              streakDaysAfter: streakedPlayer.streakDays,
              rareKeyDroppedName: rareCandidateName,
              notes: q.bonusStatPoints
                ? [`يتضمن +${q.bonusStatPoints} نقطة تطوير إضافية عند الاستلام.`]
                : undefined,
            },
          }),
        };
      }

      nextQuests = prev.quests.map((item) =>
        item.id === target.id
          ? { ...item, status: 'completed_unclaimed', proof: enrichedProof }
          : item
      );
      primaryLog = createLog(
        'proof',
        `ختم واعتماد إثبات مهمة: ${target.title}`,
        `${result.reason} (${enrichedProof.seal?.sealCode ?? ''})`
      );

      if (
        q &&
        (q.difficulty === 'B' || q.difficulty === 'A' || q.difficulty === 'S')
      ) {
        const speedLimitMs = q.speedrunWindowUntil
          ? new Date(q.speedrunWindowUntil).getTime()
          : new Date(q.createdAt).getTime() + 6 * 60 * 60 * 1000;
        if (nowMs <= speedLimitMs) {
          shouldActivateOverdriveReason = `إنهاء مهمة صعبة (رتبة ${q.difficulty}) قبل الموعد بإثبات موثق`;
        }
      }
    } else if (target.kind === 'penalty') {
      const pen = prev.penalties.find((p) => p.id === target.id);
      enrichedProof = {
        ...result.proof,
        seal: buildSystemProofSeal({
          verdict: 'verified',
          channelsUsed: result.channelsUsed,
          reason: result.reason,
          decidedAt: result.proof.verifiedAt,
          rewardBreakdown: {
            baseExp: pen?.expReward ?? 40,
            finalExp: pen?.expReward ?? 40,
            streakDaysAfter: streakedPlayer.streakDays,
            notes: [
              `تخفيض الإرهاق -${pen?.fatigueReduction ?? 15}% وفك قفل المكافآت عند المطالبة.`,
            ],
          },
        }),
      };
      nextPenalties = prev.penalties.map((p) =>
        p.id === target.id
          ? { ...p, status: 'completed_unclaimed', proof: enrichedProof }
          : p
      );
      primaryLog = createLog(
        'proof',
        `ختم واعتماد إثبات عقوبة: ${target.title}`,
        `${result.reason} (${enrichedProof.seal?.sealCode ?? ''})`
      );
    } else {
      // Milestone proof verified -> apply STR + Skill damage to Boss & heavy fatigue
      const bossFatigue = Math.max(
        5,
        Math.round(14 * mods.effectiveFatigueMultiplier)
      );
      baseUpdatedPlayer = {
        ...streakedPlayer,
        stamina: Math.max(0, streakedPlayer.stamina - 16),
        fatigue: Math.min(100, streakedPlayer.fatigue + bossFatigue),
      };
      nextDungeons = prev.dungeons.map((boss) => {
        if (boss.id !== target.bossId || boss.status === 'cleared') return boss;
        const ms = boss.milestones.find((m) => m.id === target.id);
        if (!ms || ms.completed) return boss;

        const effectiveDamage = Math.round(
          ms.damage * mods.effectiveBossDamageMultiplier
        );
        enrichedProof = {
          ...result.proof,
          seal: buildSystemProofSeal({
            verdict: 'verified',
            channelsUsed: result.channelsUsed,
            reason: result.reason,
            decidedAt: result.proof.verifiedAt,
            rewardBreakdown: {
              baseExp: 0,
              finalExp: 0,
              strBonusPct: Math.round((mods.strBossDamageMultiplier - 1) * 100),
              bossDamageDealt: effectiveDamage,
              staminaCost: 16,
              fatigueGain: bossFatigue,
              streakDaysAfter: streakedPlayer.streakDays,
              notes: [`مرحلة اختراق للزعيم "${boss.name}".`],
            },
          }),
        };

        const updatedMilestones = boss.milestones.map((m) =>
          m.id === target.id
            ? {
                ...m,
                completed: true,
                proof: enrichedProof,
                proofNote:
                  summaryText.trim() ||
                  (attachment
                    ? `ملف مرفق: ${attachment.name}`
                    : 'إثبات موثق'),
              }
            : m
        );
        const nextHp = Math.max(0, boss.currentHp - effectiveDamage);
        const defeated =
          nextHp === 0 || updatedMilestones.every((m) => m.completed);

        primaryLog = createLog(
          'boss',
          defeated
            ? `سقوط الزعيم: ${boss.name}`
            : `ضرر موثق على ${boss.name}`,
          `تم ختم الإثبات (${enrichedProof.seal?.sealCode ?? ''}) وإلحاق ${effectiveDamage} ضرر مباشر بالزعيم.`
        );

        return {
          ...boss,
          currentHp: defeated ? 0 : nextHp,
          milestones: updatedMilestones,
          status: defeated
            ? ('defeated_unclaimed' as const)
            : ('active' as const),
        };
      });
    }

    const extraLogs = [];
    let burnoutTriggered = false;
    let overdriveTriggered = false;
    let unlockedAchievementTitle: string | null = null;

    // Check Burnout Shield trigger
    const burnoutEval = evaluateBurnoutTrigger(baseUpdatedPlayer, nowMs);
    baseUpdatedPlayer = burnoutEval.updatedPlayer;
    if (burnoutEval.triggered && burnoutEval.burnoutLog) {
      burnoutTriggered = true;
      extraLogs.unshift(burnoutEval.burnoutLog);
    }

    // Check Overdrive Mode activation (if not in burnout)
    if (!burnoutEval.triggered && shouldActivateOverdriveReason) {
      const odEval = activateOverdriveMode(
        baseUpdatedPlayer,
        shouldActivateOverdriveReason,
        nowMs
      );
      baseUpdatedPlayer = odEval.updatedPlayer;
      if (odEval.activated && odEval.overdriveLog) {
        overdriveTriggered = true;
        extraLogs.unshift(odEval.overdriveLog);
      }
    }

    const achEval = evaluateAchievements({
      ...prev,
      player: baseUpdatedPlayer,
    });
    if (achEval.newlyUnlocked.length > 0) {
      unlockedAchievementTitle = achEval.newlyUnlocked[0].title;
    }

    const titled = applyTitleGovernance(
      achEval.updatedPlayer,
      activePenaltiesCount
    );

    const newLogs = [
      primaryLog,
      ...rareLogs,
      ...extraLogs,
      ...achEval.achievementLogs,
    ];
    if (titled.titleLog) newLogs.unshift(titled.titleLog);

    setState({
      ...prev,
      player: titled.updatedPlayer,
      quests: nextQuests,
      penalties: nextPenalties,
      dungeons: nextDungeons,
      rareDungeons: nextRareDungeons,
      achievements: achEval.updatedAchievements,
      logs: [...newLogs, ...prev.logs],
    });

    markRealProgress();
    if (droppedKeyItem) {
      setDroppedRareKey(droppedKeyItem);
      playSystemSound('overdrive');
      showToast(
        `اكتشاف نادر! حصلت على مفتاح: ${droppedKeyItem.keyName}`,
        'gold'
      );
    } else if (burnoutTriggered) {
      playSystemSound('burnout');
      showToast('تحذير: تم تفعيل درع الاحتراق — راحة إلزامية!', 'crimson');
    } else if (overdriveTriggered) {
      playSystemSound('overdrive');
      showToast('تم تفعيل حالة اليقظة القصوى (+35% EXP)!', 'gold');
    } else if (unlockedAchievementTitle) {
      playSystemSound('verified');
      showToast(`تم ختم الإثبات وفتح إنجاز: ${unlockedAchievementTitle}!`, 'gold');
    } else {
      playSystemSound('verified');
      showToast('تم ختم واعتماد الإثبات من قِبل النظام!', 'gold');
    }
    window.setTimeout(() => triggerObservationCheck('swift_completion'), 1400);

    return { verified: true, reason: result.reason, proof: enrichedProof };
  };

  // --- Claim Quest Reward (Strictly gated by Verified Proof AND Penalty Lock) ---
  const handleClaimQuest = (questId: string) => {
    let triggeredLevelUp: LevelUpInfo | null = null;
    let blockedByPenalty = false;

    setState((prev) => {
      if (!prev.player) return prev;
      const activePenaltiesCount = prev.penalties.filter(
        (p) => p.status !== 'resolved'
      ).length;

      if (activePenaltiesCount > 0) {
        blockedByPenalty = true;
        return prev;
      }

      const quest = prev.quests.find((q) => q.id === questId);
      if (
        !quest ||
        quest.status !== 'completed_unclaimed' ||
        quest.proof.status !== 'verified'
      ) {
        return prev;
      }

      const gainedExp = computeQuestExpReward(quest, prev.player, prev.skills);
      const progression = applyExpAndLevels(prev.player, gainedExp);

      const postClaimPlayer = updateDailyStreak({
        ...progression.updatedPlayer,
        statPoints:
          progression.updatedPlayer.statPoints + (quest.bonusStatPoints ?? 0),
        totalQuestsCompleted: prev.player.totalQuestsCompleted + 1,
        recoveryQuestsCompleted: quest.isRecoveryQuest
          ? prev.player.recoveryQuestsCompleted + 1
          : prev.player.recoveryQuestsCompleted,
        totalFocusMinutes: prev.player.totalFocusMinutes + quest.estimatedMinutes,
      });

      const achEval = evaluateAchievements({
        ...prev,
        player: postClaimPlayer,
      });

      const titled = applyTitleGovernance(
        achEval.updatedPlayer,
        activePenaltiesCount
      );

      const updatedDomains = prev.domains.map((d) =>
        d.id === quest.domainId
          ? applyDomainExp(d, Math.round(gainedExp * 0.85), quest.estimatedMinutes)
          : d
      );

      const newLogs = [
        createLog(
          'quest',
          `استلام مكافأة: ${quest.title}`,
          `تم كسب +${gainedExp} EXP${
            quest.bonusStatPoints
              ? ` و+${quest.bonusStatPoints} نقطة تطوير إضافية`
              : ''
          } وتحديث تقدم المجال المرتبط.`
        ),
        ...achEval.achievementLogs,
      ];

      if (titled.titleLog) newLogs.unshift(titled.titleLog);

      if (progression.leveledUp) {
        triggeredLevelUp = {
          fromLevel: progression.fromLevel,
          toLevel: progression.toLevel,
          rankedUp: progression.rankedUp,
          fromRank: progression.fromRank,
          toRank: progression.toRank,
          statPointsGained: progression.statPointsGained,
          skillPointsGained: progression.skillPointsGained,
        };
        newLogs.unshift(
          createLog(
            progression.rankedUp ? 'rank_up' : 'level_up',
            progression.rankedUp
              ? `ترقية الرتبة إلى ${progression.toRank}!`
              : `ارتفع المستوى إلى ${progression.toLevel}`,
            `تم منح +${progression.statPointsGained} نقاط تطوير و+${progression.skillPointsGained} نقاط مهارة.`
          )
        );
      }

      return {
        ...prev,
        player: titled.updatedPlayer,
        domains: updatedDomains,
        quests: prev.quests.map((q) =>
          q.id === questId ? { ...q, status: 'claimed' } : q
        ),
        achievements: achEval.updatedAchievements,
        logs: [...newLogs, ...prev.logs],
      };
    });

    if (blockedByPenalty) {
      playSystemSound('warning');
      showToast(
        'مقفول: أنهِ مهام منطقة العقاب النشطة بإثبات موثق أولاً لفتح المكافآت.',
        'crimson'
      );
    } else if (triggeredLevelUp) {
      playSystemSound('level_up');
      setLevelUpInfo(triggeredLevelUp);
    } else {
      playSystemSound('success');
      showToast('تمت إضافة نقاط الخبرة وتحديث نافذة الحالة', 'gold');
    }
  };

  const handleMarkQuestOverdue = (questId: string) => {
    setState((prev) => {
      const target = prev.quests.find((q) => q.id === questId);
      if (!target) return prev;
      return {
        ...prev,
        quests: prev.quests.map((q) =>
          q.id === questId ? { ...q, status: 'overdue' } : q
        ),
        logs: [
          createLog(
            'penalty',
            `تأخر مهمة: ${target.title}`,
            'تم تصنيف المهمة كمتأخرة. أنجزها وقدّم الإثبات قبل فحص نهاية اليوم لتجنب فرض منطقة العقاب.'
          ),
          ...prev.logs,
        ],
      };
    });
    showToast('تم وضع علامة تأخير على المهمة', 'crimson');
  };

  // --- 100% System-Imposed Punishment (No User Selection) ---
  const handleRunEndOfDayCheck = () => {
    let message = '';
    let tone = 'cyan' as 'cyan' | 'crimson';

    setState((prev) => {
      if (!prev.player) return prev;
      const incomplete = prev.quests.filter(
        (q) => q.status === 'pending' || q.status === 'overdue'
      );

      if (incomplete.length === 0) {
        const streaked = updateDailyStreak(prev.player);
        const achEval = evaluateAchievements({ ...prev, player: streaked });
        message = 'فحص نهاية اليوم: جميع مهامك موثقة ومنجزة! لا توجد عقوبات.';
        tone = 'cyan';
        return {
          ...prev,
          player: achEval.updatedPlayer,
          achievements: achEval.updatedAchievements,
          logs: [
            createLog(
              'system',
              'نجاح فحص نهاية اليوم',
              `تم إتمام كافة المهام اليومية بنجاح. سلسلة الالتزام الحالية: ${achEval.updatedPlayer.streakDays} أيام.`
            ),
            ...achEval.achievementLogs,
            ...prev.logs,
          ],
        };
      }

      const newPenalty = createSystemPenaltyTask({
        title: `مهمة عقاب إلزامية: تعويض (${incomplete.length}) مهام غير موثقة`,
        reason: `رصد النظام تفويت: ${incomplete
          .slice(0, 2)
          .map((q) => q.title)
          .join('، ')}. تم قفل المكافآت والترقيات لحين إتمام العقوبة.`,
        severity: incomplete.length >= 2 ? 'critical' : 'warning',
      });

      const nextPenalties = [newPenalty, ...prev.penalties];
      const activeCount = nextPenalties.filter(
        (p) => p.status !== 'resolved'
      ).length;
      const titled = applyTitleGovernance(prev.player, activeCount);

      const newLogs = [
        createLog(
          'penalty',
          'فرض منطقة العقاب وقفل المكافآت',
          `رصد النظام ${incomplete.length} مهام غير موثقة وأصدر عقوبة إلزامية بمهلة 4 ساعات.`
        ),
      ];
      if (titled.titleLog) newLogs.unshift(titled.titleLog);

      message =
        'فرض النظام مهمة عقاب إلزامية وقفل المكافآت حتى إتمامها بإثبات موثق!';
      tone = 'crimson';
      return {
        ...prev,
        player: titled.updatedPlayer,
        penalties: nextPenalties,
        quests: prev.quests.map((q) =>
          q.status === 'pending' ? { ...q, status: 'overdue' } : q
        ),
        logs: [...newLogs, ...prev.logs],
      };
    });

    if (message) {
      playSystemSound(tone === 'crimson' ? 'penalty' : 'success');
      showToast(message, tone);
    }
  };

  const handleSimulateOverduePenalty = () => {
    setState((prev) => {
      if (!prev.player) return prev;
      const firstPending = prev.quests.find((q) => q.status === 'pending');
      const newPenalty = createSystemPenaltyTask({
        title: firstPending
          ? `عقوبة تأخير تلقائية: ${firstPending.title}`
          : 'عقوبة التزام إلزامية: جلسة مراجعة وتوثيق طارئة',
        reason:
          'تم رصد تجاوز المهلة الزمنية من قِبل النظام؛ المكافآت والترقيات مقفولة حتى تقديم إثبات موثق.',
        severity: 'critical',
      });

      const nextPenalties = [newPenalty, ...prev.penalties];
      const activeCount = nextPenalties.filter(
        (p) => p.status !== 'resolved'
      ).length;
      const titled = applyTitleGovernance(prev.player, activeCount);

      const newLogs = [
        createLog(
          'penalty',
          'محاكاة فرض عقوبة تأخير تلقائية',
          'أدخل النظام الصياد إلى منطقة العقاب بمؤقت إلزامي وقفل جميع المكافآت.'
        ),
      ];
      if (titled.titleLog) newLogs.unshift(titled.titleLog);

      return {
        ...prev,
        player: titled.updatedPlayer,
        penalties: nextPenalties,
        quests: firstPending
          ? prev.quests.map((q) =>
              q.id === firstPending.id ? { ...q, status: 'overdue' } : q
            )
          : prev.quests,
        logs: [...newLogs, ...prev.logs],
      };
    });
    playSystemSound('penalty');
    showToast(
      'فرض النظام عقوبة إلزامية في منطقة العقاب وأقفل المكافآت!',
      'crimson'
    );
  };

  // --- Claim Penalty Reward ---
  const handleClaimPenalty = (penaltyId: string) => {
    let triggeredLevelUp: LevelUpInfo | null = null;
    setState((prev) => {
      if (!prev.player) return prev;
      const target = prev.penalties.find((p) => p.id === penaltyId);
      if (
        !target ||
        target.status !== 'completed_unclaimed' ||
        target.proof.status !== 'verified'
      ) {
        return prev;
      }

      const mods = computePlayerStatModifiers(prev.player, prev.skills);
      const updatedPenalties = prev.penalties.map((p) =>
        p.id === penaltyId ? { ...p, status: 'resolved' as const } : p
      );
      const remainingActive = updatedPenalties.filter(
        (p) => p.status !== 'resolved'
      ).length;

      const prog = applyExpAndLevels(prev.player, target.expReward);
      if (prog.leveledUp && remainingActive === 0) {
        triggeredLevelUp = {
          fromLevel: prog.fromLevel,
          toLevel: prog.toLevel,
          rankedUp: prog.rankedUp,
          fromRank: prog.fromRank,
          toRank: prog.toRank,
          statPointsGained: prog.statPointsGained,
          skillPointsGained: prog.skillPointsGained,
        };
      }

      const nextFatigue = Math.max(
        0,
        prog.updatedPlayer.fatigue - (target.fatigueReduction + mods.vitRecoveryBonus)
      );
      const nextStamina = Math.min(
        mods.maxStamina,
        prog.updatedPlayer.stamina + 15
      );

      const postPenaltyPlayer = updateDailyStreak({
        ...prog.updatedPlayer,
        fatigue: nextFatigue,
        stamina: nextStamina,
        penaltiesSurvivedCount: prev.player.penaltiesSurvivedCount + 1,
      });

      const achEval = evaluateAchievements({
        ...prev,
        player: postPenaltyPlayer,
      });

      const titled = applyTitleGovernance(
        achEval.updatedPlayer,
        remainingActive
      );

      const newLogs = [
        createLog(
          'penalty',
          remainingActive === 0
            ? 'النجاة من منطقة العقاب وفك القفل'
            : 'إتمام مهمة عقاب موثقة',
          `تم إنهاء "${target.title}" بإثبات معتمد وكسب +${target.expReward} EXP.${
            remainingActive === 0 ? ' أُعيد فتح استلام المكافآت والترقيات.' : ''
          }`
        ),
        ...achEval.achievementLogs,
      ];
      if (titled.titleLog) newLogs.unshift(titled.titleLog);

      return {
        ...prev,
        player: titled.updatedPlayer,
        penalties: updatedPenalties,
        achievements: achEval.updatedAchievements,
        logs: [...newLogs, ...prev.logs],
      };
    });

    if (triggeredLevelUp) {
      playSystemSound('level_up');
      setLevelUpInfo(triggeredLevelUp);
    } else {
      playSystemSound('success');
      showToast('تم تجاوز العقوبة وفك قفل المكافآت بنجاح', 'cyan');
    }
  };

  // --- Claim Boss Reward (Locked if penalties active; activates Overdrive & updates Shadow Echo) ---
  const handleClaimBossReward = (bossId: string) => {
    const prev = state;
    if (!prev.player) return;

    const activePenaltiesCount = prev.penalties.filter(
      (p) => p.status !== 'resolved'
    ).length;

    if (activePenaltiesCount > 0) {
      playSystemSound('warning');
      showToast(
        'مقفول: أنهِ عقوبات منطقة العقاب النشطة أولاً قبل استلام غنائم الزعيم.',
        'crimson'
      );
      return;
    }

    const boss = prev.dungeons.find((b) => b.id === bossId);
    if (!boss || boss.status !== 'defeated_unclaimed') return;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const clearDurationSeconds = boss.startedAt
      ? Math.max(1, Math.round((nowMs - new Date(boss.startedAt).getTime()) / 1000))
      : 300;

    const mods = computePlayerStatModifiers(prev.player, prev.skills, nowMs);
    const effectiveReward = Math.round(
      boss.expReward *
        mods.overdriveExpMultiplier *
        (1 - mods.fatigueZone.expPenaltyRate)
    );

    const prog = applyExpAndLevels(prev.player, effectiveReward);
    const triggeredLevelUp: LevelUpInfo | null = prog.leveledUp
      ? {
          fromLevel: prog.fromLevel,
          toLevel: prog.toLevel,
          rankedUp: prog.rankedUp,
          fromRank: prog.fromRank,
          toRank: prog.toRank,
          statPointsGained: prog.statPointsGained + boss.statPointsReward,
          skillPointsGained: prog.skillPointsGained + boss.skillPointsReward,
        }
      : null;

    let postBossPlayer = {
      ...prog.updatedPlayer,
      statPoints: prog.updatedPlayer.statPoints + boss.statPointsReward,
      skillPoints: prog.updatedPlayer.skillPoints + boss.skillPointsReward,
      bossesClearedCount: prev.player.bossesClearedCount + 1,
    };

    const odEval = activateOverdriveMode(
      postBossPlayer,
      `تطهير الزنزانة وهزيمة "${boss.name}"`
    );
    postBossPlayer = odEval.updatedPlayer;
    const overdriveTriggered = odEval.activated;

    const shadowEval = evaluateAndRecordDungeonShadow({
      shadowEcho: prev.shadowEcho,
      key: `boss:${boss.domainId}`,
      label: boss.name,
      kind: 'boss_dungeon',
      durationSeconds: clearDurationSeconds,
      nowIso,
    });

    const achEval = evaluateAchievements({
      ...prev,
      player: postBossPlayer,
    });

    const titled = applyTitleGovernance(
      achEval.updatedPlayer,
      activePenaltiesCount
    );

    const updatedDomains = prev.domains.map((d) =>
      d.id === boss.domainId ? applyDomainExp(d, effectiveReward, 60) : d
    );

    const newLogs = [
      createLog(
        'boss',
        `تطهير الزنزانة: ${boss.name}`,
        `غنائم النصر: +${effectiveReward} EXP و+${boss.statPointsReward} نقاط تطوير و+${boss.skillPointsReward} نقاط مهارة.`
      ),
      ...achEval.achievementLogs,
    ];
    if (shadowEval.comparison.recordBeaten) {
      newLogs.unshift(
        createLog(
          'shadow_echo',
          `تحطيم رقم الشبح: ${boss.name}`,
          shadowEval.comparison.details,
          nowIso
        )
      );
    }
    if (odEval.overdriveLog) newLogs.unshift(odEval.overdriveLog);
    if (titled.titleLog) newLogs.unshift(titled.titleLog);

    setState({
      ...prev,
      player: titled.updatedPlayer,
      domains: updatedDomains,
      dungeons: prev.dungeons.map((b) =>
        b.id === bossId
          ? {
              ...b,
              status: 'cleared',
              clearedAt: nowIso,
              clearDurationSeconds,
            }
          : b
      ),
      shadowEcho: shadowEval.updatedShadowEcho,
      achievements: achEval.updatedAchievements,
      logs: [...newLogs, ...prev.logs],
    });

    markRealProgress();
    if (triggeredLevelUp) {
      playSystemSound('level_up');
      setLevelUpInfo(triggeredLevelUp);
    } else if (overdriveTriggered) {
      playSystemSound('overdrive');
      showToast('تم تطهير الزنزانة وتفعيل حالة اليقظة القصوى!', 'gold');
    } else if (shadowEval.comparison.recordBeaten) {
      playSystemSound('shadow_record');
      showToast(`رقم شبح جديد! ${shadowEval.comparison.headline}`, 'gold');
    } else {
      playSystemSound('success');
      showToast('تم استلام غنائم الزعيم بنجاح!', 'gold');
    }
  };

  // --- Exams & Weakness Radar Completion (Curse Ledger + Shadow Echo + Weighted Recovery Quests) ---
  const handleCompleteExam = ({
    domain,
    questions,
    answers,
    durationSeconds,
  }: {
    domain: DomainItem;
    questions: ExamQuestion[];
    answers: Record<string, number>;
    durationSeconds: number;
  }): {
    attempt: ExamAttempt;
    gainedExp: number;
    generatedRecoveryCount: number;
    shadowComparison: ExamShadowComparison;
    newMistakesCount: number;
    redeemedCount: number;
  } => {
    const prev = state;
    const totalQuestions = Math.max(1, questions.length);
    let correctCount = 0;
    const topicBuckets: Record<string, { correct: number; total: number }> = {};

    for (const q of questions) {
      const isCorrect = answers[q.id] === q.correctIndex;
      if (isCorrect) correctCount += 1;
      if (!topicBuckets[q.topic]) {
        topicBuckets[q.topic] = { correct: 0, total: 0 };
      }
      topicBuckets[q.topic].total += 1;
      if (isCorrect) topicBuckets[q.topic].correct += 1;
    }

    const scorePct = Math.round((correctCount / totalQuestions) * 100);
    const nowIso = new Date().toISOString();

    const curseResult = processRunMistakesAndRedemptions({
      existingLedger: prev.curseLedger,
      questions,
      answers,
      domains: prev.domains,
      fallbackDomainId: domain.id,
      fallbackDomainName: domain.name,
      source: 'exam',
      sourceLabel: `اختبار ${domain.name}`,
      nowIso,
    });

    const shadowEval = evaluateAndRecordExamShadow({
      shadowEcho: prev.shadowEcho,
      domainId: domain.id,
      domainName: domain.name,
      scorePct,
      durationSeconds,
      nowIso,
    });

    const playerSnapshot = prev.player;
    const mods = playerSnapshot
      ? computePlayerStatModifiers(playerSnapshot, prev.skills)
      : null;

    const weaknessCutoff = (mods?.perEarlyWeaknessThreshold ?? 70) / 100;
    const weakTopics = Object.entries(topicBuckets)
      .filter(([, bucket]) => bucket.correct / bucket.total < weaknessCutoff)
      .map(([topic]) => topic);

    const curseWeights = getActiveCurseTopicCounts(
      curseResult.updatedLedger,
      domain.id
    );
    const recoveryQuests = generateRecoveryQuestsForWeakTopics(
      domain,
      weakTopics,
      prev.quests,
      curseWeights
    );

    const activePenaltiesCount = prev.penalties.filter(
      (p) => p.status !== 'resolved'
    ).length;

    const intFactor = 1 + (mods?.intExamExpBonus ?? 0);
    const overdriveFactor = mods?.overdriveExpMultiplier ?? 1;
    const fatigueFactor = 1 - (mods?.fatigueZone.expPenaltyRate ?? 0);
    const agiFastBonus =
      durationSeconds <= 90 ? 1 + (mods?.agiSpeedrunBonus ?? 0) : 1;

    const gainedExp =
      activePenaltiesCount > 0
        ? 0
        : Math.max(
            20,
            Math.round(
              (scorePct * 0.65 + correctCount * 10) *
                (mods?.expMultiplier ?? 1) *
                intFactor *
                agiFastBonus *
                overdriveFactor *
                fatigueFactor
            )
          );

    const attempt: ExamAttempt = {
      id: uid('exam'),
      domainId: domain.id,
      domainName: domain.name,
      scorePct,
      correctCount,
      totalQuestions,
      durationSeconds,
      weakTopics,
      recoveryQuestsGenerated: recoveryQuests.length,
      takenAt: nowIso,
    };

    const newMistakesCount =
      curseResult.newMistakesCount + curseResult.repeatedMistakesCount;
    const redeemedCount = curseResult.redeemedEntries.length;

    let triggeredLevelUp: LevelUpInfo | null = null;
    let overdriveTriggered = false;

    if (prev.player) {
      const nextExamHistory = [attempt, ...prev.examHistory].slice(0, 25);

      const updatedWeaknessMap = new Map<string, WeaknessTopicStat>();
      for (const wt of prev.weaknessTopics) {
        updatedWeaknessMap.set(`${wt.domainId}::${wt.topic}`, wt);
      }

      for (const [topic, bucket] of Object.entries(topicBuckets)) {
        const key = `${domain.id}::${topic}`;
        const existing = updatedWeaknessMap.get(key);
        const sessionAcc = Math.round((bucket.correct / bucket.total) * 100);
        const nextAttempts = (existing?.attempts ?? 0) + 1;
        const mergedAcc = existing
          ? Math.round(
              (existing.accuracyPct * existing.attempts + sessionAcc) /
                nextAttempts
            )
          : sessionAcc;
        const severity: WeaknessTopicStat['severity'] =
          mergedAcc < 50 ? 'critical' : mergedAcc < 70 ? 'moderate' : 'stable';

        updatedWeaknessMap.set(key, {
          domainId: domain.id,
          domainName: domain.name,
          topic,
          accuracyPct: mergedAcc,
          attempts: nextAttempts,
          severity,
          lastTestedAt: nowIso,
        });
      }

      const nextWeaknessTopics = Array.from(updatedWeaknessMap.values()).sort(
        (a, b) => a.accuracyPct - b.accuracyPct
      );

      const prog = applyExpAndLevels(prev.player, gainedExp);
      if (prog.leveledUp && activePenaltiesCount === 0) {
        triggeredLevelUp = {
          fromLevel: prog.fromLevel,
          toLevel: prog.toLevel,
          rankedUp: prog.rankedUp,
          fromRank: prog.fromRank,
          toRank: prog.toRank,
          statPointsGained: prog.statPointsGained,
          skillPointsGained: prog.skillPointsGained,
        };
      }

      let postExamPlayer = prog.updatedPlayer;
      const extraLogs = [];
      if (scorePct >= 85 && durationSeconds <= 90) {
        const odEval = activateOverdriveMode(
          postExamPlayer,
          `تفوق سريع في اختبار ${domain.name} (${scorePct}% خلال ${durationSeconds} ث)`
        );
        postExamPlayer = odEval.updatedPlayer;
        if (odEval.activated && odEval.overdriveLog) {
          overdriveTriggered = true;
          extraLogs.unshift(odEval.overdriveLog);
        }
      }

      if (shadowEval.comparison.recordBeaten) {
        extraLogs.unshift(
          createLog(
            'shadow_echo',
            `تحطيم شبح الاختبار: ${domain.name}`,
            shadowEval.comparison.details,
            nowIso
          )
        );
      }

      const achEval = evaluateAchievements({
        ...prev,
        player: postExamPlayer,
        examHistory: nextExamHistory,
      });

      const titled = applyTitleGovernance(
        achEval.updatedPlayer,
        activePenaltiesCount
      );

      const updatedDomains = prev.domains.map((d) =>
        d.id === domain.id
          ? applyDomainExp(d, Math.round(gainedExp * 0.8), 5)
          : d
      );

      const newLogs = [
        createLog(
          'exam',
          `نتيجة اختبار ${domain.name}: ${scorePct}%`,
          recoveryQuests.length > 0
            ? `رصد الرادار ${weakTopics.length} محاور تحتاج تقوية وأسند ${recoveryQuests.length} مهام علاجية تلقائياً.`
            : activePenaltiesCount > 0
              ? 'تم حفظ نتيجة الاختبار مع تعليق نقاط EXP بسبب العقوبة النشطة.'
              : `تم اجتياز الاختبار وكسب +${gainedExp} EXP (بمساهمة INT).`
        ),
        ...extraLogs,
        ...achEval.achievementLogs,
      ];
      if (titled.titleLog) newLogs.unshift(titled.titleLog);

      setState({
        ...prev,
        player: titled.updatedPlayer,
        domains: updatedDomains,
        quests: [...recoveryQuests, ...prev.quests],
        examHistory: nextExamHistory,
        weaknessTopics: nextWeaknessTopics,
        curseLedger: curseResult.updatedLedger,
        shadowEcho: shadowEval.updatedShadowEcho,
        achievements: achEval.updatedAchievements,
        logs: [...newLogs, ...prev.logs],
      });
    }

    markRealProgress();
    if (triggeredLevelUp) {
      playSystemSound('level_up');
      setLevelUpInfo(triggeredLevelUp);
    } else if (overdriveTriggered) {
      playSystemSound('overdrive');
      showToast('تفوق سريع في الاختبار! تم تفعيل حالة اليقظة القصوى!', 'gold');
    } else if (shadowEval.comparison.recordBeaten) {
      playSystemSound('shadow_record');
      showToast(`تحطيم الشبح: ${shadowEval.comparison.headline}`, 'gold');
    } else if (recoveryQuests.length > 0) {
      playSystemSound('warning');
      showToast(
        `أضاف رادار الضعف ${recoveryQuests.length} مهام علاجية إلى قائمتك`,
        'crimson'
      );
    } else {
      playSystemSound('success');
      showToast(`تم تصحيح الاختبار: ${scorePct}%`, 'gold');
    }

    return {
      attempt,
      gainedExp,
      generatedRecoveryCount: recoveryQuests.length,
      shadowComparison: shadowEval.comparison,
      newMistakesCount,
      redeemedCount,
    };
  };

  // --- Standard Dungeon Gate Trial Completion (Curse Ledger + Shadow Echo + Boss HP Damage) ---
  const handleCompleteDungeonTrial = ({
    bossId,
    domain,
    questions,
    answers,
    durationSeconds,
  }: {
    bossId: string;
    domain: DomainItem;
    questions: ExamQuestion[];
    answers: Record<string, number>;
    durationSeconds: number;
  }): DungeonTrialResult => {
    const prev = state;
    const totalQuestions = Math.max(1, questions.length);
    let correctCount = 0;
    for (const q of questions) {
      if (answers[q.id] === q.correctIndex) correctCount += 1;
    }
    const scorePct = Math.round((correctCount / totalQuestions) * 100);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const boss = prev.dungeons.find((b) => b.id === bossId);
    const mods = prev.player
      ? computePlayerStatModifiers(prev.player, prev.skills, nowMs)
      : null;

    const damageMultiplier = mods?.effectiveBossDamageMultiplier ?? 1;
    const rawDamage =
      scorePct >= 50
        ? Math.round(
            (45 + correctCount * 35) *
              damageMultiplier *
              (scorePct >= 75 ? 1.15 : 0.9)
          )
        : Math.max(15, Math.round(correctCount * 20 * damageMultiplier));
    const damageDealt =
      boss && boss.status === 'active'
        ? Math.min(boss.currentHp, Math.max(10, rawDamage))
        : 0;
    const bossDefeated = Boolean(
      boss && boss.status === 'active' && boss.currentHp - damageDealt <= 0
    );

    const curseResult = processRunMistakesAndRedemptions({
      existingLedger: prev.curseLedger,
      questions,
      answers,
      domains: prev.domains,
      fallbackDomainId: domain.id,
      fallbackDomainName: domain.name,
      source: 'dungeon',
      sourceLabel: `بوابة ${boss?.name ?? domain.name}`,
      nowIso,
    });

    const shadowEval = evaluateAndRecordDungeonShadow({
      shadowEcho: prev.shadowEcho,
      key: `trial:${domain.id}`,
      label: boss?.name ?? domain.name,
      kind: 'dungeon_trial',
      durationSeconds,
      scorePct,
      damageDealt,
      nowIso,
    });

    const newMistakesCount =
      curseResult.newMistakesCount + curseResult.repeatedMistakesCount;
    const redeemedCount = curseResult.redeemedEntries.length;

    if (prev.player && boss) {
      const updatedDungeons = prev.dungeons.map((b) => {
        if (b.id !== bossId) return b;
        const nextHp = Math.max(0, b.currentHp - damageDealt);
        const defeated = nextHp === 0;
        return {
          ...b,
          currentHp: nextHp,
          trialsAttempted: (b.trialsAttempted ?? 0) + 1,
          bestTrialScorePct: Math.max(b.bestTrialScorePct ?? 0, scorePct),
          status:
            defeated && b.status === 'active'
              ? ('defeated_unclaimed' as const)
              : b.status,
        };
      });

      const newLogs = [
        createLog(
          'boss',
          bossDefeated
            ? `إسقاط الزعيم في معركة البوابة: ${boss.name}`
            : `معركة بوابة: ${boss.name} (${scorePct}%)`,
          `تم إلحاق ${damageDealt} ضرر بالزعيم خلال ${durationSeconds} ث${
            redeemedCount > 0 ? ` وتحرير ${redeemedCount} خطأ ملعون` : ''
          }.`,
          nowIso
        ),
      ];
      if (shadowEval.comparison.recordBeaten) {
        newLogs.unshift(
          createLog(
            'shadow_echo',
            `تحطيم شبح البوابة: ${boss.name}`,
            shadowEval.comparison.details,
            nowIso
          )
        );
      }

      setState({
        ...prev,
        dungeons: updatedDungeons,
        curseLedger: curseResult.updatedLedger,
        shadowEcho: shadowEval.updatedShadowEcho,
        logs: [...newLogs, ...prev.logs],
      });
    }

    markRealProgress();
    if (shadowEval.comparison.recordBeaten) {
      playSystemSound('shadow_record');
      showToast(`رقم شبح جديد! ${shadowEval.comparison.headline}`, 'gold');
    } else if (bossDefeated) {
      playSystemSound('overdrive');
      showToast(`سقط الزعيم! افتح بطاقة الزنزانة لاستلام الغنائم.`, 'gold');
    } else if (scorePct >= 60) {
      playSystemSound('success');
      showToast(`تم توجيه -${damageDealt} ضرر لزعيم البوابة`, 'cyan');
    } else {
      playSystemSound('warning');
      showToast(`اكتمل الاشتباك بدقة ${scorePct}% (-${damageDealt} ضرر)`, 'crimson');
    }

    return {
      scorePct,
      correctCount,
      totalQuestions,
      damageDealt,
      bossDefeated,
      newMistakesCount,
      redeemedCount,
      shadowComparison: shadowEval.comparison,
    };
  };

  // --- Focus Timer Completion (Consecutive Fatigue, Burnout Shield, AGI Discount, STR Boss Damage, Shadow Echo) ---
  const handleCompleteFocusSession = ({
    minutes,
    domainId,
    questId,
    penaltyId,
    bossId,
  }: {
    minutes: number;
    domainId: string;
    questId: string | null;
    penaltyId: string | null;
    bossId: string | null;
  }) => {
    const prev = state;
    if (!prev.player) return;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const activePenaltiesCount = prev.penalties.filter(
      (p) => p.status !== 'resolved'
    ).length;
    const mods = computePlayerStatModifiers(prev.player, prev.skills, nowMs);
    const effectiveBossId = mods.burnoutActive ? null : bossId;

    const baseFocusExp = Math.max(
      15,
      Math.round(
        minutes *
          2.2 *
          mods.expMultiplier *
          (1 + mods.intStudyExpBonus) *
          mods.overdriveExpMultiplier *
          (1 - mods.fatigueZone.expPenaltyRate)
      )
    );
    const rawExp = activePenaltiesCount > 0 ? 0 : baseFocusExp;

    const prog = applyExpAndLevels(prev.player, rawExp);
    const triggeredLevelUp: LevelUpInfo | null =
      prog.leveledUp && activePenaltiesCount === 0
        ? {
            fromLevel: prog.fromLevel,
            toLevel: prog.toLevel,
            rankedUp: prog.rankedUp,
            fromRank: prog.fromRank,
            toRank: prog.toRank,
            statPointsGained: prog.statPointsGained,
            skillPointsGained: prog.skillPointsGained,
          }
        : null;

    const updatedDomains = prev.domains.map((d) =>
      d.id === domainId ? applyDomainExp(d, rawExp, minutes) : d
    );

    const activeRecoveryCount = prev.quests.filter(
      (q) => q.isRecoveryQuest && q.status !== 'claimed'
    ).length;
    const nextConsecutive = prev.player.consecutiveFocusSessions + 1;
    const staminaDrop = Math.max(
      4,
      Math.round(minutes * 0.25 * (1 - mods.vitFatigueReduction * 0.5))
    );
    const rawFatigueGain =
      minutes * 0.25 +
      (nextConsecutive - 1) * 6 +
      activeRecoveryCount * 2 +
      (effectiveBossId ? 8 : 0);
    const fatigueRise = Math.max(
      4,
      Math.round(rawFatigueGain * mods.effectiveFatigueMultiplier)
    );

    let autoVerifiedCount = 0;

    const updatedQuests = prev.quests.map((q) => {
      if (!questId || q.id !== questId) return q;
      const newFocusTotal = q.focusMinutesLogged + minutes;
      const minReq = computeQuestMinFocusMinutes(
        q.estimatedMinutes,
        prev.player!.stats.agi
      );
      const autoVerified = newFocusTotal >= minReq;
      if (autoVerified && q.proof.status !== 'verified') autoVerifiedCount += 1;

      if (!autoVerified) {
        return { ...q, focusMinutesLogged: newFocusTotal };
      }

      const expBd = computeQuestExpBreakdown(q, prev.player!, prev.skills, nowMs);
      const reason = `تم توثيق ${newFocusTotal} دقيقة من التركيز العميق المطابق لشرط النظام.`;
      return {
        ...q,
        focusMinutesLogged: newFocusTotal,
        status: 'completed_unclaimed' as const,
        proof: {
          ...q.proof,
          status: 'verified' as const,
          focusSessionLog: {
            sessionId: uid('flog'),
            minutes: newFocusTotal,
            completedAt: nowIso,
          },
          submittedAt: nowIso,
          verifiedAt: nowIso,
          seal: buildSystemProofSeal({
            verdict: 'verified',
            channelsUsed: ['focus_timer'],
            reason,
            decidedAt: nowIso,
            rewardBreakdown: {
              baseExp: q.expReward,
              finalExp: expBd.finalExp,
              intBonusPct: expBd.intBonusPct,
              strBonusPct: expBd.strBonusPct,
              agiSpeedBonusPct: expBd.agiSpeedBonusPct,
              perSecretBonusPct: expBd.perSecretBonusPct,
              overdriveBonusPct: expBd.overdriveBonusPct,
              fatiguePenaltyPct: expBd.fatiguePenaltyPct,
              staminaCost: staminaDrop,
              fatigueGain: fatigueRise,
              streakDaysAfter: prev.player!.streakDays,
            },
          }),
        },
      };
    });

    const updatedPenalties = prev.penalties.map((p) => {
      if (!penaltyId || p.id !== penaltyId) return p;
      const newFocusTotal = p.focusMinutesLogged + minutes;
      const minReq = Math.max(5, Math.floor(p.estimatedMinutes * 0.5));
      const autoVerified = newFocusTotal >= minReq;
      if (autoVerified && p.proof.status !== 'verified') autoVerifiedCount += 1;

      if (!autoVerified) {
        return { ...p, focusMinutesLogged: newFocusTotal };
      }

      const reason = `تم توثيق ${newFocusTotal} دقيقة تركيز لإتمام عقوبة النظام.`;
      return {
        ...p,
        focusMinutesLogged: newFocusTotal,
        status: 'completed_unclaimed' as const,
        proof: {
          ...p.proof,
          status: 'verified' as const,
          focusSessionLog: {
            sessionId: uid('flog'),
            minutes: newFocusTotal,
            completedAt: nowIso,
          },
          submittedAt: nowIso,
          verifiedAt: nowIso,
          seal: buildSystemProofSeal({
            verdict: 'verified',
            channelsUsed: ['focus_timer'],
            reason,
            decidedAt: nowIso,
            rewardBreakdown: {
              baseExp: p.expReward,
              finalExp: p.expReward,
              streakDaysAfter: prev.player!.streakDays,
              notes: [`تخفيض الإرهاق -${p.fatigueReduction}% وفك القفل عند المطالبة.`],
            },
          }),
        },
      };
    });

    let bossDmgText = '';
    const updatedDungeons = prev.dungeons.map((b) => {
      if (!effectiveBossId || b.id !== effectiveBossId || b.status !== 'active')
        return b;
      const dmg = Math.round(
        minutes * 4 * mods.effectiveBossDamageMultiplier
      );
      const nextHp = Math.max(0, b.currentHp - dmg);
      bossDmgText = ` وتوجيه ${dmg} ضرر إلى "${b.name}".`;
      return {
        ...b,
        currentHp: nextHp,
        status:
          nextHp === 0 ? ('defeated_unclaimed' as const) : ('active' as const),
      };
    });

    let postFocusPlayer = {
      ...prog.updatedPlayer,
      stamina: Math.max(0, prog.updatedPlayer.stamina - staminaDrop),
      fatigue: Math.min(100, prog.updatedPlayer.fatigue + fatigueRise),
      consecutiveFocusSessions: nextConsecutive,
      totalFocusMinutes: prev.player.totalFocusMinutes + minutes,
      verifiedProofCount: prev.player.verifiedProofCount + autoVerifiedCount,
      cleanProofStreak: prev.player.cleanProofStreak + autoVerifiedCount,
    };
    if (autoVerifiedCount > 0) {
      postFocusPlayer = updateDailyStreak(postFocusPlayer);
    }

    const burnoutEval = evaluateBurnoutTrigger(postFocusPlayer, nowMs);
    postFocusPlayer = burnoutEval.updatedPlayer;
    const burnoutTriggered = burnoutEval.triggered;

    const targetDomain = updatedDomains.find((d) => d.id === domainId);
    const focusShadowEval = evaluateAndRecordFocusShadow({
      shadowEcho: prev.shadowEcho,
      domainId,
      domainName: targetDomain?.name ?? 'التركيز العام',
      minutes,
      consecutiveStreak: nextConsecutive,
      nowIso,
    });

    const achEval = evaluateAchievements({
      ...prev,
      player: postFocusPlayer,
    });

    const remainingActivePenalties = updatedPenalties.filter(
      (p) => p.status !== 'resolved'
    ).length;
    const titled = applyTitleGovernance(
      achEval.updatedPlayer,
      remainingActivePenalties
    );

    let nextRareDungeons = prev.rareDungeons;
    let droppedKeyItem: RareDungeonItem | null = null;
    const rareLogs = [];
    if (autoVerifiedCount > 0 && questId) {
      const verifiedQuest = updatedQuests.find((q) => q.id === questId);
      if (verifiedQuest) {
        const candidateKey = maybeDropRareDungeonKey({
          player: postFocusPlayer,
          domains: updatedDomains,
          existingRareDungeons: prev.rareDungeons,
          sourceQuestTitle: verifiedQuest.title,
          difficulty: verifiedQuest.difficulty,
        });
        if (candidateKey) {
          droppedKeyItem = candidateKey;
          nextRareDungeons = [candidateKey, ...prev.rareDungeons];
          rareLogs.push(
            createLog(
              'rare_dungeon',
              `سقوط مفتاح زنزانة نادرة: ${candidateKey.keyName}`,
              `كشف النظام "${candidateKey.dungeonName}" (رتبة ${candidateKey.rank}). الموقع: ${candidateKey.locationInApp}.`
            )
          );
        }
      }
    }

    const newLogs = [
      createLog(
        effectiveBossId ? 'boss' : 'proof',
        `تسجيل جلسة تركيز موثقة (${minutes} دقيقة)`,
        `${
          activePenaltiesCount > 0
            ? 'تم توثيق وقت الجلسة مع تعليق EXP بسبب العقوبة النشطة'
            : `تم اكتساب +${rawExp} EXP`
        }${bossDmgText}${
          questId || penaltyId ? ' وتحديث سجل الإثبات.' : '.'
        }`
      ),
      ...rareLogs,
      ...achEval.achievementLogs,
    ];
    if (focusShadowEval.comparison.recordBeaten) {
      newLogs.unshift(
        createLog(
          'shadow_echo',
          `رقم شبح جديد في التركيز: ${targetDomain?.name ?? 'التركيز'}`,
          focusShadowEval.comparison.details,
          nowIso
        )
      );
    }
    if (burnoutEval.burnoutLog) newLogs.unshift(burnoutEval.burnoutLog);
    if (titled.titleLog) newLogs.unshift(titled.titleLog);

    setState({
      ...prev,
      player: titled.updatedPlayer,
      domains: updatedDomains,
      quests: updatedQuests,
      penalties: updatedPenalties,
      dungeons: updatedDungeons,
      rareDungeons: nextRareDungeons,
      shadowEcho: focusShadowEval.updatedShadowEcho,
      achievements: achEval.updatedAchievements,
      logs: [...newLogs, ...prev.logs],
    });

    setFocusQuestId(null);
    setFocusPenaltyId(null);
    markRealProgress();

    if (droppedKeyItem) {
      setDroppedRareKey(droppedKeyItem);
      playSystemSound('overdrive');
      showToast(
        `اكتشاف نادر! حصلت على مفتاح: ${droppedKeyItem.keyName}`,
        'gold'
      );
    } else if (burnoutTriggered) {
      playSystemSound('burnout');
      showToast(
        'بلغ الإرهاق 85%+! تم تفعيل درع الاحتراق وقفل الراحة الإلزامي.',
        'crimson'
      );
    } else if (triggeredLevelUp) {
      playSystemSound('level_up');
      setLevelUpInfo(triggeredLevelUp);
    } else if (focusShadowEval.comparison.recordBeaten) {
      playSystemSound('shadow_record');
      showToast(`رقم شبح جديد! ${focusShadowEval.comparison.headline}`, 'gold');
    } else {
      playSystemSound('verified');
      showToast(`تم توثيق جلسة تركيز ${minutes} دقيقة بنجاح`, 'gold');
    }
    window.setTimeout(() => triggerObservationCheck('swift_completion'), 1400);
  };

  // --- Hidden Rare Dungeon Handlers (Zero Penalty on Fail; Curse Ledger + Shadow Echo + Clear Banner) ---
  const handleRareDungeonAttemptFailed = ({
    dungeonId,
    scorePct,
    correctCount,
    totalQuestions,
    timedOut,
    answers,
  }: {
    dungeonId: string;
    scorePct: number;
    correctCount: number;
    totalQuestions: number;
    timedOut: boolean;
    answers: Record<string, number>;
  }) => {
    const prev = state;
    const target = prev.rareDungeons.find((d) => d.id === dungeonId);
    if (!target) return;

    const curseResult = processRunMistakesAndRedemptions({
      existingLedger: prev.curseLedger,
      questions: target.questions,
      answers,
      domains: prev.domains,
      fallbackDomainId: 'rare_domain',
      fallbackDomainName: target.dungeonName,
      source: 'rare_dungeon',
      sourceLabel: target.dungeonName,
    });

    setState({
      ...prev,
      curseLedger: curseResult.updatedLedger,
      rareDungeons: prev.rareDungeons.map((d) =>
        d.id === dungeonId
          ? {
              ...d,
              attemptsCount: d.attemptsCount + 1,
              bestScorePct: Math.max(d.bestScorePct, scorePct),
            }
          : d
      ),
      logs: [
        createLog(
          'rare_dungeon',
          `محاولة غير مكتملة في ${target.dungeonName}`,
          `${
            timedOut ? 'انتهى المؤقت' : `النتيجة ${scorePct}% (${correctCount}/${totalQuestions})`
          } — لا توجد عقوبة أو خصم طاقة، المفتاح لا يزال نشطاً لإعادة المحاولة.`
        ),
        ...prev.logs,
      ],
    });
    playSystemSound('warning');
    showToast('لا توجد عقوبة — يمكنك إعادة دخول الزنزانة النادرة بحرية', 'cyan');
  };

  const handleRareDungeonClearSuccess = ({
    dungeonId,
    scorePct,
    correctCount,
    totalQuestions,
    durationSeconds,
    answers,
  }: {
    dungeonId: string;
    scorePct: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    answers: Record<string, number>;
  }) => {
    const prev = state;
    if (!prev.player) return;
    const target = prev.rareDungeons.find((d) => d.id === dungeonId);
    if (!target || target.status === 'cleared') return;

    const nowIso = new Date().toISOString();
    const curseResult = processRunMistakesAndRedemptions({
      existingLedger: prev.curseLedger,
      questions: target.questions,
      answers,
      domains: prev.domains,
      fallbackDomainId: 'rare_domain',
      fallbackDomainName: target.dungeonName,
      source: 'rare_dungeon',
      sourceLabel: target.dungeonName,
      nowIso,
    });

    const shadowEval = evaluateAndRecordDungeonShadow({
      shadowEcho: prev.shadowEcho,
      key: `rare:${target.templateId}`,
      label: target.dungeonName,
      kind: 'rare_dungeon',
      durationSeconds,
      scorePct,
      nowIso,
    });

    const mods = computePlayerStatModifiers(prev.player, prev.skills);
    const prog = applyExpAndLevels(prev.player, target.reward.exp);
    const levelUpFromClear: LevelUpInfo | null = prog.leveledUp
      ? {
          fromLevel: prog.fromLevel,
          toLevel: prog.toLevel,
          rankedUp: prog.rankedUp,
          fromRank: prog.fromRank,
          toRank: prog.toRank,
          statPointsGained: prog.statPointsGained + target.reward.statPoints,
          skillPointsGained: prog.skillPointsGained + target.reward.skillPoints,
        }
      : null;

    let updatedPlayer: PlayerProfile = {
      ...prog.updatedPlayer,
      statPoints: prog.updatedPlayer.statPoints + target.reward.statPoints,
      skillPoints: prog.updatedPlayer.skillPoints + target.reward.skillPoints,
      stamina: Math.min(
        mods.maxStamina,
        prog.updatedPlayer.stamina + target.reward.staminaRestore
      ),
      fatigue: Math.max(0, prog.updatedPlayer.fatigue - target.reward.fatigueDrop),
      rareDungeonsClearedCount: (prev.player.rareDungeonsClearedCount ?? 0) + 1,
    };

    const extraLogs = [];
    if (target.reward.activatesOverdrive) {
      const odEval = activateOverdriveMode(
        updatedPlayer,
        `تطهير الزنزانة النادرة: ${target.dungeonName}`
      );
      updatedPlayer = odEval.updatedPlayer;
      if (odEval.overdriveLog) extraLogs.unshift(odEval.overdriveLog);
    }
    if (shadowEval.comparison.recordBeaten) {
      extraLogs.unshift(
        createLog(
          'shadow_echo',
          `تحطيم شبح الزنزانة النادرة: ${target.dungeonName}`,
          shadowEval.comparison.details,
          nowIso
        )
      );
    }

    const activePenaltiesCount = prev.penalties.filter(
      (p) => p.status !== 'resolved'
    ).length;
    const achEval = evaluateAchievements({
      ...prev,
      player: updatedPlayer,
    });
    const titled = applyTitleGovernance(
      achEval.updatedPlayer,
      activePenaltiesCount
    );

    const updatedRareDungeons = prev.rareDungeons.map((d) =>
      d.id === dungeonId
        ? {
            ...d,
            status: 'cleared' as const,
            attemptsCount: d.attemptsCount + 1,
            bestScorePct: Math.max(d.bestScorePct, scorePct),
            clearedAt: nowIso,
            clearDurationSeconds: durationSeconds,
          }
        : d
    );

    const clearBanner: RareDungeonClearInfo = {
      dungeonName: target.dungeonName,
      rank: target.rank,
      durationSeconds,
      scorePct,
      correctCount,
      totalQuestions,
      gainedExp: target.reward.exp,
      statPoints: target.reward.statPoints,
      skillPoints: target.reward.skillPoints,
      staminaRestore: target.reward.staminaRestore,
      fatigueDrop: target.reward.fatigueDrop,
      activatesOverdrive: target.reward.activatesOverdrive,
      shadowComparison: shadowEval.comparison,
    };

    const newLogs = [
      createLog(
        'rare_dungeon',
        `تم إنهاء الزنزانة: ${target.dungeonName}`,
        `الوقت المستغرق: ${formatDurationSecondsArabic(
          durationSeconds
        )} · الدقة: ${scorePct}% · المكافآت: +${target.reward.exp} EXP و+${target.reward.statPoints} تطوير و+${target.reward.skillPoints} مهارة.`
      ),
      ...extraLogs,
      ...achEval.achievementLogs,
    ];
    if (titled.titleLog) newLogs.unshift(titled.titleLog);

    setState({
      ...prev,
      player: titled.updatedPlayer,
      rareDungeons: updatedRareDungeons,
      curseLedger: curseResult.updatedLedger,
      shadowEcho: shadowEval.updatedShadowEcho,
      achievements: achEval.updatedAchievements,
      logs: [...newLogs, ...prev.logs],
    });

    markRealProgress();
    setActiveRareDungeonRun(null);
    if (levelUpFromClear) {
      setPendingLevelUpAfterRare(levelUpFromClear);
    }
    setRareDungeonClearInfo(clearBanner);
    playSystemSound(shadowEval.comparison.recordBeaten ? 'shadow_record' : 'overdrive');
  };

  // --- Domains CRUD ---
  const handleAddDomain = (payload: {
    name: string;
    color: DomainColor;
    icon: DomainIconKey;
    weeklyTargetHours: number;
  }) => {
    const newDom: DomainItem = {
      id: uid('dom'),
      name: payload.name,
      color: payload.color,
      icon: payload.icon,
      level: 1,
      exp: 0,
      expToNext: domainExpForLevel(1),
      weeklyTargetHours: payload.weeklyTargetHours,
      completedMinutes: 0,
    };
    setState((prev) => {
      const nextDomains = [...prev.domains, newDom];
      const generated = prev.player
        ? generateSystemDailyQuests(prev.player, [newDom], prev.quests, 1)
        : [];
      return {
        ...prev,
        domains: nextDomains,
        quests: [...generated, ...prev.quests],
        logs: [
          createLog(
            'system',
            `إضافة مجال جديد: ${newDom.name}`,
            `الهدف الأسبوعي: ${newDom.weeklyTargetHours} ساعة. ${
              generated.length > 0 ? 'أسند النظام مهمة تأسيسية لهذا المجال.' : ''
            }`
          ),
          ...prev.logs,
        ],
      };
    });
    showToast(`تمت إضافة "${payload.name}" وإسناد مهمة النظام الخاصة به`, 'cyan');
  };

  const handleUpdateDomain = (updated: DomainItem) => {
    setState((prev) => ({
      ...prev,
      domains: prev.domains.map((d) => (d.id === updated.id ? updated : d)),
    }));
    showToast('تم تحديث بيانات المجال', 'cyan');
  };

  const handleDeleteDomain = (domainId: string) => {
    setState((prev) => ({
      ...prev,
      domains: prev.domains.filter((d) => d.id !== domainId),
    }));
    showToast('تم حذف المجال', 'cyan');
  };

  // --- Skill Tree Upgrade ---
  const handleUpgradeSkill = (skillId: string) => {
    setState((prev) => {
      if (!prev.player) return prev;
      const skill = prev.skills.find((s) => s.id === skillId);
      if (!skill || skill.level >= skill.maxLevel) return prev;
      if (prev.player.skillPoints < skill.costPerLevel) return prev;

      const nextLevel = skill.level + 1;
      return {
        ...prev,
        player: {
          ...prev.player,
          skillPoints: prev.player.skillPoints - skill.costPerLevel,
        },
        skills: prev.skills.map((s) =>
          s.id === skillId ? { ...s, level: nextLevel } : s
        ),
        logs: [
          createLog(
            'skill',
            `ترقية مهارة: ${skill.name}`,
            `وصلت المهارة إلى المستوى ${nextLevel} (${skill.effectLabel}).`
          ),
          ...prev.logs,
        ],
      };
    });
    playSystemSound('stat');
    showToast('تم تفعيل ترقية المهارة بنجاح', 'gold');
  };

  // --- Profile Settings Update ---
  const handleUpdateProfile = (updates: {
    name: string;
    track: string;
    dailyHours: number;
    peakWindow: PeakWindow;
    motivationStyle: MotivationStyle;
  }) => {
    setState((prev) => {
      if (!prev.player) return prev;
      return {
        ...prev,
        player: {
          ...prev.player,
          ...updates,
        },
        logs: [
          createLog(
            'system',
            'تحديث إعدادات الصياد',
            'تم تحديث الملف الشخصي وتفضيلات النظام.'
          ),
          ...prev.logs,
        ],
      };
    });
  };

  // --- View Routing ---
  if (viewMode === 'boot') {
    return (
      <BootScreen
        hasExistingPlayer={Boolean(state.initialized && state.player)}
        existingPlayer={state.player}
        onStartOnboarding={handleStartOnboarding}
        onContinueExisting={handleContinueExisting}
      />
    );
  }

  if (viewMode === 'onboarding') {
    return (
      <OnboardingWizard
        isRerun={isRerunOnboarding}
        initialValues={
          isRerunOnboarding && state.player
            ? {
                name: state.player.name,
                track: state.player.track,
                accentColor: state.accentColor,
                dailyHours: state.player.dailyHours,
                peakWindow: state.player.peakWindow,
                motivationStyle: state.player.motivationStyle,
              }
            : { accentColor: state.accentColor }
        }
        onPreviewAccentColor={(hex) =>
          applySystemAccentCssVars(hex, state.theme)
        }
        onComplete={handleCompleteOnboarding}
        onCancel={() => {
          if (state.initialized && state.player) {
            applySystemAccentCssVars(state.accentColor, state.theme);
            setViewMode('app');
          } else {
            const fresh = createEmptyState(state.theme);
            applySystemAccentCssVars(fresh.accentColor, fresh.theme);
            setState({
              ...fresh,
              soundEnabled: state.soundEnabled,
              soundVolume: state.soundVolume,
            });
            setViewMode('boot');
          }
        }}
      />
    );
  }

  const player = state.player;
  if (!player) {
    return (
      <BootScreen
        hasExistingPlayer={false}
        existingPlayer={null}
        onStartOnboarding={handleStartOnboarding}
        onContinueExisting={handleContinueExisting}
      />
    );
  }

  const navItems: Array<{
    id: AppScreen;
    label: string;
    icon: typeof Activity;
  }> = [
    { id: 'status', label: 'الحالة', icon: Activity },
    { id: 'quests', label: 'المهام', icon: CheckSquare },
    { id: 'exams', label: 'الاختبارات', icon: ClipboardCheck },
    { id: 'domains', label: 'المجالات', icon: Layers },
    { id: 'system', label: 'النظام', icon: ScrollText },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#07090F] text-slate-900 dark:text-slate-100 hud-grid-bg flex flex-col lg:flex-row">
      {/* DESKTOP SIDEBAR (Right-aligned in RTL) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-[#0B0E17] border-l border-slate-200 dark:border-slate-800/90 p-5 justify-between">
        <div className="space-y-6">
          <div>
            <span
              className="inline-block text-[11px] font-bold font-mono-num tracking-wider sys-accent-text"
              dir="ltr"
            >
              SOLO SYSTEM
            </span>
            <h1 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
              THE SYSTEM // نظام اليقظة
            </h1>
          </div>

          {/* Mini Hunter Status */}
          <div className="rounded-2xl bg-slate-50 dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {player.name}
              </span>
              <span
                className={`text-xs font-extrabold font-mono-num px-2 py-0.5 rounded-lg border ${getRankBadgeClasses(
                  player.rank
                )}`}
                dir="ltr"
              >
                {player.rank}
              </span>
            </div>
            <div className="text-xs font-semibold sys-accent-text truncate">
              {player.title}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
              <span>Lv.{player.level}</span>
              <span>إرهاق {player.fatigue}%</span>
            </div>
          </div>

          {/* Primary Desktop Nav */}
          <nav className="space-y-1.5" aria-label="التنقل الرئيسي">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'quests') setQuestInitialTab('daily');
                    if (item.id !== activeScreen) {
                      window.setTimeout(() => triggerObservationCheck('navigation'), 700);
                    }
                    setActiveScreen(item.id);
                  }}
                  className={`w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-bold flex items-center gap-3 transition-colors whitespace-nowrap border ${
                    active
                      ? 'sys-accent-soft'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#111625] hover:text-slate-900 dark:hover:text-white border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Controls */}
        <div className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setFocusQuestId(null);
              setFocusPenaltyId(null);
              setFocusModalOpen(true);
            }}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Timer className="w-4 h-4 shrink-0" />
            <span>بدء جلسة تركيز</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-sound="toggle"
              onClick={() =>
                handleToggleTheme(state.theme === 'dark' ? 'day' : 'dark')
              }
              aria-label="تبديل المظهر"
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#111625] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors whitespace-nowrap"
            >
              {state.theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>نهاري</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 sys-accent-text shrink-0" />
                  <span>داكن</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-sound="none"
              onClick={() => handleToggleSound(!state.soundEnabled)}
              aria-label={state.soundEnabled ? 'كتم صوت النظام' : 'تفعيل صوت النظام'}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                state.soundEnabled
                  ? 'sys-accent-soft'
                  : 'bg-slate-100 dark:bg-[#111625] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {state.soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>الصوت</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 shrink-0" />
                  <span>صامت</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* MOBILE / TABLET TOP BAR */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 dark:bg-[#0B0E17]/95 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
            نظام اليقظة
          </span>
          <span
            className="text-[10px] font-bold font-mono-num sys-accent-text whitespace-nowrap shrink-0"
            dir="ltr"
          >
            SOLO SYSTEM
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-sound="none"
            onClick={() => handleToggleSound(!state.soundEnabled)}
            aria-label={state.soundEnabled ? 'كتم صوت النظام' : 'تفعيل صوت النظام'}
            className={`min-h-[40px] min-w-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 transition-colors shrink-0 ${
              state.soundEnabled
                ? 'sys-accent-soft'
                : 'bg-slate-100 dark:bg-[#151C2F] border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            {state.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setFocusQuestId(null);
              setFocusPenaltyId(null);
              setFocusModalOpen(true);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Timer className="w-3.5 h-3.5" />
            <span>تركيز</span>
          </button>
        </div>
      </header>

      {/* MAIN CONTENT VIEWPORT */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-10">
        <motion.div
          key={activeScreen}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7"
        >
          {activeScreen === 'status' && (
            <StatusWindow
              player={player}
              domains={state.domains}
              quests={state.quests}
              penalties={state.penalties}
              dungeons={state.dungeons}
              rareDungeons={state.rareDungeons}
              skills={state.skills}
              achievements={state.achievements}
              logs={state.logs}
              onAllocateStat={handleAllocateStat}
              onRecoverStamina={handleRecoverStamina}
              onOpenFocusTimer={() => {
                setFocusQuestId(null);
                setFocusPenaltyId(null);
                setFocusModalOpen(true);
              }}
              onSyncQuests={handleSyncQuests}
              onSummonDungeon={handleSummonDungeon}
              onOpenQuestProof={handleOpenQuestProof}
              onClaimQuest={handleClaimQuest}
              onOpenRareDungeons={openRareDungeonsTab}
              onNavigate={(screen) => {
                if (screen === 'quests') setQuestInitialTab('daily');
                setActiveScreen(screen);
              }}
            />
          )}

          {activeScreen === 'quests' && (
            <QuestsDungeons
              player={player}
              domains={state.domains}
              quests={state.quests}
              penalties={state.penalties}
              dungeons={state.dungeons}
              rareDungeons={state.rareDungeons}
              skills={state.skills}
              curseLedger={state.curseLedger}
              shadowEcho={state.shadowEcho}
              initialTab={questInitialTab}
              onSyncQuests={handleSyncQuests}
              onSummonDungeon={handleSummonDungeon}
              onEnterRareDungeon={(rd) => setActiveRareDungeonRun(rd)}
              onOpenDungeonTrial={(boss) => setActiveDungeonTrialBoss(boss)}
              onOpenQuestProof={handleOpenQuestProof}
              onOpenPenaltyProof={handleOpenPenaltyProof}
              onOpenMilestoneProof={handleOpenMilestoneProof}
              onStartFocusForQuest={(qid) => {
                setFocusQuestId(qid);
                setFocusPenaltyId(null);
                setFocusModalOpen(true);
              }}
              onClaimQuest={handleClaimQuest}
              onMarkQuestOverdue={handleMarkQuestOverdue}
              onRunEndOfDayCheck={handleRunEndOfDayCheck}
              onSimulateOverduePenalty={handleSimulateOverduePenalty}
              onClaimPenalty={handleClaimPenalty}
              onClaimBossReward={handleClaimBossReward}
            />
          )}

          {activeScreen === 'exams' && (
            <ExamsWeaknessRadar
              player={player}
              skills={state.skills}
              domains={state.domains}
              quests={state.quests}
              examHistory={state.examHistory}
              weaknessTopics={state.weaknessTopics}
              curseLedger={state.curseLedger}
              shadowEcho={state.shadowEcho}
              onExamActiveChange={setIsExamRunningInTab}
              onCompleteExam={handleCompleteExam}
              onGoToQuests={() => {
                setQuestInitialTab('daily');
                setActiveScreen('quests');
              }}
            />
          )}

          {activeScreen === 'domains' && (
            <DomainsSkillTree
              domains={state.domains}
              quests={state.quests}
              skills={state.skills}
              skillPoints={player.skillPoints}
              onAddDomain={handleAddDomain}
              onUpdateDomain={handleUpdateDomain}
              onDeleteDomain={handleDeleteDomain}
              onUpgradeSkill={handleUpgradeSkill}
            />
          )}

          {activeScreen === 'system' && (
            <SystemLogSettings
              player={player}
              logs={state.logs}
              theme={state.theme}
              accentColor={state.accentColor}
              soundEnabled={state.soundEnabled}
              soundVolume={state.soundVolume}
              quietMode={state.quietMode}
              onToggleTheme={handleToggleTheme}
              onChangeAccentColor={handleChangeAccentColor}
              onToggleSound={handleToggleSound}
              onChangeSoundVolume={handleChangeSoundVolume}
              onToggleQuietMode={handleToggleQuietMode}
              onUpdateProfile={handleUpdateProfile}
              onRerunOnboarding={() => {
                setIsRerunOnboarding(true);
                setViewMode('onboarding');
              }}
              onImportBackup={handleImportBackup}
              onResetAll={handleResetAll}
            />
          )}
        </motion.div>
      </main>

      {/* MOBILE / TABLET FIXED BOTTOM NAVIGATION (5 Tabs) */}
      <nav
        aria-label="شريط التنقل السفلي"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#0B0E17]/95 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'quests') setQuestInitialTab('daily');
                if (item.id !== activeScreen) {
                  window.setTimeout(() => triggerObservationCheck('navigation'), 700);
                }
                setActiveScreen(item.id);
              }}
              className={`min-h-[44px] h-full px-1 flex flex-col items-center justify-center gap-1 transition-colors ${
                active
                  ? 'sys-accent-text font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] sm:text-[11px] leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* HUD TOAST NOTIFICATION */}
      {hudToast && (
        <motion.div
          key={hudToast.message}
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          className={`fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-sm z-40 rounded-xl px-4 py-3 text-xs font-bold shadow-xl border ${
            hudToast.tone === 'crimson'
              ? 'bg-rose-600 text-white border-rose-400 hud-glow-crimson'
              : hudToast.tone === 'gold'
                ? 'bg-amber-500 text-slate-950 border-amber-300 hud-glow-gold'
                : 'bg-slate-900 dark:bg-[#151C2F] text-white sys-accent-border hud-glow-accent'
          }`}
        >
          {hudToast.message}
        </motion.div>
      )}

      {/* MANDATORY PROOF SUBMISSION MODAL */}
      <ProofSubmissionModal
        target={proofTarget}
        onClose={() => setProofTarget(null)}
        onSubmitProof={handleSubmitProof}
        onLaunchFocusForTarget={(target) => {
          if (target.kind === 'quest') {
            setFocusQuestId(target.id);
            setFocusPenaltyId(null);
          } else if (target.kind === 'penalty') {
            setFocusPenaltyId(target.id);
            setFocusQuestId(null);
          }
          setFocusModalOpen(true);
        }}
      />

      {/* FOCUS TIMER MODAL */}
      <FocusTimerModal
        open={focusModalOpen}
        player={player}
        skills={state.skills}
        domains={state.domains}
        quests={state.quests}
        penalties={state.penalties}
        dungeons={state.dungeons}
        shadowEcho={state.shadowEcho}
        preselectedQuestId={focusQuestId}
        preselectedPenaltyId={focusPenaltyId}
        onClose={() => {
          setFocusModalOpen(false);
          setFocusQuestId(null);
          setFocusPenaltyId(null);
        }}
        onCompleteSession={handleCompleteFocusSession}
      />

      {/* STANDARD DUNGEON GATE TRIAL MODAL */}
      <DungeonTrialModal
        boss={activeDungeonTrialBoss}
        domain={state.domains.find(
          (d) => d.id === activeDungeonTrialBoss?.domainId
        )}
        curseLedger={state.curseLedger}
        shadowRecord={
          activeDungeonTrialBoss
            ? state.shadowEcho.dungeons[`trial:${activeDungeonTrialBoss.domainId}`]
            : undefined
        }
        onClose={() => setActiveDungeonTrialBoss(null)}
        onCompleteTrial={handleCompleteDungeonTrial}
      />

      {/* RARE DUNGEON KEY DROP OVERLAY */}
      <RareKeyDropOverlay
        droppedDungeon={droppedRareKey}
        onGoToRareDungeons={() => {
          setDroppedRareKey(null);
          openRareDungeonsTab();
        }}
        onClose={() => setDroppedRareKey(null)}
      />

      {/* HIDDEN RARE DUNGEON RUN MODAL (ZERO PENALTY ON FAIL) */}
      <RareDungeonRunModal
        dungeon={activeRareDungeonRun}
        curseLedger={state.curseLedger}
        shadowRecord={
          activeRareDungeonRun
            ? state.shadowEcho.dungeons[`rare:${activeRareDungeonRun.templateId}`]
            : undefined
        }
        onClose={() => setActiveRareDungeonRun(null)}
        onAttemptFailed={handleRareDungeonAttemptFailed}
        onClearSuccess={handleRareDungeonClearSuccess}
      />

      {/* RARE DUNGEON CLEAR CELEBRATION BANNER */}
      <RareDungeonClearOverlay
        info={rareDungeonClearInfo}
        onClose={() => {
          setRareDungeonClearInfo(null);
          if (pendingLevelUpAfterRare) {
            playSystemSound('level_up');
            setLevelUpInfo(pendingLevelUpAfterRare);
            setPendingLevelUpAfterRare(null);
          }
        }}
      />

      {/* SYSTEM OBSERVATION PING HUD */}
      <ObservationPingHud
        ping={activeObservationPing}
        focusedMode={isFocusedActivity}
        onDismiss={() => setActiveObservationPing(null)}
      />

      {/* LEVEL-UP OVERLAY */}
      <LevelUpOverlay
        info={levelUpInfo}
        onClose={() => setLevelUpInfo(null)}
      />
    </div>
  );
}
