import {
  CurseMistakeEntry,
  ObservationCategory,
  ObservationPing,
  PenaltyTask,
  PlayerProfile,
  QuestItem,
  WeaknessTopicStat,
} from '../types/system';
import { uid } from './systemEngine';

export const OBSERVATION_COOLDOWN_MS = 90 * 1000; // Minimum 90s between pings
export const OBSERVATION_CYCLE_MS = 15 * 60 * 1000; // 15-minute activity cycle
export const MAX_OBSERVATION_PINGS_PER_CYCLE = 4;

export interface ObservationTriggerContext {
  player: PlayerProfile;
  quests: QuestItem[];
  penalties: PenaltyTask[];
  weaknessTopics: WeaknessTopicStat[];
  curseLedger: CurseMistakeEntry[];
  triggerReason: 'linger' | 'swift_completion' | 'deadline_check' | 'navigation';
  nowMs?: number;
}

export function evaluateObservationPing(
  ctx: ObservationTriggerContext
): ObservationPing | null {
  const {
    player,
    quests,
    penalties,
    weaknessTopics,
    curseLedger,
    triggerReason,
    nowMs = Date.now(),
  } = ctx;

  const activePenalties = penalties.filter((p) => p.status !== 'resolved');
  const pendingQuests = quests.filter(
    (q) => q.status === 'pending' || q.status === 'overdue'
  );
  const activeCurses = curseLedger.filter((c) => c.status === 'active');
  const weakCritical = weaknessTopics.find((w) => w.severity !== 'stable');
  const highPer = player.stats.per >= 13;

  // Low-probability event gate so pings feel genuinely unexpected, not robotic loops
  const baseProbability =
    triggerReason === 'linger'
      ? 0.42
      : triggerReason === 'swift_completion'
        ? 0.34
        : triggerReason === 'deadline_check'
          ? 0.45
          : 0.22;

  if (Math.random() > baseProbability) {
    return null;
  }

  const candidates: Array<{
    category: ObservationCategory;
    message: string;
    subtext?: string;
    weight: number;
  }> = [];

  // 1. Lingering without progress / serious proof
  if (triggerReason === 'linger' && pendingQuests.length > 0) {
    const overdueCount = quests.filter((q) => q.status === 'overdue').length;
    candidates.push({
      category: 'pacing_hesitation',
      message:
        overdueCount > 0
          ? 'تم رصد تباطؤ في التقدم... المهام المتأخرة تحت عدسة النظام.'
          : 'النظام يراقب وتيرة أدائك الآن... التقدم الفعلي يُقاس بالإثبات لا بالانتظار.',
      subtext: `لديك ${pendingQuests.length} مهام مفتوحة بانتظار دليل إنجاز موثق.`,
      weight: 3,
    });
  }

  // 2. Swift streak / sharp execution
  if (
    triggerReason === 'swift_completion' ||
    player.cleanProofStreak >= 2 ||
    player.streakDays >= 2
  ) {
    candidates.push({
      category: 'swift_streak',
      message: 'النظام يتابع دقتك... إيقاع التنفيذ المتتالي تحت الرصد الإيجابي.',
      subtext:
        player.cleanProofStreak >= 2
          ? `سلسلة إثباتات نقية متواصلة: ${player.cleanProofStreak} دون رفض.`
          : 'استمرار التوثيق الصادق يرفع تقييم الانضباط.',
      weight: 2,
    });
  }

  // 3. Approaching deadlines / timers
  const urgentPenalty = activePenalties.find((p) => {
    const rem = new Date(p.deadlineAt).getTime() - nowMs;
    return rem > 0 && rem <= 90 * 60 * 1000;
  });
  const overdriveLow =
    player.overdriveUntil &&
    new Date(player.overdriveUntil).getTime() - nowMs > 0 &&
    new Date(player.overdriveUntil).getTime() - nowMs <= 5 * 60 * 1000;

  if (urgentPenalty || overdriveLow || triggerReason === 'deadline_check') {
    if (urgentPenalty) {
      candidates.push({
        category: 'deadline_watch',
        message: 'رصد النظام اقتراب مهلة منطقة العقاب... الوقت المتبقي يتقلص.',
        subtext: urgentPenalty.title,
        weight: 4,
      });
    } else if (overdriveLow) {
      candidates.push({
        category: 'deadline_watch',
        message: 'نافذة اليقظة القصوى توشك على الإغلاق — استثمر الدقائق المتبقية.',
        subtext: 'النظام يراقب استغلالك لمضاعف +35% EXP.',
        weight: 3,
      });
    }
  }

  // 4. Higher PER -> sharper observation notes tied to weak spots / curses / hidden opportunities
  if (highPer) {
    if (activeCurses.length > 0) {
      const topCurse = activeCurses[0];
      candidates.push({
        category: 'perception_insight',
        message: `إدراكك (PER ${player.stats.per}) التقط إشارة خفية: "${topCurse.topic}" ما زال خطأً ملعوناً.`,
        subtext: `الإجابة الصحيحة المتكررة في ${topCurse.domainName} ستحرر هذا الخطأ من المفكرة.`,
        weight: 3,
      });
    } else if (weakCritical) {
      candidates.push({
        category: 'perception_insight',
        message: `ملاحظة إدراك (PER ${player.stats.per}): محور "${weakCritical.topic}" يظهر هشاشة (${weakCritical.accuracyPct}%).`,
        subtext: 'معالجة نقاط الضعف تمنع تراكم المهام العلاجية والإرهاق.',
        weight: 3,
      });
    } else {
      candidates.push({
        category: 'perception_insight',
        message: `حاسة الإدراك (PER ${player.stats.per}) في حالة تيقّظ... الفرص النادرة تظهر للمثبتين المتواصلين.`,
        subtext: 'تقديم إثباتات عالية الجودة للمهام الصعبة يرفع فرصة سقوط مفتاح زنزانة نادرة.',
        weight: 2,
      });
    }
  }

  // 5. General consistency baseline
  if (candidates.length === 0) {
    candidates.push({
      category: 'consistency',
      message: 'النظام يراقب وتيرة أدائك الآن...',
      subtext:
        player.fatigue >= 60
          ? `انتبه لمستوى الإرهاق الحالي (${player.fatigue}%) وتجنب التراكم.`
          : 'كل خطوة موثقة تُحفظ في سجل الجدارة.',
      weight: 1,
    });
  }

  // Weighted random pick
  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  let roll = Math.random() * totalWeight;
  let picked = candidates[0];
  for (const item of candidates) {
    roll -= item.weight;
    if (roll <= 0) {
      picked = item;
      break;
    }
  }

  return {
    id: uid('obs'),
    category: picked.category,
    message: picked.message,
    subtext: picked.subtext,
    createdAt: new Date(nowMs).toISOString(),
  };
}
