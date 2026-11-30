import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertOctagon,
  Award,
  BatteryCharging,
  Bell,
  Clock,
  Compass,
  Eye,
  Flame,
  KeyRound,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AppScreen,
  DomainItem,
  DungeonBoss,
  PenaltyTask,
  PlayerProfile,
  QuestItem,
  RareDungeonItem,
  StatKey,
  SystemAchievement,
  SystemLogEntry,
  SystemSkill,
} from '../types/system';
import {
  PER_SECRET_QUEST_THRESHOLD,
  STAT_META,
  computePlayerStatModifiers,
  computeQuestExpBreakdown,
  evaluateDungeonSummonEligibility,
  evaluateRecoveryEligibility,
  formatArabicDateTime,
  formatCountdownMs,
  getDomainAccentClasses,
  getRankBadgeClasses,
} from '../services/systemEngine';

interface StatusWindowProps {
  player: PlayerProfile;
  domains: DomainItem[];
  quests: QuestItem[];
  penalties: PenaltyTask[];
  dungeons: DungeonBoss[];
  rareDungeons: RareDungeonItem[];
  skills: SystemSkill[];
  achievements: SystemAchievement[];
  logs: SystemLogEntry[];
  onAllocateStat: (stat: StatKey) => void;
  onRecoverStamina: () => void;
  onOpenFocusTimer: () => void;
  onSyncQuests: () => void;
  onSummonDungeon: () => void;
  onOpenQuestProof: (quest: QuestItem) => void;
  onClaimQuest: (questId: string) => void;
  onOpenRareDungeons: () => void;
  onNavigate: (screen: AppScreen) => void;
}

