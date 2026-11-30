import {
  DungeonShadowRecord,
  ExamShadowRecord,
  FocusShadowRecord,
  ShadowEchoState,
} from '../types/system';

export function createEmptyShadowEchoState(): ShadowEchoState {
  return {
    exams: {},
    dungeons: {},
    focus: {},
  };
}

export interface ExamShadowComparison {
  isFirstBaseline: boolean;
  recordBeaten: boolean;
  scoreBeat: boolean;
  timeBeat: boolean;
  previousBestScorePct?: number;
  previousFastestSeconds?: number;
  scoreDelta: number;
  timeSavedSeconds: number;
  headline: string;
  details: string;
}

export function evaluateAndRecordExamShadow(params: {
  shadowEcho: ShadowEchoState;
  domainId: string;
  domainName: string;
  scorePct: number;
  durationSeconds: number;
  nowIso?: string;
}): {
  updatedShadowEcho: ShadowEchoState;
  comparison: ExamShadowComparison;
} {
  const {
    shadowEcho,
    domainId,
    domainName,
    scorePct,
    durationSeconds,
    nowIso = new Date().toISOString(),
  } = params;

  const existing = shadowEcho.exams[domainId];
  if (!existing) {
    const firstRecord: ExamShadowRecord = {
      domainId,
      domainName,
      bestScorePct: scorePct,
      fastestDurationSeconds: durationSeconds,
      bestRunAt: nowIso,
      runsCount: 1,
    };

    return {
      updatedShadowEcho: {
        ...shadowEcho,
        exams: {
          ...shadowEcho.exams,
          [domainId]: firstRecord,
        },
      },
      comparison: {
        isFirstBaseline: true,
        recordBeaten: false,
        scoreBeat: false,
        timeBeat: false,
        scoreDelta: 0,
        timeSavedSeconds: 0,
        headline: 'تأسيس خط الأساس الأول للشبح',
        details: `لا يوجد سجل سابق لاختبار ${domainName}؛ تم تسجيل هذه المحاولة (${scorePct}% خلال ${durationSeconds} ث) كأول رقم قياسي للشبح.`,
      },
    };
  }

  const scoreDelta = scorePct - existing.bestScorePct;
  const timeSavedSeconds = existing.fastestDurationSeconds - durationSeconds;
  const scoreBeat = scorePct > existing.bestScorePct;
  const timeBeat =
    scorePct >= existing.bestScorePct &&
    durationSeconds < existing.fastestDurationSeconds;
  const recordBeaten = scoreBeat || timeBeat;

  const updatedRecord: ExamShadowRecord = {
    domainId,
    domainName,
    bestScorePct: Math.max(existing.bestScorePct, scorePct),
    fastestDurationSeconds:
      scoreBeat || scorePct >= existing.bestScorePct
        ? Math.min(existing.fastestDurationSeconds, durationSeconds)
        : existing.fastestDurationSeconds,
    bestRunAt: recordBeaten ? nowIso : existing.bestRunAt,
    runsCount: existing.runsCount + 1,
  };

  let headline = 'الشبح السابق ما زال صامداً';
  let details = `أفضل نتيجة سابقة: ${existing.bestScorePct}% في ${existing.fastestDurationSeconds} ث.`;
  if (scoreBeat && timeSavedSeconds > 0) {
    headline = 'تحطيم شامل لرقم الشبح الشخصي!';
    details = `تفوقت على شبحك بـ +${scoreDelta}% دقة وأسرع بـ ${timeSavedSeconds} ثانية!`;
  } else if (scoreBeat) {
    headline = 'رقم قياسي جديد في الدقة أمام الشبح!';
    details = `ارتفعت النتيجة بـ +${scoreDelta}% مقارنة بأفضل رقم سابق (${existing.bestScorePct}%).`;
  } else if (timeBeat) {
    headline = 'سرعة قياسية جديدة أمام الشبح!';
    details = `حافظت على الدقة (${scorePct}%) وأنهيت الاختبار أسرع بـ ${timeSavedSeconds} ثانية.`;
  }

  return {
    updatedShadowEcho: {
      ...shadowEcho,
      exams: {
        ...shadowEcho.exams,
        [domainId]: updatedRecord,
      },
    },
    comparison: {
      isFirstBaseline: false,
      recordBeaten,
      scoreBeat,
      timeBeat,
      previousBestScorePct: existing.bestScorePct,
      previousFastestSeconds: existing.fastestDurationSeconds,
      scoreDelta,
      timeSavedSeconds,
      headline,
      details,
    },
  };
}

