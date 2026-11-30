import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Ghost,
  Pause,
  Play,
  RotateCcw,
  Swords,
  Timer,
  X,
} from 'lucide-react';
import {
  DomainItem,
  DungeonBoss,
  PenaltyTask,
  PlayerProfile,
  QuestItem,
  ShadowEchoState,
  SystemSkill,
} from '../types/system';
import {
  computePlayerStatModifiers,
  computeQuestMinFocusMinutes,
  formatCountdownMs,
} from '../services/systemEngine';
import { playSystemSound } from '../services/soundEffects';

interface FocusTimerModalProps {
  open: boolean;
  player: PlayerProfile;
  skills: SystemSkill[];
  domains: DomainItem[];
  quests: QuestItem[];
  penalties: PenaltyTask[];
  dungeons: DungeonBoss[];
  shadowEcho?: ShadowEchoState;
  preselectedQuestId?: string | null;
  preselectedPenaltyId?: string | null;
  onClose: () => void;
  onCompleteSession: (payload: {
    minutes: number;
    domainId: string;
    questId: string | null;
    penaltyId: string | null;
    bossId: string | null;
  }) => void;
}

const PRESET_MINUTES = [15, 25, 45, 60];

export function FocusTimerModal({
  open,
  player,
  skills,
  domains,
  quests,
  penalties,
  dungeons,
  shadowEcho,
  preselectedQuestId,
  preselectedPenaltyId,
  onClose,
  onCompleteSession,
}: FocusTimerModalProps) {
  const mods = computePlayerStatModifiers(player, skills);
  const activeDungeons = dungeons.filter((d) => d.status === 'active');
  const activeQuests = quests.filter(
    (q) => q.status === 'pending' || q.status === 'overdue'
  );
  const activePenalties = penalties.filter((p) => p.status === 'active');

  const [selectedMinutes, setSelectedMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [domainId, setDomainId] = useState(domains[0]?.id ?? '');
  const [linkedQuestId, setLinkedQuestId] = useState<string>('');
  const [linkedPenaltyId, setLinkedPenaltyId] = useState<string>('');
  const [bossId, setBossId] = useState<string>('');
  const [minSessionError, setMinSessionError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMinSessionError(null);
    if (preselectedQuestId) {
      const q = quests.find((item) => item.id === preselectedQuestId);
      setLinkedQuestId(preselectedQuestId);
      setLinkedPenaltyId('');
      if (q) {
        setDomainId(q.domainId);
        const mins = Math.max(15, Math.min(60, q.estimatedMinutes));
        setSelectedMinutes(mins);
        setSecondsLeft(mins * 60);
      }
    } else if (preselectedPenaltyId) {
      setLinkedPenaltyId(preselectedPenaltyId);
      setLinkedQuestId('');
    } else {
      setDomainId((prev) =>
        domains.some((d) => d.id === prev) ? prev : (domains[0]?.id ?? '')
      );
    }
    setBossId((prev) =>
      activeDungeons.some((b) => b.id === prev) ? prev : ''
    );
  }, [
    open,
    preselectedQuestId,
    preselectedPenaltyId,
    domains,
    quests,
    activeDungeons,
  ]);

  useEffect(() => {
    if (!open || !running) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, running]);

  if (!open) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const totalSeconds = selectedMinutes * 60;
  const elapsedSeconds = totalSeconds - secondsLeft;
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const progressPct =
    totalSeconds > 0
      ? Math.min(100, Math.round((elapsedSeconds / totalSeconds) * 100))
      : 0;

  const handleSelectPreset = (m: number) => {
    setRunning(false);
    setMinSessionError(null);
    setSelectedMinutes(m);
    setSecondsLeft(m * 60);
  };

  const handleFinishSession = () => {
    // Enforce minimum real elapsed focus (at least 5 minutes OR full timer completed)
    if (secondsLeft > 0 && elapsedMinutes < 5) {
      playSystemSound('warning');
      setMinSessionError(
        `لا يعتمد النظام جلسة تركيز بأقل من 5 دقائق فعلية (المنقضي حالياً: ${elapsedMinutes} دقيقة). واصل المؤقت لتسجيل الإثبات.`
      );
      return;
    }

    const creditedMinutes = secondsLeft === 0 ? selectedMinutes : elapsedMinutes;
    setRunning(false);
    setMinSessionError(null);
    onCompleteSession({
      minutes: creditedMinutes,
      domainId,
      questId: linkedQuestId || null,
      penaltyId: linkedPenaltyId || null,
      bossId: bossId || null,
    });
    setSecondsLeft(selectedMinutes * 60);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm hud-scanline-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-modal-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:sys-accent-border p-6 shadow-2xl hud-glow-accent max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl sys-accent-soft border flex items-center justify-center">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="focus-modal-title"
                className="text-lg font-extrabold text-slate-900 dark:text-white"
              >
                جلسة تركيز موثقة
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تُسجل كإثبات فعلي للمهمة أو هجوم مباشر على الزعيم
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              onClose();
            }}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Preset Duration Buttons */}
        <div className="mt-5 grid grid-cols-4 gap-2">
          {PRESET_MINUTES.map((m) => (
            <button
              key={m}
              type="button"
              data-sound="toggle"
              onClick={() => handleSelectPreset(m)}
              className={`min-h-[42px] rounded-xl text-xs font-bold font-mono-num border transition-colors ${
                selectedMinutes === m
                  ? 'sys-accent-soft'
                  : 'bg-slate-100 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              {m} د
            </button>
          ))}
        </div>

        {/* Countdown Display */}
        <div className="mt-5 rounded-2xl bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-6 text-center">
          <div
            className="text-5xl font-extrabold font-mono-num tracking-tight text-slate-900 dark:sys-accent-text"
            dir="ltr"
          >
            {formattedTime}
          </div>
          <div className="mt-3 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full sys-accent-fill transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            المنقضي: {elapsedMinutes} د ({progressPct}%)
          </div>
        </div>

        {mods.burnoutActive && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-rose-500/10 border border-rose-500/40 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
            <span>
              درع الاحتراق مفعّل ({formatCountdownMs(mods.burnoutRemainingMs)}). تم تعليق مهاجمة الزعماء والجلسات الثقيلة حتى انتهاء الراحة الإلزامية.
            </span>
          </div>
        )}

        {shadowEcho?.focus[domainId] && (
          <div className="mt-4 rounded-xl bg-violet-500/10 border border-violet-500/35 p-3 flex items-center justify-between gap-2 text-xs text-violet-800 dark:text-violet-200">
            <span className="font-bold flex items-center gap-1.5">
              <Ghost className="w-4 h-4 text-violet-500 shrink-0" />
              <span>شبح التركيز ({shadowEcho.focus[domainId].domainName})</span>
            </span>
            <span className="font-mono-num font-extrabold shrink-0">
              أطول جلسة: {shadowEcho.focus[domainId].longestSessionMinutes} د · تتابع {shadowEcho.focus[domainId].bestConsecutiveStreak}
            </span>
          </div>
        )}

        {!mods.burnoutActive && player.consecutiveFocusSessions >= 1 && (
          <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/35 p-3 text-xs text-amber-800 dark:text-amber-300">
            جلسات متتالية بدون راحة: <span className="font-mono-num font-bold">{player.consecutiveFocusSessions}</span> — مواصلة التركيز دون استشفاء تسرّع ارتفاع الإرهاق ({player.fatigue}%).
          </div>
        )}

        {minSessionError && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-rose-500/10 border border-rose-500/40 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
            <span>{minSessionError}</span>
          </div>
        )}

        {/* Linked Quest / Domain / Boss Selectors */}
        <div className="mt-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              ربط بمهمة يومية (الرشاقة AGI تقلص حد الدقائق المطلوب)
            </label>
            <select
              value={linkedQuestId}
              onChange={(e) => {
                const qid = e.target.value;
                setLinkedQuestId(qid);
                if (qid) {
                  setLinkedPenaltyId('');
                  const q = quests.find((item) => item.id === qid);
                  if (q) setDomainId(q.domainId);
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              <option value="">بدون مهمة محددة</option>
              {activeQuests.map((q) => {
                const minReq = computeQuestMinFocusMinutes(
                  q.estimatedMinutes,
                  player.stats.agi
                );
                return (
                  <option key={q.id} value={q.id}>
                    {q.title} ({q.focusMinutesLogged}/{minReq} د)
                  </option>
                );
              })}
            </select>
          </div>

          {activePenalties.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-rose-600 dark:text-rose-400 mb-1">
                أو ربط بمهمة عقاب
              </label>
              <select
                value={linkedPenaltyId}
                onChange={(e) => {
                  setLinkedPenaltyId(e.target.value);
                  if (e.target.value) setLinkedQuestId('');
                }}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                <option value="">لا يوجد</option>
                {activePenalties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              المجال المرتبط
            </label>
            <select
              value={domainId}
              onChange={(e) => setDomainId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            >
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {activeDungeons.length > 0 && !mods.burnoutActive && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                توجيه ضرر لزعيم (القوة STR +{Math.round((mods.strBossDamageMultiplier - 1) * 100)}% ضرر)
              </label>
              <select
                value={bossId}
                onChange={(e) => setBossId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              >
                <option value="">جلسة تركيز عامة (بدون زعيم)</option>
                {activeDungeons.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (HP: {b.currentHp}/{b.maxHp})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Action Controls */}
        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-sound="toggle"
            onClick={() => {
              setMinSessionError(null);
              setRunning((r) => !r);
            }}
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl sys-accent-bg font-bold text-sm flex items-center justify-center gap-2 transition-all whitespace-nowrap"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{running ? 'إيقاف مؤقت' : 'بدء المؤقت'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setMinSessionError(null);
              setSecondsLeft(selectedMinutes * 60);
            }}
            aria-label="إعادة ضبط المؤقت"
            className="min-h-[48px] min-w-[48px] px-3 rounded-xl bg-slate-100 dark:bg-[#151C2F] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleFinishSession}
            className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {bossId ? <Swords className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{secondsLeft === 0 ? 'اعتماد الجلسة' : 'إنهاء وتسجيل'}</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
