import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Eye,
  Ghost,
  KeyRound,
  Lock,
  MapPin,
  Paperclip,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Timer,
  Zap,
} from 'lucide-react';
import {
  CurseMistakeEntry,
  DifficultyRank,
  DomainItem,
  DungeonBoss,
  DungeonMilestone,
  PenaltyTask,
  PlayerProfile,
  ProofStatus,
  QuestItem,
  QuestStatus,
  QuestTab,
  RareDungeonItem,
  ShadowEchoState,
  SystemSkill,
} from '../types/system';
import {
  QUEST_SYNC_COOLDOWN_MS,
  STAT_META,
  computePlayerStatModifiers,
  computeQuestExpBreakdown,
  computeQuestMinFocusMinutes,
  evaluateDungeonSummonEligibility,
  formatCountdownMs,
  getDomainAccentClasses,
} from '../services/systemEngine';
import { formatDurationSecondsArabic } from '../services/rareDungeonEngine';
import { getActiveCursesForDomain } from '../services/curseLedgerEngine';
import { SystemProofSealCard } from './SystemProofSealCard';

interface QuestsDungeonsProps {
  player: PlayerProfile;
  domains: DomainItem[];
  quests: QuestItem[];
  penalties: PenaltyTask[];
  dungeons: DungeonBoss[];
  rareDungeons: RareDungeonItem[];
  skills: SystemSkill[];
  curseLedger: CurseMistakeEntry[];
  shadowEcho: ShadowEchoState;
  initialTab?: QuestTab;
  onSyncQuests: () => void;
  onSummonDungeon: () => void;
  onEnterRareDungeon: (rareDungeon: RareDungeonItem) => void;
  onOpenDungeonTrial: (boss: DungeonBoss) => void;
  onOpenQuestProof: (quest: QuestItem) => void;
  onOpenPenaltyProof: (penalty: PenaltyTask) => void;
  onOpenMilestoneProof: (boss: DungeonBoss, milestone: DungeonMilestone) => void;
  onStartFocusForQuest: (questId: string) => void;
  onClaimQuest: (questId: string) => void;
  onMarkQuestOverdue: (questId: string) => void;
  onRunEndOfDayCheck: () => void;
  onSimulateOverduePenalty: () => void;
  onClaimPenalty: (penaltyId: string) => void;
  onClaimBossReward: (bossId: string) => void;
}

const DIFFICULTIES: DifficultyRank[] = ['E', 'D', 'C', 'B', 'A', 'S'];

const STATUS_LABELS: Record<QuestStatus, string> = {
  pending: 'قيد التنفيذ',
  completed_unclaimed: 'إثبات معتمد — بانتظار الاستلام',
  claimed: 'مكتملة ومستلمة',
  overdue: 'متأخرة',
};

const PROOF_STATUS_LABELS: Record<ProofStatus, string> = {
  unsubmitted: 'بانتظار الإثبات',
  pending_review: 'قيد فحص النظام',
  verified: 'مختوم ومعتمد',
  rejected: 'إثبات مرفوض',
};