export interface DungeonShadowComparison {
  isFirstBaseline: boolean;
  recordBeaten: boolean;
  previousFastestSeconds?: number;
  previousBestScorePct?: number;
  previousHighestDamage?: number;
  timeSavedSeconds: number;
  headline: string;
  details: string;
}

export function evaluateAndRecordDungeonShadow(params: {
  shadowEcho: ShadowEchoState;
  key: string;
  label: string;
  kind: DungeonShadowRecord['kind'];
  durationSeconds: number;
  scorePct?: number;
  damageDealt?: number;
  nowIso?: string;
}): {
  updatedShadowEcho: ShadowEchoState;
  comparison: DungeonShadowComparison;
} {
  const {
    shadowEcho,
    key,
    label,
    kind,
    durationSeconds,
    scorePct,
    damageDealt,
    nowIso = new Date().toISOString(),
  } = params;

  const safeDuration = Math.max(1, Math.round(durationSeconds));
  const existing = shadowEcho.dungeons[key];

  if (!existing) {
    const firstRecord: DungeonShadowRecord = {
      key,
      label,
      kind,
      fastestClearSeconds: safeDuration,
      bestScorePct: scorePct,
      highestDamage: damageDealt,
      bestRunAt: nowIso,
      runsCount: 1,
    };

    return {
      updatedShadowEcho: {
        ...shadowEcho,
        dungeons: {
          ...shadowEcho.dungeons,
          [key]: firstRecord,
        },
      },
      comparison: {
        isFirstBaseline: true,
        recordBeaten: false,
        timeSavedSeconds: 0,
        headline: 'تأسيس رقم الشبح الأول للزنزانة',
        details: `أول إتمام مسجل لـ "${label}" — زمن التطهير ${safeDuration} ث يشكّل الآن خط الأساس الشخصي.`,
      },
    };
  }

  const timeSavedSeconds = existing.fastestClearSeconds - safeDuration;
  const fasterBeat = safeDuration < existing.fastestClearSeconds;
  const scoreBeat =
    scorePct !== undefined &&
    existing.bestScorePct !== undefined &&
    scorePct > existing.bestScorePct;
  const damageBeat =
    damageDealt !== undefined &&
    existing.highestDamage !== undefined &&
    damageDealt > existing.highestDamage;
  const recordBeaten = fasterBeat || scoreBeat || damageBeat;

  const updatedRecord: DungeonShadowRecord = {
    key,
    label,
    kind,
    fastestClearSeconds: Math.min(existing.fastestClearSeconds, safeDuration),
    bestScorePct:
      scorePct !== undefined
        ? Math.max(existing.bestScorePct ?? 0, scorePct)
        : existing.bestScorePct,
    highestDamage:
      damageDealt !== undefined
        ? Math.max(existing.highestDamage ?? 0, damageDealt)
        : existing.highestDamage,
    bestRunAt: recordBeaten ? nowIso : existing.bestRunAt,
    runsCount: existing.runsCount + 1,
  };

  let headline = 'منافسة متقاربة مع الشبح السابق';
  let details = `أسرع تطهير سابق: ${existing.fastestClearSeconds} ث${
    existing.bestScorePct !== undefined ? ` · أفضل دقة: ${existing.bestScorePct}%` : ''
  }.`;

  if (fasterBeat && scoreBeat) {
    headline = 'تحطيم مزدوج لرقم الشبح في الزنزانة!';
    details = `أسرع بـ ${timeSavedSeconds} ثانية وأعلى دقة (${scorePct}% مقابل ${existing.bestScorePct}%).`;
  } else if (fasterBeat) {
    headline = 'حطمت زمن الشبح السابق!';
    details = `وفّرت ${timeSavedSeconds} ثانية مقارنة بأسرع تطهير سابق (${existing.fastestClearSeconds} ث).`;
  } else if (scoreBeat) {
    headline = 'تجاوزت دقة الشبح السابقة!';
    details = `رفعت الدقة إلى ${scorePct}% مقارنة بـ ${existing.bestScorePct}%.`;
  } else if (damageBeat) {
    headline = 'ضرر قياسي جديد ضد زعيم البوابة!';
    details = `بلغ الضرر ${damageDealt} مقارنة بالرقم السابق (${existing.highestDamage}).`;
  }

  return {
    updatedShadowEcho: {
      ...shadowEcho,
      dungeons: {
        ...shadowEcho.dungeons,
        [key]: updatedRecord,
      },
    },
    comparison: {
      isFirstBaseline: false,
      recordBeaten,
      previousFastestSeconds: existing.fastestClearSeconds,
      previousBestScorePct: existing.bestScorePct,
      previousHighestDamage: existing.highestDamage,
      timeSavedSeconds,
      headline,
      details,
    },
  };
}