export function StatusWindow({
  player,
  domains,
  quests,
  penalties,
  dungeons,
  rareDungeons,
  skills,
  achievements,
  logs,
  onAllocateStat,
  onRecoverStamina,
  onOpenFocusTimer,
  onSyncQuests,
  onSummonDungeon,
  onOpenQuestProof,
  onClaimQuest,
  onOpenRareDungeons,
  onNavigate,
}: StatusWindowProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasLiveTimers = Boolean(
    player.overdriveUntil ||
      player.burnoutShieldUntil ||
      player.recoveryCooldownUntil ||
      player.dungeonCooldownUntil
  );
  useEffect(() => {
    if (!hasLiveTimers) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasLiveTimers]);

  const mods = computePlayerStatModifiers(player, skills, nowMs);
  const recoveryEligibility = evaluateRecoveryEligibility(
    player,
    penalties,
    skills,
    nowMs
  );
  const summonEligibility = evaluateDungeonSummonEligibility({
    player,
    domains,
    dungeons,
    penalties,
    skills,
    nowMs,
  });

  const expPct =
    player.expToNext > 0
      ? Math.min(100, Math.round((player.exp / player.expToNext) * 100))
      : 0;
  const staminaPct = Math.min(
    100,
    Math.round((player.stamina / mods.maxStamina) * 100)
  );
  const lowStaminaOrWarningFatigue =
    player.stamina <= 30 || player.fatigue >= 60;
  const activePenalties = penalties.filter((p) => p.status !== 'resolved');
  const rewardsLocked = activePenalties.length > 0;
  const actionableQuests = quests
    .filter((q) => q.status !== 'claimed')
    .slice(0, 4);
  const activeBoss = dungeons.find((d) => d.status === 'active');
  const recentAlerts = logs.slice(0, 3);
  const isTitleRevoked = player.title === 'تحت المراقبة العقابية';
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const activeRareDungeon =
    rareDungeons.find((rd) => rd.status === 'unlocked') ?? rareDungeons[0];

  const statLiveBonuses: Record<StatKey, string> = {
    str: `ضرر الزعماء +${Math.round((mods.strBossDamageMultiplier - 1) * 100)}% · مهام ثقيلة +${Math.round(mods.strHeavyQuestBonus * 100)}%`,
    agi: `توفير وقت التوثيق -${Math.round(mods.agiTimeDiscountPct * 100)}% · مكافأة السرعة +${Math.round(mods.agiSpeedrunBonus * 100)}%`,
    vit: `سعة الطاقة ${mods.maxStamina} · خفض الإرهاق -${Math.round(mods.vitFatigueReduction * 100)}% · تسريع الراحة`,
    int: `خبرة الدراسة والبرمجة +${Math.round(mods.intStudyExpBonus * 100)}% · الاختبارات +${Math.round(mods.intExamExpBonus * 100)}%`,
    per: `${
      mods.perSecretUnlocked
        ? 'المهام السرية مفعلة'
        : `تُكشف المهام السرية عند ${PER_SECRET_QUEST_THRESHOLD}`
    } · رادار الضعف < ${mods.perEarlyWeaknessThreshold}%`,
  };

  const statKeys: StatKey[] = ['str', 'agi', 'vit', 'int', 'per'];

  return (
    <div className="space-y-6">
      {/* Rare Dungeon Key Discovery Banner (ONLY visible when a key has dropped) */}
      {rareDungeons.length > 0 && activeRareDungeon && (
        <div
          role="status"
          className="relative overflow-hidden rounded-2xl bg-amber-500/10 dark:bg-amber-950/35 border border-amber-500/55 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hud-glow-gold"
        >
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/45 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 hud-aura-pulse">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                {activeRareDungeon.status === 'unlocked'
                  ? `مفتاح زنزانة نادرة نشط: ${activeRareDungeon.keyName}`
                  : `سجل الزنزانات النادرة (${rareDungeons.length})`}
              </div>
              <h2 className="mt-0.5 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {activeRareDungeon.dungeonName} (رتبة {activeRareDungeon.rank})
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                <span>الموقع: {activeRareDungeon.locationInApp}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            data-sound="primary"
            onClick={onOpenRareDungeons}
            className="min-h-[44px] px-4 py-2 rounded-xl sys-accent-bg text-xs font-extrabold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Compass className="w-4 h-4" />
            <span>فتح قسم الزنزانات النادرة</span>
          </button>
        </div>
      )}

      {/* Awakening / Overdrive Mode Active Banner */}
      {mods.overdriveActive && (
        <div
          role="status"
          className="rounded-2xl bg-amber-500/10 dark:bg-amber-950/35 border border-amber-500/50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hud-glow-gold"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-amber-700 dark:text-amber-300">
                حالة اليقظة القصوى مفعّلة (Overdrive Mode)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/90">
                {player.overdriveReason ?? 'تم رصد أداء استثنائي منضبط.'} — المكافآت النشطة: +35% EXP، +50% استشفاء الطاقة، و-25% إرهاق مكتسب.
              </p>
            </div>
          </div>
          <div
            className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 font-mono-num text-sm font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-2 shrink-0 self-start sm:self-auto"
            dir="ltr"
          >
            <Clock className="w-4 h-4" />
            <span>{formatCountdownMs(mods.overdriveRemainingMs)}</span>
          </div>
        </div>
      )}

      {/* Burnout Shield Mandatory Rest Lock OR Critical/Penalty Banner */}
      {(mods.burnoutActive ||
        player.fatigue >= 85 ||
        lowStaminaOrWarningFatigue ||
        rewardsLocked) && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/10 dark:bg-rose-950/40 border border-rose-500/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hud-glow-crimson"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              {mods.burnoutActive ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <AlertOctagon className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                {mods.burnoutActive
                  ? 'درع الحماية من الاحتراق مفعّل — قفل راحة إلزامي'
                  : rewardsLocked
                    ? 'تحذير عقوبة النظام — استلام المكافآت والترقيات مقفول'
                    : player.fatigue >= 60
                      ? `تحذير إرهاق النظام (${player.fatigue}%)`
                      : 'تنبيه انخفاض الطاقة الحيوية'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-rose-700/90 dark:text-rose-200/90">
                {mods.burnoutActive && (
                  <>
                    تم إيقاف الزنزانات والمهام الثقيلة وجلسات التركيز المكثفة مؤقتاً لحين انتهاء الراحة الإلزامية. متبقي:{' '}
                    <span className="font-mono-num font-extrabold" dir="ltr">
                      {formatCountdownMs(mods.burnoutRemainingMs)}
                    </span>{' '}
                    (الحيوية VIT {player.stats.vit} تختصر المهلة إلى {mods.burnoutRestSeconds} ثانية).{' '}
                  </>
                )}
                {!mods.burnoutActive && player.fatigue >= 85 && (
                  <>
                    تجاوزت عتبة الاحتراق (85%+). نفّذ الاستشفاء فوراً لخفض الإرهاق واستعادة الكفاءة.{' '}
                  </>
                )}
                {!mods.burnoutActive &&
                  player.fatigue >= 60 &&
                  player.fatigue < 85 && (
                    <>
                      {mods.fatigueZone.label}: يتم خصم {Math.round(mods.fatigueZone.expPenaltyRate * 100)}% من نقاط EXP المكتسبة حتى تنخفض نسبة الإرهاق.{' '}
                    </>
                  )}
                {rewardsLocked &&
                  `فرض النظام ${activePenalties.length} عقوبة إلزامية في منطقة العقاب. لن تُصرف مكافآت EXP أو الترقيات حتى تُتمّها بإثبات موثق. `}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            {recoveryEligibility.allowed && (
              <button
                type="button"
                data-sound="success"
                onClick={onRecoverStamina}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <BatteryCharging className="w-4 h-4" />
                <span>
                  {player.burnoutShieldUntil && !mods.burnoutActive
                    ? 'إنهاء الراحة وفك الدرع'
                    : 'استراحة واستشفاء'}
                </span>
              </button>
            )}
            {rewardsLocked && (
              <button
                type="button"
                data-sound="nav"
                onClick={() => onNavigate('quests')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap transition-colors"
              >
                فتح منطقة العقاب
              </button>
            )}
          </div>
        </div>
      )}

      {/* Identity & EXP Hero Card + Stamina/Fatigue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 sys-accent-border p-5 sm:p-6 hud-glow-accent flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>نافذة الحالة</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{player.track}</span>
                </div>
                <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white truncate">
                  {player.name}
                </h1>

                {/* System-Assigned Title + Reason */}
                <div className="mt-2 flex items-start gap-2">
                  <Award
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      isTitleRevoked
                        ? 'text-rose-500'
                        : 'text-amber-500 dark:text-amber-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-bold ${
                        isTitleRevoked
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'sys-accent-text'
                      }`}
                    >
                      لقب النظام: {player.title}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {player.titleReason}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div
                  className={`px-3.5 py-2 rounded-xl border text-center ${getRankBadgeClasses(
                    player.rank
                  )}`}
                >
                  <div className="text-[11px] font-medium opacity-80">الرتبة</div>
                  <div className="text-base font-extrabold font-mono-num" dir="ltr">
                    {player.rank}
                  </div>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#151C2F] border border-slate-200 dark:border-slate-800 text-center">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    المستوى
                  </div>
                  <div
                    className="text-base font-extrabold font-mono-num text-slate-900 dark:text-white"
                    dir="ltr"
                  >
                    Lv.{player.level}
                  </div>
                </div>
              </div>
            </div>

            {/* EXP Progress Bar */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs font-semibold mb-2">
                <span className="text-slate-600 dark:text-slate-300">
                  تقدم الخبرة للمستوى التالي
                </span>
                <span
                  className="font-mono-num sys-accent-text font-bold"
                  dir="ltr"
                >
                  {player.exp} / {player.expToNext} EXP ({expPct}%)
                </span>
              </div>
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 overflow-hidden p-0.5">
                <motion.div
                  initial={false}
                  animate={{ width: `${expPct}%` }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full rounded-full sys-accent-bar"
                />
              </div>
            </div>
          </div>

          {/* Summary Strip */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                سلسلة الالتزام
              </div>
              <div className="mt-1 text-base font-extrabold font-mono-num text-amber-600 dark:text-amber-400 flex items-center justify-center gap-1">
                <Flame className="w-4 h-4" />
                <span>{player.streakDays} يوم</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                إثباتات موثقة
              </div>
              <div className="mt-1 text-base font-extrabold font-mono-num text-emerald-600 dark:text-emerald-400">
                {player.verifiedProofCount}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                دقائق التركيز
              </div>
              <div className="mt-1 text-base font-extrabold font-mono-num text-slate-900 dark:text-white">
                {player.totalFocusMinutes} د
              </div>
            </div>
          </div>
        </section>

        {/* Stamina & Fatigue + Burnout Shield Card */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  الطاقة ومؤشر الإرهاق
                </h2>
                <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400 mt-0.5">
                  جلسات متتالية بدون راحة: {player.consecutiveFocusSessions}
                </div>
              </div>
              <button
                type="button"
                data-sound={recoveryEligibility.allowed ? 'success' : 'warning'}
                disabled={!recoveryEligibility.allowed}
                onClick={onRecoverStamina}
                title={recoveryEligibility.reason}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  recoveryEligibility.allowed
                    ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                }`}
              >
                {recoveryEligibility.allowed ? (
                  <>
                    <BatteryCharging className="w-4 h-4" />
                    <span>استشفاء</span>
                  </>
                ) : recoveryEligibility.blockCode === 'burnout_lock' ||
                  recoveryEligibility.blockCode === 'cooldown' ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span className="font-mono-num" dir="ltr">
                      {formatCountdownMs(recoveryEligibility.remainingMs)}
                    </span>
                  </>
                ) : recoveryEligibility.blockCode === 'penalty_lock' ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>مقفول بالعقوبة</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>مستقر</span>
                  </>
                )}
              </button>
            </div>

            {/* System Recovery Condition / Lock Status */}
            <div
              className={`mt-3 rounded-xl px-3 py-2 text-[11px] leading-relaxed border ${
                recoveryEligibility.allowed
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : recoveryEligibility.blockCode === 'penalty_lock' ||
                      recoveryEligibility.blockCode === 'burnout_lock'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {recoveryEligibility.allowed ? (
                <span>
                  الاستشفاء متاح — السبب: {recoveryEligibility.causeLabel}
                </span>
              ) : (
                <span>{recoveryEligibility.reason}</span>
              )}
            </div>

            {/* Stamina Bar (scaled by VIT maxStamina) */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <span className="text-slate-600 dark:text-slate-300">
                  سعة الطاقة / التركيز (VIT)
                </span>
                <span
                  className={`font-mono-num font-bold ${
                    staminaPct <= 30
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  dir="ltr"
                >
                  {player.stamina} / {mods.maxStamina} ({staminaPct}%)
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#0B0E17] overflow-hidden">
                <div
                  className={`relative h-full rounded-full hud-bar-shimmer transition-all duration-300 ${
                    staminaPct <= 30
                      ? 'bg-rose-500'
                      : 'bg-emerald-500 dark:bg-emerald-400'
                  }`}
                  style={{ width: `${staminaPct}%` }}
                />
              </div>
            </div>

            {/* Fatigue Meter (0-100% with graduated 60-84% & 85%+ zones) */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <span className="text-slate-600 dark:text-slate-300">
                  مؤشر الإرهاق (Fatigue)
                </span>
                <span
                  className={`font-mono-num font-bold ${
                    player.fatigue >= 85
                      ? 'text-rose-600 dark:text-rose-400'
                      : player.fatigue >= 60
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-sky-600 dark:text-sky-400'
                  }`}
                >
                  {player.fatigue}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#0B0E17] overflow-hidden">
                <div
                  className={`relative h-full rounded-full hud-bar-shimmer transition-all duration-300 ${
                    player.fatigue >= 85
                      ? 'bg-rose-500'
                      : player.fatigue >= 60
                        ? 'bg-amber-500'
                        : 'bg-sky-500'
                  }`}
                  style={{ width: `${player.fatigue}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                <span>{mods.fatigueZone.label}</span>
                <span>الدرع عند ≥ 85%</span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onSyncQuests}
              className="min-h-[44px] px-3 py-2 rounded-xl sys-accent-bg text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span>مزامنة المهام</span>
            </button>
            <button
              type="button"
              onClick={onOpenFocusTimer}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Timer className="w-4 h-4 shrink-0" />
              <span>جلسة تركيز</span>
            </button>
            <button
              type="button"
              data-sound="nav"
              onClick={() => onNavigate('system')}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#151C2F] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Bell className="w-4 h-4 shrink-0" />
              <span>التنبيهات</span>
            </button>
          </div>
        </section>
      </div>

      {/* Core Stats Panel + Active Boss / Quests */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Core Stats (STR, AGI, VIT, INT, PER) with live gameplay modifiers */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                الإحصائيات الأساسية وتأثيرها
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                كل سمة تعدّل حسابات الخبرة والضرر والوقت وكشف الأسرار فعلياً
              </p>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-bold font-mono-num whitespace-nowrap">
              نقاط متاحة: {player.statPoints}
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
            {statKeys.map((key) => {
              const meta = STAT_META[key];
              const value = player.stats[key];
              return (
                <div
                  key={key}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono-num text-xs font-extrabold sys-accent-text w-8"
                        dir="ltr"
                      >
                        {meta.code}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {meta.ar}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono-num sys-accent-text opacity-90 mt-0.5 leading-relaxed">
                      {statLiveBonuses[key]}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-lg font-extrabold font-mono-num text-slate-900 dark:text-white min-w-[2.25rem] text-center">
                      {value}
                    </span>
                    <button
                      type="button"
                      data-sound="stat"
                      disabled={player.statPoints <= 0}
                      onClick={() => onAllocateStat(key)}
                      aria-label={`زيادة ${meta.ar}`}
                      className={`min-h-[44px] min-w-[44px] rounded-xl sys-accent-soft hover:brightness-110 border disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center font-bold transition-all ${
                        player.statPoints > 0 ? 'hud-aura-pulse' : ''
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* System-Assigned Quests & Active Boss */}
        <div className="lg:col-span-7 space-y-5">
          <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  مهام النظام المسندة
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  يتطلب إتمام كل مهمة تقديم إثبات إنجاز موثق
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('quests')}
                className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold sys-accent-text hover:opacity-80 transition-opacity whitespace-nowrap"
              >
                عرض الكل
              </button>
            </div>

            {actionableQuests.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  أنجزت جميع المهام المسندة حالياً! اطلب مزامنة النظام لتوليد مهام جديدة.
                </p>
                <button
                  type="button"
                  onClick={onSyncQuests}
                  className="mt-3 min-h-[44px] px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold"
                >
                  مزامنة مهام النظام
                </button>
              </div>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800/80">
                {actionableQuests.map((q) => {
                  const dom = domains.find((d) => d.id === q.domainId);
                  const accent = dom
                    ? getDomainAccentClasses(dom.color)
                    : getDomainAccentClasses('cyan');
                  const breakdown = computeQuestExpBreakdown(
                    q,
                    player,
                    skills,
                    nowMs
                  );

                  return (
                    <div
                      key={q.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className={`font-semibold ${accent.text}`}>
                            {dom?.name ?? 'عام'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">رتبة {q.difficulty}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num text-amber-600 dark:text-amber-400 font-bold">
                            +{breakdown.finalExp} EXP
                          </span>
                          {q.isSecretQuest && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-violet-600 dark:text-violet-400 inline-flex items-center gap-1">
                                <Eye className="w-3 h-3" />
                                مهمة سرية
                              </span>
                            </>
                          )}
                          {q.isRecoveryQuest && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-rose-500">علاجية</span>
                            </>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">
                          {q.title}
                        </div>
                        {q.proof.status === 'rejected' && (
                          <div className="mt-1 text-xs text-rose-600 dark:text-rose-400 truncate">
                            إثبات مرفوض — أعد التقديم بدليل فعلي
                          </div>
                        )}
                      </div>

                      <div className="shrink-0">
                        {q.status === 'completed_unclaimed' &&
                        q.proof.status === 'verified' ? (
                          rewardsLocked ? (
                            <button
                              type="button"
                              onClick={() => onNavigate('quests')}
                              className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                            >
                              <Lock className="w-4 h-4" />
                              <span>مقفول بالعقوبة</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              data-sound="success"
                              onClick={() => onClaimQuest(q.id)}
                              className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <Sparkles className="w-4 h-4" />
                              <span>استلام المكافأة</span>
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenQuestProof(q)}
                            className={`w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                              q.proof.status === 'rejected'
                                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                : 'bg-slate-100 dark:bg-[#151C2F] hover:bg-sky-500 hover:text-white dark:hover:bg-sky-500 dark:hover:text-slate-950 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>تقديم الإثبات</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Active Boss Snapshot + Recent System Alerts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Swords className="w-4 h-4 text-rose-500" />
                  <span>الزعيم النشط</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('quests')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  الزنزانات
                </button>
              </div>

              {activeBoss ? (
                <div className="mt-4">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {activeBoss.name}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    رتبة {activeBoss.rank} · {activeBoss.deadlineLabel}
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-mono-num mb-1.5">
                      <span className="text-rose-600 dark:text-rose-400 font-bold">
                        Boss HP
                      </span>
                      <span className="text-slate-700 dark:text-slate-200" dir="ltr">
                        {activeBoss.currentHp} / {activeBoss.maxHp}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#0B0E17] overflow-hidden">
                      <div
                        className="relative h-full bg-rose-500 hud-bar-shimmer transition-all duration-300"
                        style={{
                          width: `${Math.round(
                            (activeBoss.currentHp / activeBoss.maxHp) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  لا توجد معركة زعيم نشطة حالياً. تخضع بوابات الزنزانات لجاهزية النظام.
                </p>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2.5">
                <span
                  className={`text-[11px] font-semibold truncate ${
                    summonEligibility.allowed
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                  title={summonEligibility.reason}
                >
                  {summonEligibility.allowed
                    ? 'النظام جاهز لفتح بوابة'
                    : summonEligibility.remainingMs > 0
                      ? `مقفل (${formatCountdownMs(summonEligibility.remainingMs)})`
                      : 'الاستدعاء مقفل حالياً'}
                </span>
                <button
                  type="button"
                  data-sound={summonEligibility.allowed ? 'primary' : 'warning'}
                  aria-disabled={!summonEligibility.allowed}
                  onClick={onSummonDungeon}
                  title={summonEligibility.reason}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    summonEligibility.allowed
                      ? 'bg-violet-600 hover:bg-violet-500 border-violet-500 text-white'
                      : 'bg-slate-100 dark:bg-[#151C2F] border-rose-500/35 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10'
                  }`}
                >
                  {summonEligibility.allowed ? (
                    <Swords className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  <span>استدعاء زنزانة</span>
                </button>
              </div>
            </section>

            <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-sky-500" />
                  <span>آخر أحداث النظام</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigate('system')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  السجل الكامل
                </button>
              </div>

              {recentAlerts.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  لم تُسجل أحداث بعد.
                </p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {recentAlerts.map((log) => (
                    <div
                      key={log.id}
                      className="text-xs border-b border-slate-100 dark:border-slate-800/70 pb-2 last:border-b-0 last:pb-0"
                    >
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {log.title}
                      </div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400 font-mono-num">
                        {formatArabicDateTime(log.timestamp)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Achievements (Visible & Hidden) + Clean Proof Streak */}
      <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>الإنجازات السرية وسلسلة الالتزام</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              تُفتح الإنجازات تلقائياً عند تحقق شروطها وتمنح نقاط تطوير إضافية
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono-num">
            <span className="text-amber-600 dark:text-amber-400 font-bold">
              المفتوحة: {unlockedCount} / {achievements.length}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
              سلسلة برهان نظيفة: {player.cleanProofStreak}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {achievements.map((ach) => {
            const isMasked = ach.hidden && !ach.unlocked;
            return (
              <div
                key={ach.id}
                className={`hud-card-interactive rounded-xl border p-3.5 flex flex-col justify-between gap-2 ${
                  ach.unlocked
                    ? 'bg-amber-500/10 border-amber-500/40 hud-glow-gold'
                    : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span
                      className={
                        ach.unlocked
                          ? 'text-amber-600 dark:text-amber-400'
                          : ach.hidden
                            ? 'text-violet-600 dark:text-violet-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {ach.unlocked
                        ? 'مكتسب'
                        : ach.hidden
                          ? 'إنجاز سري'
                          : 'قيد التقدم'}
                    </span>
                    <span className="font-mono-num text-slate-500 dark:text-slate-400">
                      {isMasked ? '???' : ach.rewardLabel}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">
                    {isMasked ? 'إنجاز سري محجوب' : ach.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isMasked
                      ? 'سيُكشف شرط هذا الإنجاز ومكافأته فور تحقيقه داخل النظام.'
                      : ach.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