export function QuestsDungeons({
  player,
  domains,
  quests,
  penalties,
  dungeons,
  rareDungeons,
  skills,
  curseLedger,
  shadowEcho,
  initialTab = 'daily',
  onSyncQuests,
  onSummonDungeon,
  onEnterRareDungeon,
  onOpenDungeonTrial,
  onOpenQuestProof,
  onOpenPenaltyProof,
  onOpenMilestoneProof,
  onStartFocusForQuest,
  onClaimQuest,
  onMarkQuestOverdue,
  onRunEndOfDayCheck,
  onSimulateOverduePenalty,
  onClaimPenalty,
  onClaimBossReward,
}: QuestsDungeonsProps) {
  const [activeTab, setActiveTab] = useState<QuestTab>(
    initialTab === 'rare_dungeons' && rareDungeons.length === 0
      ? 'daily'
      : initialTab
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [summonAttemptNotice, setSummonAttemptNotice] = useState<string | null>(
    null
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (initialTab === 'rare_dungeons' && rareDungeons.length === 0) {
      setActiveTab('daily');
    } else {
      setActiveTab(initialTab);
    }
  }, [initialTab, rareDungeons.length]);

  useEffect(() => {
    if (activeTab === 'rare_dungeons' && rareDungeons.length === 0) {
      setActiveTab('daily');
    }
  }, [activeTab, rareDungeons.length]);

  const hasActivePenalties = penalties.some((p) => p.status !== 'resolved');
  const hasLiveTimers = Boolean(
    hasActivePenalties ||
      player.burnoutShieldUntil ||
      player.overdriveUntil ||
      player.dungeonCooldownUntil
  );
  useEffect(() => {
    if (!hasLiveTimers) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasLiveTimers]);

  const mods = computePlayerStatModifiers(player, skills, nowMs);
  const summonEligibility = evaluateDungeonSummonEligibility({
    player,
    domains,
    dungeons,
    penalties,
    skills,
    nowMs,
  });

  useEffect(() => {
    if (summonEligibility.allowed && summonAttemptNotice) {
      setSummonAttemptNotice(null);
    }
  }, [summonEligibility.allowed, summonAttemptNotice]);

  const handlePressSummon = () => {
    if (!summonEligibility.allowed) {
      const suffix =
        summonEligibility.remainingMs > 0
          ? ` (${formatCountdownMs(summonEligibility.remainingMs)})`
          : '';
      setSummonAttemptNotice(`${summonEligibility.reason}${suffix}`);
    } else {
      setSummonAttemptNotice(null);
    }
    onSummonDungeon();
  };

  const filteredQuests = useMemo(() => {
    return quests.filter((q) => {
      if (domainFilter !== 'all' && q.domainId !== domainFilter) return false;
      if (statusFilter !== 'all' && q.status !== statusFilter) return false;
      if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter)
        return false;
      if (searchQuery.trim()) {
        const needle = searchQuery.trim().toLowerCase();
        const matchesTitle = q.title.toLowerCase().includes(needle);
        const matchesDesc = q.description.toLowerCase().includes(needle);
        if (!matchesTitle && !matchesDesc) return false;
      }
      return true;
    });
  }, [quests, domainFilter, statusFilter, difficultyFilter, searchQuery]);

  const activePenaltyCount = penalties.filter((p) => p.status !== 'resolved').length;
  const rewardsLocked = activePenaltyCount > 0;
  const activeBossCount = dungeons.filter((d) => d.status !== 'cleared').length;
  const hasRareDungeons = rareDungeons.length > 0;
  const unlockedRareCount = rareDungeons.filter(
    (d) => d.status === 'unlocked'
  ).length;

  const lastSyncMs = player.lastQuestSyncAt
    ? new Date(player.lastQuestSyncAt).getTime()
    : 0;
  const msSinceSync = nowMs - lastSyncMs;
  const remainingCooldownMins = Math.max(
    0,
    Math.ceil((QUEST_SYNC_COOLDOWN_MS - msSinceSync) / 60000)
  );
  const pendingCount = quests.filter((q) => q.status !== 'claimed').length;

  return (
    <div className="space-y-5">
      {/* Segmented Sub-Navigation + System Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          className={`grid gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-[#111625] border border-slate-200 dark:border-slate-800 ${
            hasRareDungeons ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
          }`}
        >
          <button
            type="button"
            data-sound="nav"
            onClick={() => setActiveTab('daily')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap truncate border ${
              activeTab === 'daily'
                ? 'bg-white dark:bg-[#151C2F] sys-accent-text sys-accent-border shadow-sm'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            المهام ({quests.length})
          </button>
          <button
            type="button"
            data-sound="nav"
            onClick={() => setActiveTab('penalty')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap truncate ${
              activeTab === 'penalty'
                ? 'bg-white dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shadow-sm border border-rose-500/35'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            العقاب ({activePenaltyCount})
          </button>
          <button
            type="button"
            data-sound="nav"
            onClick={() => setActiveTab('dungeons')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap truncate ${
              activeTab === 'dungeons'
                ? 'bg-white dark:bg-[#151C2F] text-violet-600 dark:text-violet-400 shadow-sm border border-violet-500/35'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            الزنزانات ({activeBossCount})
          </button>
          {hasRareDungeons && (
            <button
              type="button"
              data-sound="nav"
              onClick={() => setActiveTab('rare_dungeons')}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap truncate flex items-center justify-center gap-1.5 ${
                activeTab === 'rare_dungeons'
                  ? 'bg-white dark:bg-[#151C2F] text-amber-600 dark:text-amber-300 shadow-sm border border-amber-500/50 hud-glow-gold'
                  : unlockedRareCount > 0
                    ? 'text-amber-700 dark:text-amber-300 border border-amber-500/30 bg-amber-500/10'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>الزنزانات النادرة ({rareDungeons.length})</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTab === 'daily' && (
            <>
              <button
                type="button"
                onClick={onRunEndOfDayCheck}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#111625] hover:bg-rose-500/10 border border-slate-200 dark:border-rose-500/30 text-slate-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>فحص نهاية اليوم</span>
              </button>
              <button
                type="button"
                onClick={onSyncQuests}
                className="min-h-[44px] px-4 py-2 rounded-xl sys-accent-bg text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" />
                <span>مزامنة وإعادة توليد المهام</span>
              </button>
            </>
          )}
          {activeTab === 'dungeons' && (
            <button
              type="button"
              data-sound={summonEligibility.allowed ? 'primary' : 'warning'}
              aria-disabled={!summonEligibility.allowed}
              onClick={handlePressSummon}
              title={summonEligibility.reason}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap border ${
                summonEligibility.allowed
                  ? 'bg-violet-600 hover:bg-violet-500 border-violet-500 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-[#151C2F] border-rose-500/35 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10'
              }`}
            >
              {summonEligibility.allowed ? (
                <>
                  <Swords className="w-4 h-4 shrink-0" />
                  <span>استدعاء زنزانة</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    استدعاء زنزانة
                    {summonEligibility.remainingMs > 0
                      ? ` (${formatCountdownMs(summonEligibility.remainingMs)})`
                      : ' (مقفل)'}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Burnout Shield Rest Lock Alert */}
      {mods.burnoutActive && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/10 dark:bg-rose-950/40 border border-rose-500/45 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-200"
        >
          <div className="flex items-center gap-2 font-bold">
            <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
            <span>
              درع الاحتراق (Burnout Shield) مفعّل: المهام الثقيلة (B/A/S) والزنزانات مغلقة مؤقتاً للراحة الإلزامية.
            </span>
          </div>
          <span
            className="font-mono-num font-extrabold text-rose-600 dark:text-rose-300 shrink-0"
            dir="ltr"
          >
            {formatCountdownMs(mods.burnoutRemainingMs)}
          </span>
        </div>
      )}

      {/* Global Reward Lock Alert when Penalty Zone is active */}
      {rewardsLocked && activeTab !== 'penalty' && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/10 dark:bg-rose-950/40 border border-rose-500/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-200"
        >
          <div className="flex items-center gap-2 font-bold">
            <Lock className="w-4 h-4 text-rose-500 shrink-0" />
            <span>
              استلام المكافآت والترقيات مقفول حالياً لوجود {activePenaltyCount} مهمة نشطة في منطقة العقاب.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('penalty')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap self-start sm:self-auto"
          >
            الانتقال لمنطقة العقاب
          </button>
        </div>
      )}

      {/* Active Stat & Overdrive Modifiers Bar */}
      {activeTab === 'daily' && (
        <div className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:sys-accent-border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-2">
            {mods.overdriveActive && (
              <span className="font-bold text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                يقظة قصوى (+35% EXP)
              </span>
            )}
            <span>
              INT +{Math.round(mods.intStudyExpBonus * 100)}% خبرة · AGI توفير -
              {Math.round(mods.agiTimeDiscountPct * 100)}% وقت · STR مهام ثقيلة +
              {Math.round(mods.strHeavyQuestBonus * 100)}%
            </span>
            {mods.fatigueZone.expPenaltyRate > 0 && (
              <span className="font-bold text-rose-600 dark:text-rose-400">
                · خصم إرهاق -{Math.round(mods.fatigueZone.expPenaltyRate * 100)}%
              </span>
            )}
          </div>
          {pendingCount > 0 && remainingCooldownMins > 0 && (
            <span className="font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
              تهدئة المزامنة: {remainingCooldownMins} د
            </span>
          )}
        </div>
      )}

      {/* TAB 1: DAILY QUESTS */}
      {activeTab === 'daily' && (
        <div className="space-y-4">
          {/* Search & Filters Bar */}
          <div className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في المهام..."
                className="w-full min-h-[44px] pr-10 pl-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value)}
              aria-label="تصفية حسب المجال"
              className="min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              <option value="all">كل المجالات</option>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="تصفية حسب الحالة"
              className="min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              <option value="all">كل الحالات</option>
              <option value="pending">قيد التنفيذ</option>
              <option value="completed_unclaimed">إثبات معتمد</option>
              <option value="claimed">مكتملة ومستلمة</option>
              <option value="overdue">متأخرة</option>
            </select>

            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              aria-label="تصفية حسب الصعوبة"
              className="min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              <option value="all">كل الرتب</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  رتبة {d}
                </option>
              ))}
            </select>
          </div>

          {/* Quests List */}
          {filteredQuests.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111625] border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                لا توجد مهام تطابق معايير البحث الحالية.
              </p>
              <button
                type="button"
                onClick={onSyncQuests}
                className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl sys-accent-bg text-xs font-bold"
              >
                طلب مزامنة مهام النظام
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredQuests.map((q) => {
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
                const minFocusReq = computeQuestMinFocusMinutes(
                  q.estimatedMinutes,
                  player.stats.agi
                );
                const isHeavyQuest =
                  q.difficulty === 'B' ||
                  q.difficulty === 'A' ||
                  q.difficulty === 'S';
                const blockedByBurnout =
                  mods.burnoutActive &&
                  isHeavyQuest &&
                  q.status !== 'claimed' &&
                  q.status !== 'completed_unclaimed';

                return (
                  <article
                    key={q.id}
                    className={`hud-card-interactive rounded-2xl bg-white dark:bg-[#111625] border p-5 flex flex-col justify-between gap-4 ${
                      q.status === 'overdue' || q.proof.status === 'rejected'
                        ? 'border-rose-500/45 hud-glow-crimson'
                        : q.isSecretQuest
                          ? 'border-violet-500/45 hud-glow-violet'
                          : q.status === 'completed_unclaimed'
                            ? 'border-amber-500/50 hud-glow-gold'
                            : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`font-bold ${accent.text}`}>
                            {dom?.name ?? 'مجال عام'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">رتبة {q.difficulty}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                                  q.status === 'overdue'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : q.status === 'completed_unclaimed'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : q.status === 'claimed'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'sys-accent-text'
                            }`}
                          >
                            {STATUS_LABELS[q.status]}
                          </span>
                          {q.isSecretQuest && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-extrabold text-violet-600 dark:text-violet-400 inline-flex items-center gap-1">
                                <Eye className="w-3.5 h-3.5" />
                                مهمة سرية
                              </span>
                            </>
                          )}
                          {q.isRecoveryQuest && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-extrabold text-rose-500">
                                مهمة علاجية
                              </span>
                            </>
                          )}
                        </div>

                        <span
                          className={`font-bold ${
                            q.proof.status === 'verified'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : q.proof.status === 'rejected'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {PROOF_STATUS_LABELS[q.proof.status]}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-extrabold text-slate-900 dark:text-white">
                        {q.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {q.description}
                      </p>
                      <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                        {q.systemGeneratedReason}
                      </p>

                      {q.proof.seal ? (
                        <div className="mt-3 space-y-2">
                          <SystemProofSealCard seal={q.proof.seal} compact />
                          {q.proof.status === 'verified' && q.proof.summaryText && (
                            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed px-1">
                              {q.proof.summaryText}
                            </p>
                          )}
                          {q.proof.status === 'verified' && q.proof.attachment && (
                            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 px-1">
                              {q.proof.attachment.previewDataUrl ? (
                                <img
                                  src={q.proof.attachment.previewDataUrl}
                                  alt={q.proof.attachment.name}
                                  className="w-10 h-10 rounded-lg object-cover border border-emerald-500/30 shrink-0"
                                />
                              ) : (
                                <Paperclip className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate">{q.proof.attachment.name}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <>
                          {q.proof.status === 'rejected' && q.proof.rejectionReason && (
                            <div className="mt-3 rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                              <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                              <span>{q.proof.rejectionReason}</span>
                            </div>
                          )}

                          {q.proof.status === 'verified' && (
                            <div className="mt-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2 text-xs">
                              <div className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                                <ShieldCheck className="w-4 h-4 shrink-0" />
                                <span>إثبات معتمد من النظام</span>
                              </div>
                              {q.proof.summaryText && (
                                <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                                  {q.proof.summaryText}
                                </p>
                              )}
                              {q.proof.attachment && (
                                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                  {q.proof.attachment.previewDataUrl ? (
                                    <img
                                      src={q.proof.attachment.previewDataUrl}
                                      alt={q.proof.attachment.name}
                                      className="w-10 h-10 rounded-lg object-cover border border-emerald-500/30 shrink-0"
                                    />
                                  ) : (
                                    <Paperclip className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span className="truncate">{q.proof.attachment.name}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          +{breakdown.finalExp} EXP
                          {q.bonusStatPoints ? ` · +${q.bonusStatPoints} نقطة تطوير` : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{STAT_META[q.statTarget].code}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          تركيز {q.focusMinutesLogged}/{minFocusReq} د
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(q.status === 'pending' || q.status === 'overdue') &&
                          (blockedByBurnout ? (
                            <span className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5" />
                              <span>مقفولة بدرع الاحتراق</span>
                            </span>
                          ) : (
                            <>
                              {q.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => onMarkQuestOverdue(q.id)}
                                  className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors whitespace-nowrap"
                                >
                                  تأخير
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onStartFocusForQuest(q.id)}
                                aria-label="بدء جلسة تركيز للمهمة"
                                className="min-h-[44px] px-3 py-2 rounded-xl bg-violet-600/15 hover:bg-violet-600 text-violet-700 dark:text-violet-300 hover:text-white border border-violet-500/30 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
                              >
                                <Timer className="w-4 h-4" />
                                <span>مؤقت</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenQuestProof(q)}
                                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                                  q.proof.status === 'rejected' || q.status === 'overdue'
                                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                    : 'sys-accent-bg'
                                }`}
                              >
                                <ShieldCheck className="w-4 h-4" />
                                <span>
                                  {q.proof.status === 'rejected'
                                    ? 'إعادة الإثبات'
                                    : 'تقديم الإثبات'}
                                </span>
                              </button>
                            </>
                          ))}

                        {q.status === 'completed_unclaimed' &&
                          q.proof.status === 'verified' &&
                          (rewardsLocked ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab('penalty')}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Lock className="w-4 h-4" />
                              <span>مقفول — أنهِ العقوبة</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              data-sound="success"
                              onClick={() => onClaimQuest(q.id)}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <Sparkles className="w-4 h-4" />
                              <span>استلام +{breakdown.finalExp} EXP</span>
                            </button>
                          ))}

                        {q.status === 'claimed' && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            <Check className="w-4 h-4" />
                            <span>تم الاستلام</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PENALTY ZONE (100% System-Imposed with Countdown + Lock) */}
      {activeTab === 'penalty' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-rose-500/10 dark:bg-rose-950/35 border border-rose-500/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                  منطقة العقاب الإلزامية // Penalty Zone
                </h2>
                <p className="mt-1 text-xs text-rose-700/90 dark:text-rose-200/85">
                  يفرض النظام العقوبات تلقائياً عند تفويت المهام أو فشل التحقق، وتُقفل المكافآت والترقيات حتى إنهاء العقوبة بإثبات موثق قبل انتهاء العد التنازلي.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={onSimulateOverduePenalty}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap transition-colors"
              >
                اختبار فرض عقوبة تأخير
              </button>
            </div>
          </div>

          {penalties.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-8 text-center">
              <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                سجلك نظيف تماماً — لا توجد مهام عقاب نشطة، وجميع المكافآت مفتوحة.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {penalties.map((p) => {
                const remainingMs = Math.max(
                  0,
                  new Date(p.deadlineAt).getTime() - nowMs
                );
                const countdown = formatCountdownMs(remainingMs);
                const expired = remainingMs === 0 && p.status !== 'resolved';

                return (
                  <article
                    key={p.id}
                    className={`hud-card-interactive rounded-2xl bg-white dark:bg-[#111625] border p-5 flex flex-col justify-between gap-4 ${
                      p.status === 'resolved'
                        ? 'border-slate-200 dark:border-slate-800 opacity-75'
                        : 'border-rose-500/45 hud-glow-crimson'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-rose-600 dark:text-rose-400">
                          {p.severity === 'critical' ? 'عقوبة إلزامية حرجة' : 'عقوبة نظامية'}
                        </span>
                        {p.status !== 'resolved' ? (
                          <span
                            className="font-mono-num font-extrabold text-rose-600 dark:text-rose-400 flex items-center gap-1"
                            dir="ltr"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            {expired ? '00:00:00 (متأخر)' : countdown}
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            منتهية
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-base font-extrabold text-slate-900 dark:text-white">
                        {p.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {p.reason}
                      </p>
                      {p.proof.seal ? (
                        <div className="mt-3">
                          <SystemProofSealCard seal={p.proof.seal} compact />
                        </div>
                      ) : (
                        p.proof.status === 'rejected' &&
                        p.proof.rejectionReason && (
                          <div className="mt-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 p-2.5 text-xs text-rose-700 dark:text-rose-300">
                            {p.proof.rejectionReason}
                          </div>
                        )
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                      <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                        +{p.expReward} EXP · -{p.fatigueReduction}% إرهاق
                      </div>
                      {p.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => onOpenPenaltyProof(p)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>تقديم إثبات العقوبة</span>
                        </button>
                      )}
                      {p.status === 'completed_unclaimed' &&
                        p.proof.status === 'verified' && (
                          <button
                            type="button"
                            onClick={() => onClaimPenalty(p.id)}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold whitespace-nowrap transition-colors"
                          >
                            فك القفل والاستشفاء
                          </button>
                        )}
                      {p.status === 'resolved' && (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          تم تجاوز العقوبة
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DUNGEONS & BOSSES */}
      {activeTab === 'dungeons' && (
        <div className="space-y-4">
          {/* System Gate Readiness & Lock Governance Panel */}
          <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {summonEligibility.allowed ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    بوابة استدعاء الزنزانة (خاضعة لموافقة النظام)
                  </h2>
                </div>
                <p
                  className={`mt-1 text-xs leading-relaxed ${
                    summonEligibility.allowed
                      ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                      : 'text-rose-700 dark:text-rose-300 font-semibold'
                  }`}
                >
                  {summonEligibility.reason}
                  {summonEligibility.remainingMs > 0 && (
                    <span className="font-mono-num mr-1.5" dir="ltr">
                      ({formatCountdownMs(summonEligibility.remainingMs)})
                    </span>
                  )}
                </p>
              </div>

              <button
                type="button"
                data-sound={summonEligibility.allowed ? 'primary' : 'warning'}
                aria-disabled={!summonEligibility.allowed}
                onClick={handlePressSummon}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border transition-all ${
                  summonEligibility.allowed
                    ? 'bg-violet-600 hover:bg-violet-500 border-violet-500 text-white'
                    : 'bg-rose-500/10 border-rose-500/35 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20'
                }`}
              >
                {summonEligibility.allowed ? (
                  <>
                    <Swords className="w-4 h-4" />
                    <span>استدعاء زنزانة</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>استدعاء زنزانة (مقفل)</span>
                  </>
                )}
              </button>
            </div>

            {summonAttemptNotice && !summonEligibility.allowed && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/10 border border-rose-500/40 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertOctagon className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                <div>
                  <span className="font-extrabold">تم رفض الاستدعاء وتسجيل المحاولة في سجل النظام: </span>
                  <span>{summonAttemptNotice}</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {summonEligibility.checklist.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${
                    item.met
                      ? 'bg-emerald-500/5 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/5 border-rose-500/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-semibold truncate">
                    {item.met ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="font-mono-num font-bold shrink-0" dir="ltr">
                    {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {dungeons.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111625] border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                لا توجد زنزانات أو زعماء حالياً. عند استيفاء شروط النظام أعلاه يمكنك فتح بوابة جديدة.
              </p>
              <button
                type="button"
                data-sound={summonEligibility.allowed ? 'primary' : 'warning'}
                aria-disabled={!summonEligibility.allowed}
                onClick={handlePressSummon}
                className={`mt-4 min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
                  summonEligibility.allowed
                    ? 'bg-violet-600 hover:bg-violet-500 border-violet-500 text-white'
                    : 'bg-slate-100 dark:bg-[#151C2F] border-rose-500/35 text-rose-600 dark:text-rose-300'
                }`}
              >
                {summonEligibility.allowed ? (
                  <Swords className="w-4 h-4" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                <span>استدعاء زنزانة</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {dungeons.map((boss) => {
                const dom = domains.find((d) => d.id === boss.domainId);
                const hpPct =
                  boss.maxHp > 0
                    ? Math.max(0, Math.round((boss.currentHp / boss.maxHp) * 100))
                    : 0;
                const bossCurses = getActiveCursesForDomain(
                  curseLedger,
                  boss.domainId
                );
                const trialShadow = shadowEcho.dungeons[`trial:${boss.domainId}`];
                const clearShadow = shadowEcho.dungeons[`boss:${boss.domainId}`];

                return (
                  <article
                    key={boss.id}
                    className={`hud-card-interactive rounded-2xl bg-white dark:bg-[#111625] border p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                      boss.status === 'defeated_unclaimed'
                        ? 'border-amber-500/50 hud-glow-gold'
                        : boss.status === 'cleared'
                          ? 'border-emerald-500/35 opacity-85'
                          : 'border-violet-500/35 hud-glow-violet'
                    }`}
                  >
                    <div>
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-bold text-violet-600 dark:text-violet-400">
                            رتبة {boss.rank}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{dom?.name ?? 'تحدي شامل'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{boss.deadlineLabel}</span>
                        </div>
                        <h3 className="mt-1.5 text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                          <Swords className="w-5 h-5 text-rose-500 shrink-0" />
                          <span>{boss.name}</span>
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          {boss.subtitle}
                        </p>
                      </div>

                      {/* Pre-run Curse Ledger Warning & Shadow Echo Strip */}
                      {(bossCurses.length > 0 || trialShadow || clearShadow) && (
                        <div className="mt-3 space-y-1.5 text-[11px]">
                          {bossCurses.length > 0 && (
                            <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-3 py-2 text-rose-700 dark:text-rose-300 flex items-center gap-1.5 font-semibold">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                              <span>
                                تنبيه الأخطاء الملعونة: {bossCurses.length} أخطاء نشطة في {dom?.name ?? 'هذا المجال'} — اشتبك لتحريرها!
                              </span>
                            </div>
                          )}
                          {(trialShadow || clearShadow) && (
                            <div className="rounded-xl bg-violet-500/10 border border-violet-500/30 px-3 py-2 text-violet-700 dark:text-violet-300 flex items-center justify-between gap-2 font-mono-num">
                              <span className="font-bold flex items-center gap-1.5">
                                <Ghost className="w-3.5 h-3.5 shrink-0" />
                                <span>الشبح السابق</span>
                              </span>
                              <span>
                                {trialShadow
                                  ? `معركة ${trialShadow.bestScorePct ?? 0}% (${trialShadow.fastestClearSeconds} ث)`
                                  : `تطهير ${clearShadow?.fastestClearSeconds ?? 0} ث`}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Boss HP Bar */}
                      <div className="mt-4 rounded-xl bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3.5">
                        <div className="flex items-center justify-between text-xs font-bold mb-2">
                          <span className="text-rose-600 dark:text-rose-400">
                            صحة الزعيم (Boss HP)
                          </span>
                          <span className="font-mono-num text-slate-900 dark:text-white" dir="ltr">
                            {boss.currentHp} / {boss.maxHp} ({hpPct}%)
                          </span>
                        </div>
                        <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="relative h-full bg-rose-500 hud-bar-shimmer transition-all duration-300"
                            style={{ width: `${hpPct}%` }}
                          />
                        </div>
                      </div>

                      {/* Milestones */}
                      <div className="mt-4 space-y-2">
                        <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          مراحل الاختراق (القوة STR +{Math.round((mods.strBossDamageMultiplier - 1) * 100)}% ضرر):
                        </div>
                        {boss.milestones.map((ms) => {
                          const effectiveDmg = Math.round(
                            ms.damage * mods.effectiveBossDamageMultiplier
                          );
                          return (
                            <div key={ms.id} className="space-y-1.5">
                              <button
                                type="button"
                                disabled={
                                  ms.completed ||
                                  boss.status === 'cleared' ||
                                  mods.burnoutActive
                                }
                                onClick={() => onOpenMilestoneProof(boss, ms)}
                                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-right text-xs font-semibold flex items-center justify-between gap-3 transition-colors ${
                                  ms.completed
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                                    : mods.burnoutActive
                                      ? 'bg-slate-100 dark:bg-[#0B0E17] border-rose-500/25 text-slate-400 cursor-not-allowed'
                                      : 'bg-slate-50 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-violet-500/50'
                                }`}
                              >
                                <div className="min-w-0 text-right">
                                  <div className="flex items-center gap-2">
                                    <CheckCircle2
                                      className={`w-4 h-4 shrink-0 ${
                                        ms.completed
                                          ? 'text-emerald-500'
                                          : 'text-slate-400'
                                      }`}
                                    />
                                    <span className={ms.completed ? 'line-through' : ''}>
                                      {ms.title}
                                    </span>
                                  </div>
                                  {ms.proofNote && (
                                    <div className="mt-1 text-[11px] opacity-80 truncate">
                                      إثبات موثق: {ms.proofNote}
                                    </div>
                                  )}
                                </div>
                                <span className="font-mono-num text-rose-500 shrink-0" dir="ltr">
                                  -{effectiveDmg} HP
                                </span>
                              </button>
                              {ms.proof?.seal && (
                                <SystemProofSealCard seal={ms.proof.seal} compact />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-mono-num text-amber-600 dark:text-amber-400 font-bold">
                        المكافأة: +{boss.expReward} EXP · +{boss.statPointsReward} نقاط تطوير · +{boss.skillPointsReward} مهارة
                      </div>

                      {boss.status === 'active' && (
                        <button
                          type="button"
                          disabled={mods.burnoutActive}
                          data-sound="primary"
                          onClick={() => onOpenDungeonTrial(boss)}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                            mods.burnoutActive
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                              : 'bg-violet-600 hover:bg-violet-500 text-white'
                          }`}
                        >
                          <Swords className="w-4 h-4" />
                          <span>خوض معركة أسئلة البوابة</span>
                        </button>
                      )}

                      {boss.status === 'defeated_unclaimed' &&
                        (rewardsLocked ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab('penalty')}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Lock className="w-4 h-4" />
                            <span>مقفول بالعقوبة</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onClaimBossReward(boss.id)}
                            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>استلام غنائم الزعيم</span>
                          </button>
                        ))}

                      {boss.status === 'cleared' && (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          تم تطهير الزنزانة بنجاح
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: RARE DUNGEONS (HIDDEN COMPLETELY UNTIL KEY DROPS) */}
      {activeTab === 'rare_dungeons' && hasRareDungeons && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/45 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hud-glow-gold">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-amber-700 dark:text-amber-300">
                  قسم الزنزانات النادرة (المفتوحة بالمفاتيح السرية)
                </h2>
                <p className="mt-1 text-xs text-amber-800/90 dark:text-amber-200/85 leading-relaxed">
                  بوابات عالية الصعوبة بمؤقت تنازلي وأسئلة نخبوية متعددة. الفشل أو انتهاء الوقت لا يفرض أي عقوبة أو خصم — يمكنك إعادة الدخول بحرية حتى إتمامها.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {rareDungeons.map((rd) => {
              const isCleared = rd.status === 'cleared';
              const rareCurses = getActiveCursesForDomain(
                curseLedger,
                rd.questions[0]?.domainId
              );
              const rareShadow = shadowEcho.dungeons[`rare:${rd.templateId}`];
              return (
                <article
                  key={rd.id}
                  className={`hud-card-interactive rounded-2xl bg-white dark:bg-[#111625] border p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                    isCleared
                      ? 'border-emerald-500/45 opacity-90'
                      : 'border-amber-500/55 hud-glow-gold'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-amber-600 dark:text-amber-300 inline-flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {rd.keyName} ({rd.keyRarity})
                        </span>
                      </span>
                      <span
                        className={`font-mono-num font-extrabold px-2.5 py-0.5 rounded-lg border ${
                          isCleared
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-600 dark:text-emerald-300'
                            : 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {isCleared ? 'مطهّرة ✓' : `رتبة ${rd.rank}`}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                        <Crown
                          className={`w-5 h-5 shrink-0 ${
                            isCleared ? 'text-emerald-500' : 'text-amber-500'
                          }`}
                        />
                        <span>{rd.dungeonName}</span>
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {rd.subtitle}
                      </p>
                    </div>

                    {(rareCurses.length > 0 || rareShadow) && (
                      <div className="space-y-1.5 text-[11px]">
                        {rareCurses.length > 0 && (
                          <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-3 py-2 text-rose-700 dark:text-rose-300 flex items-center gap-1.5 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                            <span>
                              تنبيه الأخطاء الملعونة: {rareCurses.length} أخطاء نشطة قد تتكرر أسئلتها بالداخل.
                            </span>
                          </div>
                        )}
                        {rareShadow && (
                          <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-3 py-2 text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2 font-mono-num">
                            <span className="font-bold flex items-center gap-1.5">
                              <Ghost className="w-3.5 h-3.5 shrink-0" />
                              <span>الشبح السابق</span>
                            </span>
                            <span>
                              {rareShadow.bestScorePct ?? 0}% في{' '}
                              {formatDurationSecondsArabic(rareShadow.fastestClearSeconds)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">رمز المفتاح:</span>
                        <span className="font-mono-num font-bold text-slate-800 dark:text-slate-200" dir="ltr">
                          {rd.keyCode}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">مصدر المفتاح:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[65%]">
                          {rd.sourceQuestTitle}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 shrink-0">
                          <MapPin className="w-3.5 h-3.5 text-rose-500" />
                          <span>الموقع:</span>
                        </span>
                        <span className="font-bold sys-accent-text text-left">
                          {rd.locationInApp}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-slate-600 dark:text-slate-300">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#151C2F]">
                        {rd.questions.length} أسئلة صعبة
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#151C2F]">
                        المدة: {formatDurationSecondsArabic(rd.timeLimitSeconds)}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#151C2F]">
                        النجاح ≥ {rd.passThresholdPct}%
                      </span>
                      {rd.attemptsCount > 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#151C2F]">
                          المحاولات: {rd.attemptsCount} (أفضل: {rd.bestScorePct}%)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-mono-num text-amber-600 dark:text-amber-400 font-bold">
                      +{rd.reward.exp} EXP · {rd.reward.bonusLabel}
                    </div>

                    {isCleared ? (
                      <div className="inline-flex items-center gap-2 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          تم إنهاء الزنزانة
                          {rd.clearDurationSeconds
                            ? ` (${formatDurationSecondsArabic(rd.clearDurationSeconds)})`
                            : ''}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-sound="primary"
                        onClick={() => onEnterRareDungeon(rd)}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl sys-accent-bg text-xs font-extrabold flex items-center gap-2 whitespace-nowrap"
                      >
                        <Compass className="w-4 h-4" />
                        <span>
                          {rd.attemptsCount > 0
                            ? 'إعادة دخول الزنزانة'
                            : 'دخول الزنزانة النادرة'}
                        </span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
