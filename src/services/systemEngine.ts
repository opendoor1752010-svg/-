import {
  AppState,
  CoreStats,
  DifficultyRank,
  DomainColor,
  DomainIconKey,
  DomainItem,
  DungeonBoss,
  HunterRank,
  MotivationStyle,
  OnboardingInput,
  PeakWindow,
  PenaltyTask,
  PlayerProfile,
  ProofAttachment,
  ProofRewardBreakdown,
  QuestItem,
  QuestProof,
  StatKey,
  SystemAchievement,
  SystemLogEntry,
  SystemLogType,
  SystemProofSeal,
  SystemSkill,
  TitleHistoryEntry,
  WeaknessTopicStat,
} from '../types/system';
import { DEFAULT_ACCENT_HEX, normalizeHex } from './accentTheme';
import { createEmptyShadowEchoState } from './shadowEchoEngine';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`;
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function expForLevel(level: number): number {
  return Math.round(120 + (level - 1) * 65 + Math.pow(level - 1, 1.45) * 28);
}

export function domainExpForLevel(level: number): number {
  return Math.round(100 + (level - 1) * 55);
}

export function calculateRankForLevel(level: number): HunterRank {
  if (level >= 40) return 'S-Rank+';
  if (level >= 30) return 'S-Rank';
  if (level >= 22) return 'A-Rank';
  if (level >= 15) return 'B-Rank';
  if (level >= 9) return 'C-Rank';
  if (level >= 4) return 'D-Rank';
  return 'E-Rank';
}

export const QUEST_SYNC_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes
export const PENALTY_DEADLINE_HOURS = 4;
export const OVERDRIVE_DURATION_MS = 15 * 60 * 1000; // 15 minutes
export const PER_SECRET_QUEST_THRESHOLD = 14;
export const PER_EARLY_ALERT_THRESHOLD = 15;

export const DIFFICULTY_EXP_BASE: Record<DifficultyRank, number> = {
  E: 35,
  D: 55,
  C: 85,
  B: 130,
  A: 190,
  S: 280,
};

export const DIFFICULTY_STAMINA_COST: Record<DifficultyRank, number> = {
  E: 6,
  D: 10,
  C: 14,
  B: 20,
  A: 26,
  S: 34,
};

export const STAT_META: Record<
  StatKey,
  { code: string; ar: string; hint: string }
> = {
  str: { code: 'STR', ar: 'القوة', hint: 'يرفع ضرر زعماء الزنزانات وعوائد المهام الثقيلة B/A/S' },
  agi: { code: 'AGI', ar: 'الرشاقة', hint: 'يختصر وقت التوثيق ويمنح مكافآت السرعة (Speedrun)' },
  vit: { code: 'VIT', ar: 'الحيوية', hint: 'يرفع سعة الطاقة، يقلل الإرهاق، ويسرّع فك درع الاحتراق' },
  int: { code: 'INT', ar: 'الذكاء', hint: 'يضاعف خبرة الدراسة والبرمجة والاختبارات والمراجعة' },
  per: { code: 'PER', ar: 'الإدراك', hint: 'يكشف المهام السرية (≥14) وينبه مبكراً لنقاط الضعف (≥15)' },
};

export const PEAK_WINDOW_LABELS: Record<PeakWindow, string> = {
  dawn: 'الفجر والصباح الباكر',
  morning: 'الفترة الصباحية',
  afternoon: 'بعد الظهر والعصر',
  night: 'المساء والليل الهادئ',
};

export const MOTIVATION_LABELS: Record<MotivationStyle, string> = {
  competitive: 'تحدي تنافسي وتصعيد سريع',
  balanced: 'انضباط متوازن ومستدام',
  tactical: 'تخطيط تكتيكي وتركيز عميق',
};

export function createEmptyProof(): QuestProof {
  return { status: 'unsubmitted' };
}

// ==========================================
// SURVIVAL, FATIGUE, OVERDRIVE & STAT MODIFIERS
// ==========================================

export function getFatigueZoneInfo(fatigue: number): {
  zone: 'normal' | 'warning' | 'critical';
  expPenaltyRate: number;
  label: string;
} {
  if (fatigue >= 85) {
    return {
      zone: 'critical',
      expPenaltyRate: 0.45,
      label: 'إرهاق حرج — درع الحماية من الاحتراق',
    };
  }
  if (fatigue >= 73) {
    return {
      zone: 'warning',
      expPenaltyRate: 0.3,
      label: 'منطقة تحذير عالية (-30% EXP)',
    };
  }
  if (fatigue >= 60) {
    return {
      zone: 'warning',
      expPenaltyRate: 0.15,
      label: 'منطقة تحذير (-15% EXP)',
    };
  }
  return {
    zone: 'normal',
    expPenaltyRate: 0,
    label: 'إرهاق مستقر',
  };
}

export function computeBurnoutShieldSeconds(vit: number): number {
  return Math.max(45, Math.round(180 - vit * 3));
}

export function isBurnoutShieldActive(
  player: PlayerProfile,
  nowMs = Date.now()
): boolean {
  if (!player.burnoutShieldUntil) return false;
  return new Date(player.burnoutShieldUntil).getTime() > nowMs;
}

export function isOverdriveActive(
  player: PlayerProfile,
  nowMs = Date.now()
): boolean {
  if (!player.overdriveUntil) return false;
  return new Date(player.overdriveUntil).getTime() > nowMs;
}

export function computePlayerStatModifiers(
  player: PlayerProfile,
  skills: SystemSkill[],
  nowMs = Date.now()
) {
  const skillMods = getSkillModifiers(skills);
  const { str, agi, vit, int, per } = player.stats;

  const maxStamina = Math.min(160, 100 + Math.max(0, vit - 10) * 2);
  const vitFatigueReduction = Math.min(0.45, vit * 0.012);
  const vitRecoveryBonus = Math.floor(vit * 0.6);
  const burnoutRestSeconds = computeBurnoutShieldSeconds(vit);

  const intStudyExpBonus = Math.min(0.45, int * 0.012);
  const intExamExpBonus = Math.min(0.55, int * 0.015);

  const strBossDamageMultiplier = 1 + Math.min(0.65, str * 0.018);
  const strHeavyQuestBonus = Math.min(0.35, str * 0.01);

  const agiTimeDiscountPct = Math.min(0.35, agi * 0.008);
  const agiSpeedrunBonus = Math.min(0.4, agi * 0.011);

  const perSecretUnlocked = per >= PER_SECRET_QUEST_THRESHOLD;
  const perEarlyWeaknessThreshold = per >= PER_EARLY_ALERT_THRESHOLD ? 78 : 70;
  const perSecretBonusPct = Math.min(0.35, per * 0.01);

  const overdriveRemainingMs = player.overdriveUntil
    ? Math.max(0, new Date(player.overdriveUntil).getTime() - nowMs)
    : 0;
  const overdriveActive = overdriveRemainingMs > 0;

  const burnoutRemainingMs = player.burnoutShieldUntil
    ? Math.max(0, new Date(player.burnoutShieldUntil).getTime() - nowMs)
    : 0;
  const burnoutActive = burnoutRemainingMs > 0;

  const fatigueZone = getFatigueZoneInfo(player.fatigue);

  return {
    ...skillMods,
    maxStamina,
    vitFatigueReduction,
    vitRecoveryBonus,
    burnoutRestSeconds,
    intStudyExpBonus,
    intExamExpBonus,
    strBossDamageMultiplier,
    strHeavyQuestBonus,
    agiTimeDiscountPct,
    agiSpeedrunBonus,
    perSecretUnlocked,
    perEarlyWeaknessThreshold,
    perSecretBonusPct,
    effectiveBossDamageMultiplier:
      skillMods.bossDamageMultiplier * strBossDamageMultiplier,
    effectiveFatigueMultiplier:
      Math.max(0.3, skillMods.fatigueMultiplier * (1 - vitFatigueReduction)) *
      (overdriveActive ? 0.75 : 1),
    overdriveActive,
    overdriveRemainingMs,
    overdriveExpMultiplier: overdriveActive ? 1.35 : 1,
    overdriveRecoveryMultiplier: overdriveActive ? 1.5 : 1,
    fatigueZone,
    burnoutActive,
    burnoutRemainingMs,
  };
}

export function computeRecoveryCooldownMs(vit: number): number {
  const mins = Math.max(4, 10 - Math.floor(Math.max(0, vit - 10) / 3));
  return mins * 60 * 1000;
}

export interface RecoveryEligibilityResult {
  allowed: boolean;
  blockCode?: 'penalty_lock' | 'burnout_lock' | 'cooldown' | 'no_cause';
  reason: string;
  causeLabel?: string;
  remainingMs: number;
}

export function evaluateRecoveryEligibility(
  player: PlayerProfile,
  penalties: PenaltyTask[],
  skills: SystemSkill[],
  nowMs = Date.now()
): RecoveryEligibilityResult {
  const activePenaltiesCount = penalties.filter(
    (p) => p.status !== 'resolved'
  ).length;
  if (activePenaltiesCount > 0) {
    return {
      allowed: false,
      blockCode: 'penalty_lock',
      reason:
        'الاستشفاء مقفول بأمر النظام أثناء وجود عقوبة نشطة في منطقة العقاب. أنهِ العقوبة بإثبات موثق أولاً.',
      remainingMs: 0,
    };
  }

  const mods = computePlayerStatModifiers(player, skills, nowMs);
  if (mods.burnoutActive) {
    return {
      allowed: false,
      blockCode: 'burnout_lock',
      reason:
        'درع الحماية من الاحتراق مفعّل — الاستشفاء محجوب حتى انتهاء مؤقت الراحة الإلزامية.',
      remainingMs: mods.burnoutRemainingMs,
    };
  }

  const expiredBurnoutReady = Boolean(
    player.burnoutShieldUntil && !mods.burnoutActive
  );

  const cooldownRemainingMs = player.recoveryCooldownUntil
    ? Math.max(0, new Date(player.recoveryCooldownUntil).getTime() - nowMs)
    : 0;
  if (!expiredBurnoutReady && cooldownRemainingMs > 0) {
    return {
      allowed: false,
      blockCode: 'cooldown',
      reason:
        'تم استنفاد نافذة الاستشفاء مؤخراً. انتظر انتهاء فترة التهدئة قبل طلب استشفاء جديد.',
      remainingMs: cooldownRemainingMs,
    };
  }

  const highFatigue = player.fatigue >= 35;
  const depletedStamina = player.stamina <= mods.maxStamina - 20;
  const hasConsecutiveWork = player.consecutiveFocusSessions >= 1;

  if (!expiredBurnoutReady && !highFatigue && !depletedStamina && !hasConsecutiveWork) {
    return {
      allowed: false,
      blockCode: 'no_cause',
      reason:
        'لا يوجد مبرر نظامي للاستشفاء حالياً (الطاقة مستقرة والإرهاق منخفض). يتاح عند الإرهاق ≥ 35% أو انخفاض الطاقة بـ 20 نقطة أو بعد جلسة تركيز.',
      remainingMs: 0,
    };
  }

  const causeParts: string[] = [];
  if (expiredBurnoutReady) causeParts.push('انتهاء حجز درع الاحتراق');
  if (highFatigue) causeParts.push(`ارتفاع الإرهاق (${player.fatigue}%)`);
  if (depletedStamina)
    causeParts.push(`انخفاض الطاقة (${player.stamina}/${mods.maxStamina})`);
  if (hasConsecutiveWork)
    causeParts.push(
      `جهد ${player.consecutiveFocusSessions} جلسة تركيز متتالية`
    );

  return {
    allowed: true,
    reason: 'استشفاء معتمد من النظام.',
    causeLabel: causeParts.join(' · '),
    remainingMs: 0,
  };
}

export const MIN_DUNGEON_SUMMON_STAMINA = 40;
export const DUNGEON_SUMMON_STAMINA_COST = 20;
export const MAX_ACTIVE_DUNGEONS = 2;

export function computeDungeonSummonCooldownMs(agi: number): number {
  const mins = Math.max(3, 8 - Math.floor(Math.max(0, agi - 10) / 4));
  return mins * 60 * 1000;
}

export interface DungeonSummonChecklistItem {
  id: string;
  label: string;
  met: boolean;
  detail: string;
}

export interface DungeonSummonEligibilityResult {
  allowed: boolean;
  blockCode?:
    | 'penalty_lock'
    | 'burnout_lock'
    | 'low_stamina'
    | 'capacity_full'
    | 'insufficient_readiness'
    | 'cooldown'
    | 'no_domains';
  reason: string;
  remainingMs: number;
  checklist: DungeonSummonChecklistItem[];
}

export function evaluateDungeonSummonEligibility(params: {
  player: PlayerProfile;
  domains: DomainItem[];
  dungeons: DungeonBoss[];
  penalties: PenaltyTask[];
  skills: SystemSkill[];
  nowMs?: number;
}): DungeonSummonEligibilityResult {
  const { player, domains, dungeons, penalties, skills, nowMs = Date.now() } =
    params;

  const mods = computePlayerStatModifiers(player, skills, nowMs);
  const activePenaltiesCount = penalties.filter(
    (p) => p.status !== 'resolved'
  ).length;
  const activeDungeonsCount = dungeons.filter(
    (d) => d.status !== 'cleared'
  ).length;
  const cooldownRemainingMs = player.dungeonCooldownUntil
    ? Math.max(0, new Date(player.dungeonCooldownUntil).getTime() - nowMs)
    : 0;

  const noPenalty = activePenaltiesCount === 0;
  const noBurnout = !mods.burnoutActive && player.fatigue < 85;
  const hasStamina = player.stamina >= MIN_DUNGEON_SUMMON_STAMINA;
  const hasReadiness = player.verifiedProofCount >= 1;
  const hasCapacity = activeDungeonsCount < MAX_ACTIVE_DUNGEONS;
  const cooldownReady = cooldownRemainingMs === 0;
  const hasDomains = domains.length > 0;

  const checklist: DungeonSummonChecklistItem[] = [
    {
      id: 'stamina',
      label: `طاقة كافية (≥ ${MIN_DUNGEON_SUMMON_STAMINA})`,
      met: hasStamina,
      detail: `${player.stamina} / ${mods.maxStamina}`,
    },
    {
      id: 'penalty',
      label: 'خلو السجل من منطقة العقاب',
      met: noPenalty,
      detail: noPenalty ? 'سجل نظيف' : `${activePenaltiesCount} عقوبة نشطة`,
    },
    {
      id: 'burnout',
      label: 'عدم وجود قفل راحة / احتراق',
      met: noBurnout,
      detail: mods.burnoutActive
        ? formatCountdownMs(mods.burnoutRemainingMs)
        : `إرهاق ${player.fatigue}%`,
    },
    {
      id: 'readiness',
      label: 'إثبات الجدارة (≥ 1 إثبات موثق)',
      met: hasReadiness,
      detail: `${player.verifiedProofCount} موثق`,
    },
    {
      id: 'capacity',
      label: `سعة البوابات (< ${MAX_ACTIVE_DUNGEONS} نشطة)`,
      met: hasCapacity,
      detail: `${activeDungeonsCount} / ${MAX_ACTIVE_DUNGEONS}`,
    },
    {
      id: 'cooldown',
      label: 'جاهزية تهدئة الاستدعاء',
      met: cooldownReady,
      detail: cooldownReady ? 'جاهز' : formatCountdownMs(cooldownRemainingMs),
    },
  ];

  if (!noPenalty) {
    return {
      allowed: false,
      blockCode: 'penalty_lock',
      reason: `مقفول بأمر النظام: لديك ${activePenaltiesCount} عقوبة نشطة في منطقة العقاب. أنهِ العقوبة بإثبات موثق أولاً.`,
      remainingMs: 0,
      checklist,
    };
  }

  if (mods.burnoutActive) {
    return {
      allowed: false,
      blockCode: 'burnout_lock',
      reason:
        'مقفول بدرع الحماية من الاحتراق: يجب إتمام مؤقت الراحة الإلزامية قبل استدعاء زنزانة.',
      remainingMs: mods.burnoutRemainingMs,
      checklist,
    };
  }

  if (player.fatigue >= 85) {
    return {
      allowed: false,
      blockCode: 'burnout_lock',
      reason: `مقفول بسبب الإرهاق الحرج (${player.fatigue}%): نفّذ الاستشفاء لخفض الإرهاق دون 85% أولاً.`,
      remainingMs: 0,
      checklist,
    };
  }

  if (!hasDomains) {
    return {
      allowed: false,
      blockCode: 'no_domains',
      reason: 'يتطلب الاستدعاء وجود مجال واحد على الأقل لربط البوابة به.',
      remainingMs: 0,
      checklist,
    };
  }

  if (!hasStamina) {
    return {
      allowed: false,
      blockCode: 'low_stamina',
      reason: `طاقتك غير كافية (${player.stamina}/${mods.maxStamina}): يتطلب استدعاء زنزانة ${MIN_DUNGEON_SUMMON_STAMINA} نقطة طاقة على الأقل.`,
      remainingMs: 0,
      checklist,
    };
  }

  if (!hasReadiness) {
    return {
      allowed: false,
      blockCode: 'insufficient_readiness',
      reason:
        'غير مؤهل بعد: يشترط النظام اعتماد إثبات مهمة واحد على الأقل لإثبات الجدارة قبل فتح بوابة جديدة.',
      remainingMs: 0,
      checklist,
    };
  }

  if (!hasCapacity) {
    return {
      allowed: false,
      blockCode: 'capacity_full',
      reason: `تم بلوغ الحد الأقصى للبوابات المفتوحة (${activeDungeonsCount}/${MAX_ACTIVE_DUNGEONS}). طهّر زنزانة قائمة أو استلم غنائمها أولاً.`,
      remainingMs: 0,
      checklist,
    };
  }

  if (!cooldownReady) {
    return {
      allowed: false,
      blockCode: 'cooldown',
      reason:
        'بوابة الاستدعاء في فترة تهدئة نظامية. انتظر انتهاء المؤقت لإعادة الفتح.',
      remainingMs: cooldownRemainingMs,
      checklist,
    };
  }

  return {
    allowed: true,
    reason: `جاهز للاستدعاء — سيستهلك ${DUNGEON_SUMMON_STAMINA_COST} طاقة ويفعّل تهدئة نظامية بعد الفتح.`,
    remainingMs: 0,
    checklist,
  };
}

export function computeQuestMinFocusMinutes(
  estimatedMinutes: number,
  agi: number
): number {
  const agiDiscount = Math.min(0.35, agi * 0.008);
  return Math.max(5, Math.floor(estimatedMinutes * 0.5 * (1 - agiDiscount)));
}

export function evaluateBurnoutTrigger(
  player: PlayerProfile,
  nowMs = Date.now()
): {
  updatedPlayer: PlayerProfile;
  triggered: boolean;
  burnoutLog: SystemLogEntry | null;
} {
  if (player.fatigue < 85 || isBurnoutShieldActive(player, nowMs)) {
    return { updatedPlayer: player, triggered: false, burnoutLog: null };
  }

  const restSecs = computeBurnoutShieldSeconds(player.stats.vit);
  const untilIso = new Date(nowMs + restSecs * 1000).toISOString();

  return {
    updatedPlayer: {
      ...player,
      burnoutShieldUntil: untilIso,
    },
    triggered: true,
    burnoutLog: createLog(
      'burnout',
      'تفعيل درع الحماية من الاحتراق (Burnout Shield)',
      `بلغ الإرهاق ${player.fatigue}% (منطقة الخطر الحرجة). فرض النظام راحة إلزامية لمدة ${restSecs} ثانية (تم تقليصها بفضل الحيوية VIT ${player.stats.vit}) مع تعليق الزنزانات والمهام الثقيلة.`
    ),
  };
}

export function activateOverdriveMode(
  player: PlayerProfile,
  reason: string,
  nowMs = Date.now()
): {
  updatedPlayer: PlayerProfile;
  activated: boolean;
  overdriveLog: SystemLogEntry | null;
} {
  if (isOverdriveActive(player, nowMs)) {
    return { updatedPlayer: player, activated: false, overdriveLog: null };
  }
  const nowIso = new Date(nowMs).toISOString();
  const untilIso = new Date(nowMs + OVERDRIVE_DURATION_MS).toISOString();

  return {
    updatedPlayer: {
      ...player,
      overdriveStartedAt: nowIso,
      overdriveUntil: untilIso,
      overdriveReason: reason,
    },
    activated: true,
    overdriveLog: createLog(
      'overdrive',
      'تفعيل حالة اليقظة القصوى (Overdrive Mode)',
      `${reason} — مكافأة فعالة لمدة 15 دقيقة: +35% EXP، +50% استشفاء الطاقة، و-25% إرهاق مكتسب.`,
      nowIso
    ),
  };
}

// ==========================================
// SYSTEM PROOF VERIFICATION ENGINE
// ==========================================

const BANNED_FILLER_TOKENS = new Set([
  'done',
  'test',
  'testing',
  'ok',
  'okay',
  'yes',
  'no',
  'asdf',
  'qwerty',
  'finish',
  'finished',
  'complete',
  'completed',
  'idk',
  'none',
  'nothing',
  'تم',
  'خلصت',
  'انتهيت',
  'انجزت',
  'نعم',
  'لا',
  'تجربة',
  'اختبار',
  'تمام',
  'حسنا',
  'ماشي',
  'هنا',
]);

export function analyzeWrittenProof(rawText: string): {
  valid: boolean;
  charCount: number;
  wordCount: number;
  uniqueWordCount: number;
  reason?: string;
} {
  const cleaned = rawText.trim().replace(/\s+/g, ' ');
  const charCount = cleaned.length;
  const words = cleaned
    .split(' ')
    .map((w) => w.replace(/[.,،؛:!?()[\]{}"'`~_\\/\-]/g, '').toLowerCase())
    .filter((w) => w.length >= 2);
  const wordCount = words.length;
  const uniqueWords = new Set(words);
  const uniqueWordCount = uniqueWords.size;

  if (charCount === 0) {
    return {
      valid: false,
      charCount,
      wordCount,
      uniqueWordCount,
      reason: 'لم يتم إدخال ملخص إثبات مكتوب.',
    };
  }

  if (charCount < 24 || wordCount < 5) {
    return {
      valid: false,
      charCount,
      wordCount,
      uniqueWordCount,
      reason: `الإثبات المكتوب قصير جداً (${wordCount} كلمات / ${charCount} حرف). يشترط النظام 5 كلمات و24 حرفاً على الأقل تصف ما أنجزته فعلياً.`,
    };
  }

  if (/(.)\1{4,}/.test(cleaned)) {
    return {
      valid: false,
      charCount,
      wordCount,
      uniqueWordCount,
      reason: 'تم رصد تكرار عشوائي للأحرف في نص الإثبات. اكتب وصفاً حقيقياً للمخرجات.',
    };
  }

  const nonBannedWords = words.filter((w) => !BANNED_FILLER_TOKENS.has(w));
  if (nonBannedWords.length < 4) {
    return {
      valid: false,
      charCount,
      wordCount,
      uniqueWordCount,
      reason: 'يحتوي الإثبات على عبارات عامة أو تجريبية غير مقبولة (مثل "تم" أو "test"). أضف تفاصيل حقيقية للعمل المنجز.',
    };
  }

  if (uniqueWordCount < 4) {
    return {
      valid: false,
      charCount,
      wordCount,
      uniqueWordCount,
      reason: 'تم رصد تكرار مفرط لنفس الكلمات دون محتوى فعلي.',
    };
  }

  return {
    valid: true,
    charCount,
    wordCount,
    uniqueWordCount,
  };
}