export interface FocusShadowComparison {
  isFirstBaseline: boolean;
  recordBeaten: boolean;
  previousLongestMinutes?: number;
  previousBestStreak?: number;
  headline: string;
  details: string;
}

export function evaluateAndRecordFocusShadow(params: {
  shadowEcho: ShadowEchoState;
  domainId: string;
  domainName: string;
  minutes: number;
  consecutiveStreak: number;
  nowIso?: string;
}): {
  updatedShadowEcho: ShadowEchoState;
  comparison: FocusShadowComparison;
} {
  const {
    shadowEcho,
    domainId,
    domainName,
    minutes,
    consecutiveStreak,
    nowIso = new Date().toISOString(),
  } = params;

  const existing = shadowEcho.focus[domainId];
  if (!existing) {
    const firstRecord: FocusShadowRecord = {
      domainId,
      domainName,
      longestSessionMinutes: minutes,
      bestConsecutiveStreak: consecutiveStreak,
      bestRunAt: nowIso,
      sessionsCount: 1,
    };
    return {
      updatedShadowEcho: {
        ...shadowEcho,
        focus: {
          ...shadowEcho.focus,
          [domainId]: firstRecord,
        },
      },
      comparison: {
        isFirstBaseline: true,
        recordBeaten: false,
        headline: 'تم تأسيس خط أساس الشبح للتركيز',
        details: `سُجلت جلسة ${minutes} دقيقة في ${domainName} كأول معيار للتحدي القادم.`,
      },
    };
  }

  const longerSession = minutes > existing.longestSessionMinutes;
  const betterStreak = consecutiveStreak > existing.bestConsecutiveStreak;
  const recordBeaten = longerSession || betterStreak;

  const updatedRecord: FocusShadowRecord = {
    domainId,
    domainName,
    longestSessionMinutes: Math.max(existing.longestSessionMinutes, minutes),
    bestConsecutiveStreak: Math.max(
      existing.bestConsecutiveStreak,
      consecutiveStreak
    ),
    bestRunAt: recordBeaten ? nowIso : existing.bestRunAt,
    sessionsCount: existing.sessionsCount + 1,
  };

  let headline = 'جلسة منضبطة ضمن نطاق الشبح';
  let details = `أطول جلسة سابقة في ${domainName}: ${existing.longestSessionMinutes} دقيقة.`;
  if (longerSession) {
    headline = 'رقم قياسي جديد في مدة التركيز!';
    details = `تجاوزت أطول جلسة سابقة (${existing.longestSessionMinutes} د) بجلسة ${minutes} دقيقة في ${domainName}!`;
  } else if (betterStreak) {
    headline = 'تحطيم رقم الشبح في التتابع المتصل!';
    details = `وصلت إلى ${consecutiveStreak} جلسات متتالية مقارنة بالرقم السابق (${existing.bestConsecutiveStreak}).`;
  }

  return {
    updatedShadowEcho: {
      ...shadowEcho,
      focus: {
        ...shadowEcho.focus,
        [domainId]: updatedRecord,
      },
    },
    comparison: {
      isFirstBaseline: false,
      recordBeaten,
      previousLongestMinutes: existing.longestSessionMinutes,
      previousBestStreak: existing.bestConsecutiveStreak,
      headline,
      details,
    },
  };
}