export function generateSealCode(verdict: 'verified' | 'rejected' | 'pending_review'): string {
  const prefix =
    verdict === 'verified' ? 'SEAL-V' : verdict === 'rejected' ? 'SEAL-R' : 'SEAL-P';
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${rand}`;
}

export function buildSystemProofSeal(params: {
  verdict: 'pending_review' | 'verified' | 'rejected';
  channelsUsed: string[];
  reason: string;
  decidedAt?: string;
  rewardBreakdown?: ProofRewardBreakdown;
}): SystemProofSeal {
  const decidedAt = params.decidedAt ?? new Date().toISOString();
  const sealTitle =
    params.verdict === 'verified'
      ? 'مختوم ومعتمد بواسطة النظام // SYSTEM VERIFIED'
      : params.verdict === 'rejected'
        ? 'مرفوض بواسطة النظام // SYSTEM REJECTED'
        : 'قيد الفحص // SYSTEM REVIEWING';

  return {
    verdict: params.verdict,
    sealTitle,
    sealCode: generateSealCode(params.verdict),
    decidedAt,
    channelsUsed: params.channelsUsed,
    reason: params.reason,
    rewardBreakdown: params.rewardBreakdown,
  };
}

export function verifyQuestProofSubmission(params: {
  summaryText: string;
  attachment?: ProofAttachment;
  focusMinutesLogged: number;
  requiredEstimatedMinutes: number;
}): {
  verified: boolean;
  proof: QuestProof;
  reason: string;
  channelsUsed: string[];
} {
  const nowIso = new Date().toISOString();
  const text = params.summaryText.trim();
  const hasAttachment = Boolean(
    params.attachment && params.attachment.name && params.attachment.sizeBytes > 0
  );
  const minFocusRequired = Math.max(
    5,
    Math.floor(params.requiredEstimatedMinutes * 0.5)
  );
  const hasVerifiedFocus = params.focusMinutesLogged >= minFocusRequired;

  const textAnalysis = analyzeWrittenProof(text);

  if (text.length > 0 && !textAnalysis.valid) {
    const reason = textAnalysis.reason ?? 'النص المرفق لا يفي بمعايير التحقق.';
    const attemptedChannels: string[] = [];
    if (hasAttachment) attemptedChannels.push(`ملف مرفق (${params.attachment?.name})`);
    if (hasVerifiedFocus)
      attemptedChannels.push(`جلسة تركيز (${params.focusMinutesLogged} د)`);
    attemptedChannels.push('ملخص مرفوض');

    return {
      verified: false,
      reason,
      channelsUsed: attemptedChannels,
      proof: {
        status: 'rejected',
        summaryText: text,
        attachment: params.attachment,
        focusSessionLog: hasVerifiedFocus
          ? {
              sessionId: uid('flog'),
              minutes: params.focusMinutesLogged,
              completedAt: nowIso,
            }
          : undefined,
        submittedAt: nowIso,
        rejectionReason: reason,
        seal: buildSystemProofSeal({
          verdict: 'rejected',
          channelsUsed: attemptedChannels,
          reason,
          decidedAt: nowIso,
          rewardBreakdown: {
            baseExp: 0,
            finalExp: 0,
            notes: ['لم تُمنح أي مكافأة لهذه المحاولة المرفوضة — يمكنك تصحيح الإثبات وإعادة الإرسال.'],
          },
        }),
      },
    };
  }

  if (!textAnalysis.valid && !hasAttachment && !hasVerifiedFocus) {
    const reason =
      text.length === 0
        ? `مرفوض: لم تقدّم أي إثبات صالح. أرفق ملفاً/صورة، أو اكتب ملخصاً من 5 كلمات على الأقل، أو أكمل جلسة تركيز (${minFocusRequired} دقيقة كحد أدنى).`
        : (textAnalysis.reason ?? 'الإثبات غير كافٍ.');

    return {
      verified: false,
      reason,
      channelsUsed: ['محاولة فارغة / غير مكتملة'],
      proof: {
        status: 'rejected',
        summaryText: text || undefined,
        submittedAt: nowIso,
        rejectionReason: reason,
        seal: buildSystemProofSeal({
          verdict: 'rejected',
          channelsUsed: ['محاولة فارغة / غير مكتملة'],
          reason,
          decidedAt: nowIso,
          rewardBreakdown: {
            baseExp: 0,
            finalExp: 0,
            notes: ['يتطلب النظام دليلاً حقيقياً لفتح الختم واستلام المكافأة.'],
          },
        }),
      },
    };
  }

  const channels: string[] = [];
  if (textAnalysis.valid) channels.push('ملخص مخرجات موثق');
  if (hasAttachment) channels.push(`ملف مرفق (${params.attachment?.name})`);
  if (hasVerifiedFocus)
    channels.push(`جلسة تركيز مسجلة (${params.focusMinutesLogged} د)`);

  const reason = `تم اعتماد الإثبات عبر: ${channels.join(' + ')}.`;

  return {
    verified: true,
    reason,
    channelsUsed: channels,
    proof: {
      status: 'verified',
      summaryText: text || undefined,
      attachment: params.attachment,
      focusSessionLog: hasVerifiedFocus
        ? {
            sessionId: uid('flog'),
            minutes: params.focusMinutesLogged,
            completedAt: nowIso,
          }
        : undefined,
      submittedAt: nowIso,
      verifiedAt: nowIso,
      seal: buildSystemProofSeal({
        verdict: 'verified',
        channelsUsed: channels,
        reason,
        decidedAt: nowIso,
      }),
    },
  };
}

// ==========================================
// SYSTEM-ASSIGNED TITLE GOVERNANCE ENGINE
// ==========================================

export function evaluateSystemTitle(
  player: PlayerProfile,
  activePenaltiesCount: number
): {
  changed: boolean;
  title: string;
  reason: string;
  action: 'awarded' | 'upgraded' | 'revoked';
} {
  let targetTitle = 'المستيقظ الجديد';
  let targetReason = 'لقب التأسيس الممنوح تلقائياً عند تفعيل نافذة الحالة.';
  let tierScore = 1;

  if (
    activePenaltiesCount >= 2 ||
    (activePenaltiesCount >= 1 && player.fatigue >= 85) ||
    (player.rejectedProofCount >= 3 &&
      player.verifiedProofCount < player.rejectedProofCount)
  ) {
    targetTitle = 'تحت المراقبة العقابية';
    targetReason =
      activePenaltiesCount >= 2
        ? `تم سحب اللقب السابق لوجود ${activePenaltiesCount} عقوبات نشطة غير منفذة.`
        : 'تم تعليق اللقب مؤقتاً بسبب تكرار الإثباتات المرفوضة أو الإجهاد الحرج.';
    return {
      changed: player.title !== targetTitle,
      title: targetTitle,
      reason: targetReason,
      action: 'revoked',
    };
  }

  if (
    player.level >= 30 ||
    player.rank === 'S-Rank' ||
    player.rank === 'S-Rank+'
  ) {
    targetTitle = 'سيد الظلال والنظام';
    targetReason = 'تجاوز المستوى 30 والارتقاء إلى رتبة S-Rank بإثباتات موثقة.';
    tierScore = 9;
  } else if (player.bossesClearedCount >= 3) {
    targetTitle = 'مدمّر الزنزانات';
    targetReason = 'القضاء على 3 زعماء زنزانات وتطهير بواباتهم بالكامل.';
    tierScore = 8;
  } else if (player.level >= 22 || player.rank === 'A-Rank') {
    targetTitle = 'نخبة الصيادين';
    targetReason = 'بلوغ الرتبة A-Rank والمستوى 22 بانضباط مستمر.';
    tierScore = 7;
  } else if (player.verifiedProofCount >= 12) {
    targetTitle = 'حارس البرهان';
    targetReason = 'تقديم 12 إثبات إنجاز موثقاً ومعتمداً من النظام.';
    tierScore = 6;
  } else if (player.bossesClearedCount >= 1 && player.level >= 10) {
    targetTitle = 'قاهر الزعماء الصاعد';
    targetReason = 'هزيمة زعيم زنزانة رسمي وتجاوز المستوى 10.';
    tierScore = 5;
  } else if (player.level >= 9 || player.rank === 'C-Rank') {
    targetTitle = 'كاسر البوابات';
    targetReason = 'اجتياز المستوى 9 والترقية إلى الرتبة C-Rank.';
    tierScore = 4;
  } else if (player.verifiedProofCount >= 5) {
    targetTitle = 'المُثبت المنضبط';
    targetReason = 'إتمام 5 مهام متتابعة بإثباتات حقيقية وموثقة.';
    tierScore = 3;
  } else if (player.penaltiesSurvivedCount >= 1 && player.level >= 3) {
    targetTitle = 'الناجي من العقاب';
    targetReason = 'تجاوز منطقة العقاب بإثبات موثق واستعادة الاستقرار.';
    tierScore = 2;
  } else if (player.level >= 4 || player.rank === 'D-Rank') {
    targetTitle = 'صائد المبتدئين';
    targetReason = 'بلوغ الرتبة D-Rank واجتياز مرحلة التأسيس بنجاح.';
    tierScore = 2;
  }

  const changed = player.title !== targetTitle;
  const action: 'awarded' | 'upgraded' | 'revoked' =
    player.title === 'تحت المراقبة العقابية'
      ? 'awarded'
      : tierScore > 1
        ? 'upgraded'
        : 'awarded';

  return {
    changed,
    title: targetTitle,
    reason: targetReason,
    action,
  };
}

export function applyTitleGovernance(
  player: PlayerProfile,
  activePenaltiesCount: number
): {
  updatedPlayer: PlayerProfile;
  titleLog: SystemLogEntry | null;
} {
  const evalResult = evaluateSystemTitle(player, activePenaltiesCount);
  if (!evalResult.changed) {
    return { updatedPlayer: player, titleLog: null };
  }

  const nowIso = new Date().toISOString();
  const historyEntry: TitleHistoryEntry = {
    title: evalResult.title,
    reason: evalResult.reason,
    changedAt: nowIso,
    action: evalResult.action,
  };

  const logTitle =
    evalResult.action === 'revoked'
      ? `سحب اللقب وتعيين: ${evalResult.title}`
      : `منح لقب النظام: ${evalResult.title}`;

  return {
    updatedPlayer: {
      ...player,
      title: evalResult.title,
      titleReason: evalResult.reason,
      titleHistory: [historyEntry, ...player.titleHistory].slice(0, 12),
    },
    titleLog: createLog('title', logTitle, evalResult.reason, nowIso),
  };
}

// ==========================================
// ACHIEVEMENTS (VISIBLE + HIDDEN) & STREAK ENGINE
// ==========================================

export function createDefaultAchievements(): SystemAchievement[] {
  return [
    {
      id: 'ach_first_proof',
      title: 'شرارة الاستيقاظ',
      description: 'قدّم واعتمد أول إثبات إنجاز حقيقي داخل النظام.',
      hidden: false,
      unlocked: false,
      rewardLabel: '+2 نقاط تطوير',
      bonusStatPoints: 2,
      bonusSkillPoints: 0,
    },
    {
      id: 'ach_streak_3',
      title: 'حافظ الإيقاع',
      description: 'حافظ على سلسلة التزام موثقة لمدة 3 أيام متتالية.',
      hidden: false,
      unlocked: false,
      rewardLabel: '+3 نقاط تطوير',
      bonusStatPoints: 3,
      bonusSkillPoints: 0,
    },
    {
      id: 'ach_boss_slayer',
      title: 'كاسر البوابة الأولى',
      description: 'اهزم أول زعيم زنزانة واستلم غنائمه.',
      hidden: false,
      unlocked: false,
      rewardLabel: '+3 نقاط تطوير · +1 مهارة',
      bonusStatPoints: 3,
      bonusSkillPoints: 1,
    },
    {
      id: 'ach_exam_ace',
      title: 'تفوق الرادار',
      description: 'اجتز اختباراً قصيراً في الاختبارات والمراجعة بنسبة 80% فأعلى.',
      hidden: false,
      unlocked: false,
      rewardLabel: '+2 نقاط تطوير',
      bonusStatPoints: 2,
      bonusSkillPoints: 0,
    },
    {
      id: 'ach_hidden_penalty_survivor',
      title: 'الناجي من منطقة الجحيم',
      description: 'أكمل عقوبة مفروضة من منطقة العقاب بإثبات موثق دون استسلام.',
      hidden: true,
      unlocked: false,
      rewardLabel: '+2 نقاط تطوير · لقب محتمل',
      bonusStatPoints: 2,
      bonusSkillPoints: 0,
      grantedTitle: 'الناجي من العقاب',
    },
    {
      id: 'ach_hidden_pure_proof',
      title: 'برهان بلا شوائب',
      description: 'حقق 8 إثباتات موثقة متتالية دون أي رفض من النظام.',
      hidden: true,
      unlocked: false,
      rewardLabel: '+4 نقاط تطوير',
      bonusStatPoints: 4,
      bonusSkillPoints: 0,
    },
    {
      id: 'ach_hidden_weakness_crusher',
      title: 'معالج الثغرات',
      description: 'أتمّ مهمة علاجية صادرة عن رادار نقاط الضعف بإثبات موثق.',
      hidden: true,
      unlocked: false,
      rewardLabel: '+3 نقاط تطوير',
      bonusStatPoints: 3,
      bonusSkillPoints: 0,
    },
    {
      id: 'ach_hidden_focus_master',
      title: 'سيد الساعات العميقة',
      description: 'اجمع 180 دقيقة تركيز موثقة في سجل النظام.',
      hidden: true,
      unlocked: false,
      rewardLabel: '+3 نقاط تطوير · +1 مهارة',
      bonusStatPoints: 3,
      bonusSkillPoints: 1,
    },
  ];
}

export function evaluateAchievements(state: AppState): {
  updatedPlayer: PlayerProfile;
  updatedAchievements: SystemAchievement[];
  newlyUnlocked: SystemAchievement[];
  achievementLogs: SystemLogEntry[];
} {
  const player = state.player!;
  const nowIso = new Date().toISOString();
  const hasExamAce = state.examHistory.some((e) => e.scorePct >= 80);

  const conditions: Record<string, boolean> = {
    ach_first_proof: player.verifiedProofCount >= 1,
    ach_streak_3: player.streakDays >= 3,
    ach_boss_slayer: player.bossesClearedCount >= 1,
    ach_exam_ace: hasExamAce,
    ach_hidden_penalty_survivor: player.penaltiesSurvivedCount >= 1,
    ach_hidden_pure_proof: player.cleanProofStreak >= 8,
    ach_hidden_weakness_crusher: player.recoveryQuestsCompleted >= 1,
    ach_hidden_focus_master: player.totalFocusMinutes >= 180,
  };

  let bonusStats = 0;
  let bonusSkills = 0;
  const newlyUnlocked: SystemAchievement[] = [];
  const achievementLogs: SystemLogEntry[] = [];

  const updatedAchievements = state.achievements.map((ach) => {
    if (ach.unlocked) return ach;
    if (conditions[ach.id]) {
      const unlockedAch: SystemAchievement = {
        ...ach,
        unlocked: true,
        unlockedAt: nowIso,
      };
      bonusStats += ach.bonusStatPoints;
      bonusSkills += ach.bonusSkillPoints;
      newlyUnlocked.push(unlockedAch);
      achievementLogs.push(
        createLog(
          'achievement',
          `${ach.hidden ? 'اكتشاف إنجاز سري: ' : 'فتح إنجاز: '}${ach.title}`,
          `${ach.description} المكافأة: ${ach.rewardLabel}.`,
          nowIso
        )
      );
      return unlockedAch;
    }
    return ach;
  });

  return {
    updatedPlayer: {
      ...player,
      statPoints: player.statPoints + bonusStats,
      skillPoints: player.skillPoints + bonusSkills,
    },
    updatedAchievements,
    newlyUnlocked,
    achievementLogs,
  };
}

export function updateDailyStreak(player: PlayerProfile): PlayerProfile {
  const today = getTodayDateKey();
  if (player.lastVerifiedDate === today) {
    return player;
  }

  if (!player.lastVerifiedDate) {
    return {
      ...player,
      streakDays: Math.max(1, player.streakDays),
      lastVerifiedDate: today,
    };
  }

  const prevDate = new Date(`${player.lastVerifiedDate}T00:00:00`);
  const currDate = new Date(`${today}T00:00:00`);
  const diffDays = Math.round(
    (currDate.getTime() - prevDate.getTime()) / (24 * 60 * 60 * 1000)
  );

  const nextStreak = diffDays === 1 ? player.streakDays + 1 : 1;
  return {
    ...player,
    streakDays: nextStreak,
    lastVerifiedDate: today,
  };
}

// ==========================================
// SKILLS & MODIFIERS
// ==========================================

export function createDefaultSkills(): SystemSkill[] {
  return [
    {
      id: 'sk_focus_aura',
      name: 'هالة التركيز العميق',
      description: 'تعزز الاستيعاب خلال جلسات التركيز والمهام اليومية.',
      effectLabel: '+12% EXP لكل مستوى',
      tier: 1,
      level: 0,
      maxLevel: 3,
      costPerLevel: 1,
      category: 'focus',
    },
    {
      id: 'sk_iron_stamina',
      name: 'تدرع التحمل',
      description: 'تقلل استهلاك الطاقة وارتفاع الإجهاد عند تنفيذ المهام الصعبة.',
      effectLabel: '-15% إجهاد مكتسب لكل مستوى',
      tier: 1,
      level: 0,
      maxLevel: 3,
      costPerLevel: 1,
      category: 'endurance',
    },
    {
      id: 'sk_boss_breaker',
      name: 'كاسر الزعماء',
      description: 'تزيد الضرر الموجه لزعماء الزنزانات عند إنهاء المراحل وجلسات التركيز.',
      effectLabel: '+20% ضرر للزعيم لكل مستوى',
      tier: 2,
      level: 0,
      maxLevel: 3,
      costPerLevel: 2,
      prerequisiteId: 'sk_focus_aura',
      category: 'combat',
    },
    {
      id: 'sk_shadow_recovery',
      name: 'استشفاء الظل',
      description: 'ترفع كفاءة الاستراحة اليومية وتزيد الطاقة المستعادة.',
      effectLabel: '+15 طاقة إضافية عند الاستشفاء',
      tier: 2,
      level: 0,
      maxLevel: 2,
      costPerLevel: 2,
      prerequisiteId: 'sk_iron_stamina',
      category: 'endurance',
    },
    {
      id: 'sk_insight_eye',
      name: 'عين البصيرة',
      description: 'ترفع نقاط الخبرة المكتسبة في المجالات والقدرة على حسم المهام فئة B فأعلى.',
      effectLabel: '+18% EXP لمهام B/A/S لكل مستوى',
      tier: 3,
      level: 0,
      maxLevel: 2,
      costPerLevel: 2,
      prerequisiteId: 'sk_boss_breaker',
      category: 'intellect',
    },
    {
      id: 'sk_monarch_will',
      name: 'إرادة الحاكم',
      description: 'تقلل أثر الإجهاد المصاحب للعقوبات وتمنح مقاومة إضافية.',
      effectLabel: '-35% إجهاد العقوبات لكل مستوى',
      tier: 3,
      level: 0,
      maxLevel: 2,
      costPerLevel: 3,
      prerequisiteId: 'sk_shadow_recovery',
      category: 'combat',
    },
  ];
}

export function getSkillModifiers(skills: SystemSkill[]) {
  const findLvl = (id: string) => skills.find((s) => s.id === id)?.level ?? 0;
  const focusLvl = findLvl('sk_focus_aura');
  const ironLvl = findLvl('sk_iron_stamina');
  const bossLvl = findLvl('sk_boss_breaker');
  const recoveryLvl = findLvl('sk_shadow_recovery');
  const insightLvl = findLvl('sk_insight_eye');
  const monarchLvl = findLvl('sk_monarch_will');

  return {
    expMultiplier: 1 + focusLvl * 0.12,
    highRankExpBonus: insightLvl * 0.18,
    fatigueMultiplier: Math.max(0.45, 1 - ironLvl * 0.15),
    bossDamageMultiplier: 1 + bossLvl * 0.2,
    recoveryBonus: recoveryLvl * 15,
    penaltyReduction: Math.min(0.7, monarchLvl * 0.35),
  };
}

export function createLog(
  type: SystemLogType,
  title: string,
  details: string,
  timestamp?: string
): SystemLogEntry {
  return {
    id: uid('log'),
    timestamp: timestamp ?? new Date().toISOString(),
    type,
    title,
    details,
  };
}

export function applyExpAndLevels(
  player: PlayerProfile,
  gainedExp: number
): {
  updatedPlayer: PlayerProfile;
  leveledUp: boolean;
  fromLevel: number;
  toLevel: number;
  rankedUp: boolean;
  fromRank: HunterRank;
  toRank: HunterRank;
  statPointsGained: number;
  skillPointsGained: number;
} {
  const fromLevel = player.level;
  const fromRank = player.rank;
  let level = player.level;
  let exp = Math.max(0, player.exp + gainedExp);
  let expToNext = player.expToNext;
  let statPointsGained = 0;
  let skillPointsGained = 0;

  while (exp >= expToNext) {
    exp -= expToNext;
    level += 1;
    expToNext = expForLevel(level);
    statPointsGained += 3;
    skillPointsGained += level % 2 === 0 ? 1 : 0;
  }

  const toRank = calculateRankForLevel(level);
  const rankedUp = toRank !== fromRank;
  const leveledUp = level > fromLevel;

  const maxStamina = Math.min(160, 100 + Math.max(0, player.stats.vit - 10) * 2);
  const refreshedStamina = leveledUp
    ? Math.min(maxStamina, player.stamina + 30)
    : player.stamina;
  const refreshedFatigue = leveledUp
    ? Math.max(0, player.fatigue - 25)
    : player.fatigue;

  return {
    updatedPlayer: {
      ...player,
      level,
      exp,
      expToNext,
      rank: toRank,
      stamina: refreshedStamina,
      fatigue: refreshedFatigue,
      statPoints: player.statPoints + statPointsGained,
      skillPoints: player.skillPoints + skillPointsGained,
    },
    leveledUp,
    fromLevel,
    toLevel: level,
    rankedUp,
    fromRank,
    toRank,
    statPointsGained,
    skillPointsGained,
  };
}

export function applyDomainExp(
  domain: DomainItem,
  gainedExp: number,
  minutesWorked = 0
): DomainItem {
  let level = domain.level;
  let exp = domain.exp + gainedExp;
  let expToNext = domain.expToNext;

  while (exp >= expToNext) {
    exp -= expToNext;
    level += 1;
    expToNext = domainExpForLevel(level);
  }

  return {
    ...domain,
    level,
    exp,
    expToNext,
    completedMinutes: domain.completedMinutes + minutesWorked,
  };
}

export function computeQuestExpBreakdown(
  quest: QuestItem,
  player: PlayerProfile,
  skills: SystemSkill[],
  nowMs = Date.now()
): {
  finalExp: number;
  intBonusPct: number;
  strBonusPct: number;
  agiSpeedBonusPct: number;
  perSecretBonusPct: number;
  overdriveBonusPct: number;
  fatiguePenaltyPct: number;
  isSpeedrun: boolean;
} {
  const mods = computePlayerStatModifiers(player, skills, nowMs);
  const isHighRank =
    quest.difficulty === 'B' || quest.difficulty === 'A' || quest.difficulty === 'S';
  const speedDeadlineMs = quest.speedrunWindowUntil
    ? new Date(quest.speedrunWindowUntil).getTime()
    : new Date(quest.createdAt).getTime() + 6 * 60 * 60 * 1000;
  const isSpeedrun = nowMs <= speedDeadlineMs;

  const intFactor = 1 + mods.intStudyExpBonus;
  const highRankSkillFactor = isHighRank ? 1 + mods.highRankExpBonus : 1;
  const strHeavyFactor = isHighRank ? 1 + mods.strHeavyQuestBonus : 1;
  const agiSpeedFactor = isSpeedrun ? 1 + mods.agiSpeedrunBonus : 1;
  const perSecretFactor = quest.isSecretQuest ? 1 + mods.perSecretBonusPct : 1;
  const fatigueFactor = 1 - mods.fatigueZone.expPenaltyRate;

  const raw =
    quest.expReward *
    mods.expMultiplier *
    intFactor *
    highRankSkillFactor *
    strHeavyFactor *
    agiSpeedFactor *
    perSecretFactor *
    mods.overdriveExpMultiplier *
    fatigueFactor;

  return {
    finalExp: Math.max(10, Math.round(raw)),
    intBonusPct: Math.round(mods.intStudyExpBonus * 100),
    strBonusPct: isHighRank ? Math.round(mods.strHeavyQuestBonus * 100) : 0,
    agiSpeedBonusPct: isSpeedrun ? Math.round(mods.agiSpeedrunBonus * 100) : 0,
    perSecretBonusPct: quest.isSecretQuest
      ? Math.round(mods.perSecretBonusPct * 100)
      : 0,
    overdriveBonusPct: mods.overdriveActive ? 35 : 0,
    fatiguePenaltyPct: Math.round(mods.fatigueZone.expPenaltyRate * 100),
    isSpeedrun,
  };
}

export function computeQuestExpReward(
  quest: QuestItem,
  player: PlayerProfile,
  skills: SystemSkill[],
  nowMs = Date.now()
): number {
  return computeQuestExpBreakdown(quest, player, skills, nowMs).finalExp;
}

// ==========================================
// SYSTEM-GENERATED QUESTS, RECOVERY QUESTS & DUNGEONS
// ==========================================

const QUEST_TEMPLATES: Array<{
  titleFn: (domainName: string, mins: number) => string;
  descFn: (domainName: string, mins: number, peakLabel: string) => string;
  statTarget: StatKey;
  diffOffset: number;
}> = [
  {
    titleFn: (d, m) => `تدريب عملي مكثف في ${d} (${m} دقيقة)`,
    descFn: (d, m, p) =>
      `نفّذ ${m} دقيقة من التطبيق الفعلي وحل المسائل في ${d} خلال ذروة ${p}، ثم وثّق المخرجات.`,
    statTarget: 'int',
    diffOffset: 1,
  },
  {
    titleFn: (d) => `تلخيص واختبار ذاتي: ${d}`,
    descFn: (d) =>
      `استخرج أهم المفاهيم أو القواعد في ${d} واختبر استيعابك دون الرجوع للمصدر، مع إرفاق إثبات الملخص.`,
    statTarget: 'per',
    diffOffset: 0,
  },
  {
    titleFn: (d) => `بناء مخرجات تطبيقية في ${d}`,
    descFn: (d) =>
      `أنجز تمريناً أو وحدة مكتملة في ${d} وقدم ملف الإثبات أو وصف المخرجات بدقة للنظام.`,
    statTarget: 'str',
    diffOffset: 1,
  },
  {
    titleFn: (d) => `معالجة نقاط الضعف والمراجعة السريعة: ${d}`,
    descFn: (d) =>
      `راجع الأخطاء السابقة أو الأجزاء الأصعب في ${d} وأثبت التحسن عبر ملخص واضح أو جلسة تركيز.`,
    statTarget: 'agi',
    diffOffset: 0,
  },
];

function pickDifficultyForPlayer(
  level: number,
  motivation: MotivationStyle,
  offset: number
): DifficultyRank {
  const ladder: DifficultyRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];
  let baseIdx = 0;
  if (level >= 25) baseIdx = 3;
  else if (level >= 15) baseIdx = 2;
  else if (level >= 6) baseIdx = 1;

  if (motivation === 'competitive') baseIdx = Math.min(4, baseIdx + 1);
  const finalIdx = Math.min(ladder.length - 1, Math.max(0, baseIdx + offset));
  return ladder[finalIdx];
}

export function generateSystemDailyQuests(
  player: PlayerProfile,
  domains: DomainItem[],
  existingQuests: QuestItem[],
  countLimit = 4
): QuestItem[] {
  if (domains.length === 0) return [];

  const sortedDomains = [...domains].sort((a, b) => {
    const ratioA = a.completedMinutes / Math.max(60, a.weeklyTargetHours * 60);
    const ratioB = b.completedMinutes / Math.max(60, b.weeklyTargetHours * 60);
    return ratioA - ratioB;
  });

  const activeTitles = new Set(
    existingQuests
      .filter((q) => q.status !== 'claimed')
      .map((q) => q.title.trim())
  );

  const baseMinutes =
    player.dailyHours >= 6 ? 50 : player.dailyHours >= 3 ? 35 : 25;
  const peakLabel = PEAK_WINDOW_LABELS[player.peakWindow];
  const generated: QuestItem[] = [];

  for (let i = 0; i < sortedDomains.length && generated.length < countLimit; i++) {
    const domain = sortedDomains[i];
    const tpl = QUEST_TEMPLATES[(i + player.level) % QUEST_TEMPLATES.length];
    const mins = baseMinutes + (i === 0 ? 10 : 0);
    const title = tpl.titleFn(domain.name, mins);

    if (activeTitles.has(title)) continue;

    const diff = pickDifficultyForPlayer(
      player.level,
      player.motivationStyle,
      tpl.diffOffset
    );

    const ratioPct = Math.round(
      (domain.completedMinutes / Math.max(60, domain.weeklyTargetHours * 60)) * 100
    );

    const nowIso = new Date().toISOString();
    const speedrunUntil = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

    generated.push({
      id: uid('q'),
      title,
      description: tpl.descFn(domain.name, mins, peakLabel),
      domainId: domain.id,
      difficulty: diff,
      status: 'pending',
      expReward: DIFFICULTY_EXP_BASE[diff],
      statTarget: tpl.statTarget,
      estimatedMinutes: mins,
      systemGeneratedReason: `مُولدة تلقائياً: تغطية مجال "${domain.name}" (${ratioPct}% من الهدف الأسبوعي) بما يلائم ${player.dailyHours} ساعات يومياً.`,
      speedrunWindowUntil: speedrunUntil,
      focusMinutesLogged: 0,
      proof: createEmptyProof(),
      createdAt: nowIso,
    });
    activeTitles.add(title);
  }

  return generated;
}

export function generateSecretQuestForPlayer(
  player: PlayerProfile,
  domains: DomainItem[],
  existingQuests: QuestItem[]
): QuestItem | null {
  if (player.stats.per < PER_SECRET_QUEST_THRESHOLD || domains.length === 0) {
    return null;
  }
  const hasActiveSecret = existingQuests.some(
    (q) => q.isSecretQuest && q.status !== 'claimed'
  );
  if (hasActiveSecret) return null;

  const targetDom = domains[player.verifiedProofCount % domains.length];
  const diff: DifficultyRank = player.stats.per >= 20 ? 'A' : 'B';
  const nowIso = new Date().toISOString();

  return {
    id: uid('sec'),
    title: `مهمة سرية: كسر الحاجز المخفي في ${targetDom.name}`,
    description: `بفضل حدة الإدراك (PER ${player.stats.per}) كشف النظام مساراً متقدماً في ${targetDom.name}. أنجز تطبيقاً عميقاً خلال المهلة السريعة وقدّم إثباتاً موثقاً.`,
    domainId: targetDom.id,
    difficulty: diff,
    status: 'pending',
    expReward: Math.round(DIFFICULTY_EXP_BASE[diff] * 1.4),
    statTarget: 'per',
    estimatedMinutes: 35,
    systemGeneratedReason: `مكشوفة عبر الإدراك العالي (PER ${player.stats.per} ≥ ${PER_SECRET_QUEST_THRESHOLD}) — مكافأة خبرة مضاعفة +1 نقطة تطوير.`,
    isSecretQuest: true,
    bonusStatPoints: 1,
    speedrunWindowUntil: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    focusMinutesLogged: 0,
    proof: createEmptyProof(),
    createdAt: nowIso,
  };
}

export function generateRecoveryQuestsForWeakTopics(
  domain: DomainItem,
  weakTopics: string[],
  existingQuests: QuestItem[],
  curseWeightsByTopic: Record<string, { count: number; totalMistakes: number }> = {}
): QuestItem[] {
  const activeTitles = new Set(
    existingQuests.filter((q) => q.status !== 'claimed').map((q) => q.title.trim())
  );
  const generated: QuestItem[] = [];

  const prioritizedTopics = [...weakTopics].sort((a, b) => {
    const weightA = curseWeightsByTopic[a]?.totalMistakes ?? 0;
    const weightB = curseWeightsByTopic[b]?.totalMistakes ?? 0;
    return weightB - weightA;
  });

  for (const topic of prioritizedTopics.slice(0, 2)) {
    const title = `مهمة علاجية: إتقان "${topic}" في ${domain.name}`;
    if (activeTitles.has(title)) continue;
    const curseInfo = curseWeightsByTopic[topic];
    const hasHeavyCurse = Boolean(curseInfo && curseInfo.totalMistakes >= 2);

    generated.push({
      id: uid('rec'),
      title,
      description: hasHeavyCurse
        ? `أولوية قصوى: تكررت الأخطاء الملعونة (${curseInfo.totalMistakes} مرات) في محور "${topic}". راجع مفكرة الأخطاء وأجب عن تطبيقات مشابهة ثم قدّم الإثبات.`
        : `رصد رادار الضعف تراجعاً في محور "${topic}". راجع القواعد وحل 3 أمثلة تطبيقية ثم قدّم الإثبات.`,
      domainId: domain.id,
      difficulty: hasHeavyCurse ? 'B' : 'C',
      status: 'pending',
      expReward: hasHeavyCurse ? 125 : 95,
      statTarget: 'int',
      estimatedMinutes: hasHeavyCurse ? 35 : 30,
      systemGeneratedReason: hasHeavyCurse
        ? `مهمة علاجية عاجلة: تصعيد أولوية بسبب ${curseInfo.totalMistakes} أخطاء ملعونة متكررة في "${topic}".`
        : `مهمة علاجية تلقائية من رادار نقاط الضعف (${domain.name}).`,
      isRecoveryQuest: true,
      weakTopic: topic,
      focusMinutesLogged: 0,
      proof: createEmptyProof(),
      createdAt: new Date().toISOString(),
    });
    activeTitles.add(title);
  }

  return generated;
}

export function generateSystemDungeonBoss(
  player: PlayerProfile,
  domains: DomainItem[],
  existingDungeons: DungeonBoss[]
): DungeonBoss | null {
  if (domains.length === 0) return null;

  const activeDomainIds = new Set(
    existingDungeons.filter((d) => d.status !== 'cleared').map((d) => d.domainId)
  );
  const candidateDomain =
    domains.find((d) => !activeDomainIds.has(d.id)) ?? domains[0];

  const rank = pickDifficultyForPlayer(player.level, player.motivationStyle, 1);
  const milestoneDmg = 120 + player.level * 10;
  const maxHp = milestoneDmg * 3;
  const expReward = Math.round(DIFFICULTY_EXP_BASE[rank] * 3.1);

  return {
    id: uid('boss'),
    name: `بوابة الاختراق: ${candidateDomain.name} (المستوى ${candidateDomain.level + 1})`,
    subtitle: `تحدٍ مركّز مُسند من النظام لرفع الجدارة في ${candidateDomain.name}`,
    rank,
    domainId: candidateDomain.id,
    maxHp,
    currentHp: maxHp,
    expReward,
    statPointsReward: rank === 'S' || rank === 'A' ? 5 : 3,
    skillPointsReward: rank === 'S' || rank === 'A' || rank === 'B' ? 2 : 1,
    deadlineLabel: 'خلال 5 أيام',
    startedAt: new Date().toISOString(),
    status: 'active',
    milestones: [
      {
        id: uid('ms'),
        title: `تثبيت المفاهيم الأساسية في ${candidateDomain.name}`,
        completed: false,
        damage: milestoneDmg,
      },
      {
        id: uid('ms'),
        title: `تطبيق عملي وحل تحديات متقدمة في ${candidateDomain.name}`,
        completed: false,
        damage: milestoneDmg,
      },
      {
        id: uid('ms'),
        title: `اختبار شامل ومراجعة نهائية موثقة`,
        completed: false,
        damage: milestoneDmg,
      },
    ],
  };
}

export function createSystemPenaltyTask(params: {
  title: string;
  reason: string;
  severity: 'warning' | 'critical';
}): PenaltyTask {
  const now = Date.now();
  return {
    id: uid('pen'),
    title: params.title,
    reason: params.reason,
    severity: params.severity,
    expReward: 70,
    fatigueReduction: 20,
    estimatedMinutes: 25,
    focusMinutesLogged: 0,
    deadlineAt: new Date(now + PENALTY_DEADLINE_HOURS * 60 * 60 * 1000).toISOString(),
    proof: createEmptyProof(),
    status: 'active',
    createdAt: new Date(now).toISOString(),
  };
}

// ==========================================
// INITIALIZATION FROM ONBOARDING & DEMO
// ==========================================

export function buildInitialStateFromOnboarding(
  input: OnboardingInput,
  currentTheme: AppState['theme']
): AppState {
  const nowIso = new Date().toISOString();
  const baseStats: CoreStats =
    input.motivationStyle === 'competitive'
      ? { str: 12, agi: 11, vit: 10, int: 10, per: 10 }
      : input.motivationStyle === 'tactical'
        ? { str: 10, agi: 10, vit: 10, int: 13, per: 12 }
        : { str: 10, agi: 11, vit: 12, int: 11, per: 10 };

  const domains: DomainItem[] = input.domains.map((d) => ({
    id: uid('dom'),
    name: d.name.trim(),
    color: d.color,
    icon: d.icon,
    level: 1,
    exp: 0,
    expToNext: domainExpForLevel(1),
    weeklyTargetHours: Math.max(1, d.weeklyTargetHours),
    completedMinutes: 0,
  }));

  const initialTitle = 'المستيقظ الجديد';
  const initialReason = 'لقب التأسيس الممنوح تلقائياً عند تفعيل نافذة الحالة.';

  const player: PlayerProfile = {
    name: input.name.trim(),
    title: initialTitle,
    titleReason: initialReason,
    titleHistory: [
      {
        title: initialTitle,
        reason: initialReason,
        changedAt: nowIso,
        action: 'awarded',
      },
    ],
    track: input.track.trim(),
    dailyHours: input.dailyHours,
    peakWindow: input.peakWindow,
    motivationStyle: input.motivationStyle,
    rank: 'E-Rank',
    level: 1,
    exp: 0,
    expToNext: expForLevel(1),
    stamina: 100 + Math.max(0, baseStats.vit - 10) * 2,
    fatigue: 8,
    consecutiveFocusSessions: 0,
    statPoints: 5,
    skillPoints: 2,
    stats: baseStats,
    streakDays: 0,
    cleanProofStreak: 0,
    totalQuestsCompleted: 0,
    verifiedProofCount: 0,
    rejectedProofCount: 0,
    bossesClearedCount: 0,
    penaltiesSurvivedCount: 0,
    recoveryQuestsCompleted: 0,
    totalFocusMinutes: 0,
    rareDungeonsClearedCount: 0,
    lastQuestSyncAt: nowIso,
    createdAt: nowIso,
  };

  const baseQuests = generateSystemDailyQuests(player, domains, [], 4);
  const secretQuest = generateSecretQuestForPlayer(player, domains, baseQuests);
  const quests = secretQuest ? [secretQuest, ...baseQuests] : baseQuests;
  const firstBoss = generateSystemDungeonBoss(player, domains, []);
  const dungeons: DungeonBoss[] = firstBoss ? [firstBoss] : [];

  const logs: SystemLogEntry[] = [
    createLog(
      'title',
      `منح لقب التأسيس: ${initialTitle}`,
      initialReason,
      nowIso
    ),
    createLog(
      'system',
      'تفعيل نظام اليقظة وتوليد المهام',
      `مرحباً ${player.name} — المسار: ${player.track}. أسند النظام ${quests.length} مهام يومية تتطلب إثبات إنجاز فعلي.`,
      nowIso
    ),
  ];

  return {
    schemaVersion: 4,
    initialized: true,
    theme: currentTheme,
    accentColor: normalizeHex(input.accentColor),
    soundEnabled: true,
    soundVolume: 0.7,
    quietMode: false,
    player,
    domains,
    quests,
    penalties: [],
    dungeons,
    rareDungeons: [],
    skills: createDefaultSkills(),
    achievements: createDefaultAchievements(),
    examHistory: [],
    weaknessTopics: [],
    curseLedger: [],
    shadowEcho: createEmptyShadowEchoState(),
    logs,
  };
}

export function buildDemoState(currentTheme: AppState['theme']): AppState {
  const now = Date.now();
  const isoAgo = (minutes: number) => new Date(now - minutes * 60 * 1000).toISOString();

  const domains: DomainItem[] = [
    {
      id: 'dom_prog',
      name: 'البرمجة',
      color: 'cyan',
      icon: 'code',
      level: 6,
      exp: 240,
      expToNext: domainExpForLevel(6),
      weeklyTargetHours: 14,
      completedMinutes: 640,
    },
    {
      id: 'dom_math',
      name: 'الرياضيات',
      color: 'violet',
      icon: 'calculator',
      level: 5,
      exp: 170,
      expToNext: domainExpForLevel(5),
      weeklyTargetHours: 10,
      completedMinutes: 460,
    },
    {
      id: 'dom_arabic',
      name: 'اللغة العربية',
      color: 'amber',
      icon: 'book',
      level: 4,
      exp: 110,
      expToNext: domainExpForLevel(4),
      weeklyTargetHours: 6,
      completedMinutes: 270,
    },
  ];

  const player: PlayerProfile = {
    name: 'طارق المنصور',
    title: 'كاسر البوابات',
    titleReason: 'اجتياز المستوى 9 والترقية إلى الرتبة C-Rank عبر إثباتات موثقة.',
    titleHistory: [
      {
        title: 'كاسر البوابات',
        reason: 'اجتياز المستوى 9 والترقية إلى الرتبة C-Rank.',
        changedAt: isoAgo(60 * 24),
        action: 'upgraded',
      },
      {
        title: 'المُثبت المنضبط',
        reason: 'إتمام 5 مهام متتابعة بإثباتات حقيقية.',
        changedAt: isoAgo(60 * 48),
        action: 'upgraded',
      },
      {
        title: 'المستيقظ الجديد',
        reason: 'لقب التأسيس الممنوح تلقائياً عند تفعيل النظام.',
        changedAt: isoAgo(60 * 24 * 12),
        action: 'awarded',
      },
    ],
    track: 'الثانوية العلمية ومسار هندسة البرمجيات',
    dailyHours: 5,
    peakWindow: 'dawn',
    motivationStyle: 'competitive',
    rank: 'C-Rank',
    level: 14,
    exp: 720,
    expToNext: expForLevel(14),
    stamina: 88,
    fatigue: 64,
    consecutiveFocusSessions: 2,
    overdriveStartedAt: isoAgo(3),
    overdriveUntil: new Date(now + 12 * 60 * 1000).toISOString(),
    overdriveReason: 'سلسلة التزام متصلة لـ 5 أيام وتفوق في الاختبار الأخير.',
    statPoints: 4,
    skillPoints: 2,
    stats: {
      str: 24,
      agi: 21,
      vit: 19,
      int: 31,
      per: 22,
    },
    streakDays: 5,
    lastVerifiedDate: getTodayDateKey(),
    cleanProofStreak: 4,
    totalQuestsCompleted: 42,
    verifiedProofCount: 11,
    rejectedProofCount: 1,
    bossesClearedCount: 1,
    penaltiesSurvivedCount: 1,
    recoveryQuestsCompleted: 0,
    totalFocusMinutes: 1370,
    lastQuestSyncAt: isoAgo(30),
    createdAt: isoAgo(60 * 24 * 12),
  };

  const quests: QuestItem[] = [
    {
      id: 'q_demo_secret',
      title: 'مهمة سرية: تحليل وحل مسألة ديناميكية برمجية متقدمة',
      description: 'مكشوفة عبر الإدراك العالي (PER 22). أنجز الحل البرمجي مع شرح التعقيد الزمني وقدّم الإثبات.',
      domainId: 'dom_prog',
      difficulty: 'A',
      status: 'pending',
      expReward: 265,
      statTarget: 'per',
      estimatedMinutes: 35,
      systemGeneratedReason: 'مكشوفة عبر الإدراك العالي (PER 22 ≥ 14) — مكافأة إضافية +1 نقطة تطوير.',
      isSecretQuest: true,
      bonusStatPoints: 1,
      speedrunWindowUntil: new Date(now + 4 * 60 * 60 * 1000).toISOString(),
      focusMinutesLogged: 0,
      proof: createEmptyProof(),
      createdAt: isoAgo(30),
    },
    {
      id: 'q_demo_1',
      title: 'حل 4 مسائل في الخوارزميات وهياكل البيانات',
      description: 'التركيز على البحث الثنائي والأشجار المتوازنة مع تحليل التعقيد الزمني وتوثيق الحل.',
      domainId: 'dom_prog',
      difficulty: 'B',
      status: 'pending',
      expReward: 130,
      statTarget: 'int',
      estimatedMinutes: 50,
      systemGeneratedReason: 'مُولدة تلقائياً: تعزيز مسار البرمجة في ذروة الفجر.',
      speedrunWindowUntil: new Date(now + 5 * 60 * 60 * 1000).toISOString(),
      focusMinutesLogged: 0,
      proof: createEmptyProof(),
      createdAt: isoAgo(180),
    },
    {
      id: 'q_demo_2',
      title: 'مراجعة التفاضل والتكامل — الوحدة الثالثة',
      description: 'تلخيص القوانين الأساسية وحل نموذج اختبار كامل مع إثبات الحل.',
      domainId: 'dom_math',
      difficulty: 'C',
      status: 'completed_unclaimed',
      expReward: 95,
      statTarget: 'per',
      estimatedMinutes: 40,
      systemGeneratedReason: 'مُولدة تلقائياً: الحفاظ على توازن مجال الرياضيات.',
      speedrunWindowUntil: new Date(now + 4 * 60 * 60 * 1000).toISOString(),
      focusMinutesLogged: 40,
      proof: {
        status: 'verified',
        summaryText: 'تم تلخيص قوانين التكامل بالتعويض وحل 6 مسائل تطبيقية كاملة ومراجعتها.',
        focusSessionLog: {
          sessionId: 'flog_demo_2',
          minutes: 40,
          completedAt: isoAgo(45),
        },
        submittedAt: isoAgo(45),
        verifiedAt: isoAgo(45),
      },
      createdAt: isoAgo(240),
    },
    {
      id: 'q_demo_3',
      title: 'مهمة علاجية: إتقان "التكامل والمساحات" في الرياضيات',
      description: 'رصد رادار الضعف تراجعاً في محور التكامل والمساحات. راجع القواعد وحل 3 أمثلة تطبيقية ثم قدّم الإثبات.',
      domainId: 'dom_math',
      difficulty: 'C',
      status: 'pending',
      expReward: 95,
      statTarget: 'int',
      estimatedMinutes: 30,
      systemGeneratedReason: 'مهمة علاجية تلقائية من رادار نقاط الضعف (الرياضيات).',
      isRecoveryQuest: true,
      weakTopic: 'التكامل والمساحات',
      focusMinutesLogged: 0,
      proof: createEmptyProof(),
      createdAt: isoAgo(150),
    },
    {
      id: 'q_demo_4',
      title: 'بناء مكون واجهة متجاوب بـ TypeScript',
      description: 'تطبيق عملي مع التحقق من عدم وجود أخطاء نوعية.',
      domainId: 'dom_prog',
      difficulty: 'C',
      status: 'claimed',
      expReward: 85,
      statTarget: 'str',
      estimatedMinutes: 45,
      systemGeneratedReason: 'مُولدة تلقائياً: تطوير المهارة التطبيقية في البرمجة.',
      focusMinutesLogged: 45,
      proof: {
        status: 'verified',
        summaryText: 'تم بناء مكون بطاقة الحالة والتحقق من التجاوب على عرض 375px بنجاح.',
        submittedAt: isoAgo(330),
        verifiedAt: isoAgo(330),
      },
      createdAt: isoAgo(500),
    },
  ];

  // Start Demo with 1 active mandatory Penalty Quest (shows countdown + lock clearly, and user can complete it with proof to unlock!)
  const penalties: PenaltyTask[] = [
    {
      id: 'pen_demo_1',
      title: 'جلسة تعويض صارمة: 25 دقيقة مراجعة جبر المصفوفات بلا انقطاع',
      reason: 'فرض النظام هذه العقوبة بسبب تأخر مهمة المصفوفات ورفض الإثبات المقتضب. استلام المكافآت مقفول حتى الإتمام.',
      severity: 'critical',
      expReward: 70,
      fatigueReduction: 20,
      estimatedMinutes: 25,
      focusMinutesLogged: 0,
      deadlineAt: new Date(now + 3 * 60 * 60 * 1000).toISOString(),
      proof: createEmptyProof(),
      status: 'active',
      createdAt: isoAgo(60),
    },
  ];

  const dungeons: DungeonBoss[] = [
    {
      id: 'boss_demo_1',
      name: 'بوابة الزعيم: اختبار الخوارزميات الكبرى',
      subtitle: 'تحدي نهاية الشهر المُسند من النظام في هياكل البيانات',
      rank: 'B',
      domainId: 'dom_prog',
      maxHp: 600,
      currentHp: 240,
      expReward: 420,
      statPointsReward: 5,
      skillPointsReward: 2,
      deadlineLabel: 'خلال 3 أيام',
      status: 'active',
      milestones: [
        {
          id: 'ms_1',
          title: 'إتقان المصفوفات والمؤشرات المزدوجة',
          completed: true,
          damage: 180,
          proofNote: 'تم حل 6 مسائل two-pointers وتدوين الملاحظات.',
        },
        {
          id: 'ms_2',
          title: 'حل 10 مسائل في الأشجار والرسوم البيانية',
          completed: true,
          damage: 180,
          proofNote: 'تم إكمال مسائل BFS و DFS في جلسة تركيز 60 دقيقة.',
        },
        {
          id: 'ms_3',
          title: 'اختبار محاكاة زمني لمدة 90 دقيقة',
          completed: false,
          damage: 240,
        },
      ],
    },
  ];

  const skills = createDefaultSkills().map((sk) => {
    if (sk.id === 'sk_focus_aura') return { ...sk, level: 2 };
    if (sk.id === 'sk_iron_stamina') return { ...sk, level: 1 };
    return sk;
  });

  const achievements = createDefaultAchievements().map((ach) => {
    if (
      ach.id === 'ach_first_proof' ||
      ach.id === 'ach_streak_3' ||
      ach.id === 'ach_boss_slayer' ||
      ach.id === 'ach_hidden_focus_master'
    ) {
      return { ...ach, unlocked: true, unlockedAt: isoAgo(240) };
    }
    return ach;
  });

  const examHistory = [
    {
      id: 'exam_demo_1',
      domainId: 'dom_math',
      domainName: 'الرياضيات',
      scorePct: 60,
      correctCount: 3,
      totalQuestions: 5,
      durationSeconds: 142,
      weakTopics: ['التكامل والمساحات'],
      recoveryQuestsGenerated: 1,
      takenAt: isoAgo(155),
    },
    {
      id: 'exam_demo_2',
      domainId: 'dom_prog',
      domainName: 'البرمجة',
      scorePct: 80,
      correctCount: 4,
      totalQuestions: 5,
      durationSeconds: 118,
      weakTopics: [],
      recoveryQuestsGenerated: 0,
      takenAt: isoAgo(400),
    },
  ];

  const weaknessTopics: WeaknessTopicStat[] = [
    {
      domainId: 'dom_math',
      domainName: 'الرياضيات',
      topic: 'التكامل والمساحات',
      accuracyPct: 40,
      attempts: 2,
      severity: 'critical',
      lastTestedAt: isoAgo(155),
    },
    {
      domainId: 'dom_prog',
      domainName: 'البرمجة',
      topic: 'التعقيد الزمني وهياكل البيانات',
      accuracyPct: 85,
      attempts: 3,
      severity: 'stable',
      lastTestedAt: isoAgo(400),
    },
  ];

  const logs: SystemLogEntry[] = [
    createLog(
      'penalty',
      'فرض عقوبة إلزامية وقفل المكافآت',
      'أصدر النظام مهمة عقابية بمهلة 4 ساعات بسبب تأخر مهمة المصفوفات؛ تم قفل استلام المكافآت حتى التنفيذ.',
      isoAgo(60)
    ),
    createLog(
      'exam',
      'رصد نقطة ضعف وتوليد مهمة علاجية',
      'اختبار الرياضيات (60%): تم رصد ضعف في "التكامل والمساحات" وإسناد مهمة علاجية تلقائياً.',
      isoAgo(155)
    ),
    createLog(
      'achievement',
      'اكتشاف إنجاز سري: سيد الساعات العميقة',
      'تجاوز 180 دقيقة تركيز موثقة (+3 نقاط تطوير · +1 مهارة).',
      isoAgo(240)
    ),
    createLog(
      'title',
      'ترقية اللقب إلى: كاسر البوابات',
      'اجتياز المستوى 9 والترقية إلى الرتبة C-Rank.',
      isoAgo(60 * 24)
    ),
  ];

  return {
    schemaVersion: 4,
    initialized: true,
    theme: currentTheme,
    accentColor: DEFAULT_ACCENT_HEX,
    soundEnabled: true,
    soundVolume: 0.7,
    quietMode: false,
    player,
    domains,
    quests,
    penalties,
    dungeons,
    rareDungeons: [],
    skills,
    achievements,
    examHistory,
    weaknessTopics,
    curseLedger: [],
    shadowEcho: createEmptyShadowEchoState(),
    logs,
  };
}

export function getDomainAccentClasses(color: DomainColor) {
  switch (color) {
    case 'cyan':
      return {
        text: 'text-sky-600 dark:text-sky-400',
        bg: 'bg-sky-500/10 dark:bg-sky-400/15',
        border: 'border-sky-500/30 dark:border-sky-400/30',
        bar: 'bg-sky-500 dark:bg-sky-400',
      };
    case 'violet':
      return {
        text: 'text-violet-600 dark:text-violet-400',
        bg: 'bg-violet-500/10 dark:bg-violet-400/15',
        border: 'border-violet-500/30 dark:border-violet-400/30',
        bar: 'bg-violet-500 dark:bg-violet-400',
      };
    case 'amber':
      return {
        text: 'text-amber-600 dark:text-amber-400',
        bg: 'bg-amber-500/10 dark:bg-amber-400/15',
        border: 'border-amber-500/30 dark:border-amber-400/30',
        bar: 'bg-amber-500 dark:bg-amber-400',
      };
    case 'emerald':
      return {
        text: 'text-emerald-600 dark:text-emerald-400',
        bg: 'bg-emerald-500/10 dark:bg-emerald-400/15',
        border: 'border-emerald-500/30 dark:border-emerald-400/30',
        bar: 'bg-emerald-500 dark:bg-emerald-400',
      };
    case 'rose':
      return {
        text: 'text-rose-600 dark:text-rose-400',
        bg: 'bg-rose-500/10 dark:bg-rose-400/15',
        border: 'border-rose-500/30 dark:border-rose-400/30',
        bar: 'bg-rose-500 dark:bg-rose-400',
      };
    case 'indigo':
      return {
        text: 'text-indigo-600 dark:text-indigo-400',
        bg: 'bg-indigo-500/10 dark:bg-indigo-400/15',
        border: 'border-indigo-500/30 dark:border-indigo-400/30',
        bar: 'bg-indigo-500 dark:bg-indigo-400',
      };
  }
}

export function getRankBadgeClasses(rank: HunterRank) {
  if (rank === 'S-Rank+' || rank === 'S-Rank' || rank === 'A-Rank') {
    return 'text-amber-600 dark:text-amber-400 border-amber-500/40 bg-amber-500/10';
  }
  if (rank === 'B-Rank' || rank === 'C-Rank') {
    return 'text-sky-600 dark:text-sky-400 border-sky-500/40 bg-sky-500/10';
  }
  return 'text-violet-600 dark:text-violet-400 border-violet-500/40 bg-violet-500/10';
}

export function formatArabicDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return iso;
  }
}

export function formatCountdownMs(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const totalSecs = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const DOMAIN_COLOR_OPTIONS: Array<{ value: DomainColor; label: string }> = [
  { value: 'cyan', label: 'أزرق سماوي' },
  { value: 'violet', label: 'بنفسجي ظلال' },
  { value: 'amber', label: 'ذهبي' },
  { value: 'emerald', label: 'زمردي' },
  { value: 'rose', label: 'قرمزي' },
  { value: 'indigo', label: 'نيلي' },
];

export const DOMAIN_ICON_OPTIONS: Array<{ value: DomainIconKey; label: string }> = [
  { value: 'code', label: 'برمجة' },
  { value: 'calculator', label: 'رياضيات' },
  { value: 'book', label: 'قراءة ومواد' },
  { value: 'languages', label: 'لغات' },
  { value: 'cpu', label: 'تقنية' },
  { value: 'flask', label: 'علوم' },
  { value: 'pen', label: 'كتابة وتصميم' },
  { value: 'target', label: 'أهداف' },
];
