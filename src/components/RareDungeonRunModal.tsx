import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Clock,
  Flame,
  Ghost,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  Swords,
  X,
} from 'lucide-react';
import {
  CurseMistakeEntry,
  DungeonShadowRecord,
  RareDungeonItem,
} from '../types/system';
import { getActiveCursesForDomain } from '../services/curseLedgerEngine';

interface RareDungeonRunModalProps {
  dungeon: RareDungeonItem | null;
  curseLedger?: CurseMistakeEntry[];
  shadowRecord?: DungeonShadowRecord;
  onClose: () => void;
  onAttemptFailed: (payload: {
    dungeonId: string;
    scorePct: number;
    correctCount: number;
    totalQuestions: number;
    timedOut: boolean;
    answers: Record<string, number>;
  }) => void;
  onClearSuccess: (payload: {
    dungeonId: string;
    scorePct: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    answers: Record<string, number>;
  }) => void;
}

export function RareDungeonRunModal({
  dungeon,
  curseLedger = [],
  shadowRecord,
  onClose,
  onAttemptFailed,
  onClearSuccess,
}: RareDungeonRunModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(270);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [failedSummary, setFailedSummary] = useState<{
    scorePct: number;
    correctCount: number;
    totalQuestions: number;
    timedOut: boolean;
  } | null>(null);

  useEffect(() => {
    if (!dungeon) return;
    setCurrentIndex(0);
    setAnswers({});
    setSecondsLeft(dungeon.timeLimitSeconds);
    setSubmitNotice(null);
    setFailedSummary(null);
  }, [dungeon]);

  const isRunning = Boolean(dungeon && !failedSummary);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const evaluateRun = (timedOut = false) => {
    if (!dungeon) return;
    const total = Math.max(1, dungeon.questions.length);

    if (!timedOut) {
      const firstUnanswered = dungeon.questions.findIndex(
        (q) => answers[q.id] === undefined
      );
      if (firstUnanswered >= 0) {
        setSubmitNotice(
          'أجب عن جميع أسئلة الزنزانة أولاً قبل حسم المعركة النهائية.'
        );
        setCurrentIndex(firstUnanswered);
        return;
      }
    }

    let correctCount = 0;
    for (const q of dungeon.questions) {
      if (answers[q.id] === q.correctIndex) {
        correctCount += 1;
      }
    }

    const scorePct = Math.round((correctCount / total) * 100);
    const durationSeconds = Math.max(
      1,
      dungeon.timeLimitSeconds - secondsLeft
    );

    if (scorePct >= dungeon.passThresholdPct) {
      onClearSuccess({
        dungeonId: dungeon.id,
        scorePct,
        correctCount,
        totalQuestions: total,
        durationSeconds,
        answers,
      });
    } else {
      onAttemptFailed({
        dungeonId: dungeon.id,
        scorePct,
        correctCount,
        totalQuestions: total,
        timedOut,
        answers,
      });
      setFailedSummary({
        scorePct,
        correctCount,
        totalQuestions: total,
        timedOut,
      });
    }
  };

  useEffect(() => {
    if (isRunning && secondsLeft === 0) {
      evaluateRun(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, secondsLeft]);

  if (!dungeon) return null;

  const activeCurses = getActiveCursesForDomain(
    curseLedger,
    dungeon.questions[0]?.domainId
  );

  const handleRestartRun = () => {
    setCurrentIndex(0);
    setAnswers({});
    setSecondsLeft(dungeon.timeLimitSeconds);
    setSubmitNotice(null);
    setFailedSummary(null);
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    setSubmitNotice(null);
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (currentIndex < dungeon.questions.length - 1) {
      setCurrentIndex((i) => Math.min(dungeon.questions.length - 1, i + 1));
    }
  };

  // FAILURE / TIMEOUT SCREEN (ZERO PENALTY)
  if (failedSummary) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111625] border border-violet-500/45 p-6 shadow-2xl hud-glow-violet text-center space-y-4"
        >
          <div className="mx-auto w-14 h-14 rounded-2xl bg-violet-500/15 border border-violet-500/40 flex items-center justify-center text-violet-600 dark:text-violet-300">
            <Swords className="w-7 h-7" />
          </div>

          <div>
            <div className="text-xs font-bold text-violet-600 dark:text-violet-400">
              {failedSummary.timedOut
                ? 'انتهى مؤقت البوابة النادرة'
                : 'لم تصل لنسبة الحسم المطلوبة'}
            </div>
            <h3 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-white">
              {dungeon.dungeonName}
            </h3>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-4 font-mono-num space-y-1">
            <div className="text-lg font-extrabold text-slate-900 dark:text-white">
              النتيجة: {failedSummary.scorePct}% ({failedSummary.correctCount}/
              {failedSummary.totalQuestions})
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              المطلوب للتطهير: {dungeon.passThresholdPct}% على الأقل
            </div>
          </div>

          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              لا توجد أي عقوبة أو خسارة في الطاقة/الإرهاق — مفتاحك باقٍ ويمكنك إعادة الدخول الآن!
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              data-sound="primary"
              onClick={handleRestartRun}
              className="flex-1 min-h-[46px] px-4 py-2 rounded-xl sys-accent-bg text-sm font-extrabold flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة دخول الزنزانة</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              العودة للخارج
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const q = dungeon.questions[currentIndex];
  const answeredCount = dungeon.questions.filter(
    (item) => answers[item.id] !== undefined
  ).length;
  const allAnswered = answeredCount === dungeon.questions.length;
  const isLastQuestion = currentIndex === dungeon.questions.length - 1;
  const progressPct = Math.round(
    (answeredCount / dungeon.questions.length) * 100
  );
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-sm hud-scanline-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rare-dungeon-run-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#111625] border border-amber-500/50 dark:border-amber-400/50 p-5 sm:p-6 shadow-2xl hud-glow-gold space-y-5 max-h-[94vh] overflow-y-auto"
      >
        {/* Header + Countdown */}
        <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-600 dark:text-amber-400">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>
                  زنزانة نادرة · رتبة {dungeon.rank} · حد النجاح {dungeon.passThresholdPct}%
                </span>
              </div>
              <h2
                id="rare-dungeon-run-title"
                className="mt-0.5 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate"
              >
                {dungeon.dungeonName}
              </h2>
              <div className="text-xs font-mono-num font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                السؤال {currentIndex + 1} من {dungeon.questions.length} · المُجاب: {answeredCount}/{dungeon.questions.length}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className={`px-3 py-2 rounded-xl border font-mono-num text-sm font-extrabold flex items-center gap-1.5 ${
                  secondsLeft <= 45
                    ? 'bg-rose-500/15 border-rose-500/45 text-rose-600 dark:text-rose-400'
                    : 'bg-slate-100 dark:bg-[#0B0E17] border-slate-200 dark:border-amber-500/35 text-slate-900 dark:text-amber-300'
                }`}
                dir="ltr"
              >
                <Clock className="w-4 h-4" />
                <span>{timerStr}</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="الانسحاب من الزنزانة بدون عقوبة"
                className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Progress Bar + Question Dots */}
          <div className="space-y-2">
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-l from-amber-500 to-rose-500 hud-bar-shimmer relative transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {dungeon.questions.map((item, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = answers[item.id] !== undefined;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-sound="nav"
                    onClick={() => {
                      setSubmitNotice(null);
                      setCurrentIndex(idx);
                    }}
                    className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-mono-num font-bold border transition-colors ${
                      isCurrent
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : isAnswered
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Non-blocking Curse Ledger Warning & Shadow Echo Baseline */}
        {(activeCurses.length > 0 || shadowRecord) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            {activeCurses.length > 0 && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-3 py-2 text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                <span>
                  تنبيه الأخطاء الملعونة: {activeCurses.length} أخطاء نشطة في هذا المجال
                </span>
              </div>
            )}
            {shadowRecord && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-3 py-2 text-amber-800 dark:text-amber-300 flex items-center gap-1.5 font-mono-num">
                <Ghost className="w-3.5 h-3.5 shrink-0" />
                <span>
                  الشبح السابق: {shadowRecord.bestScorePct ?? 0}% في {shadowRecord.fastestClearSeconds} ث
                </span>
              </div>
            )}
          </div>
        )}

        {/* Question Prompt */}
        <div>
          <div className="text-xs font-bold text-rose-600 dark:text-rose-400 mb-2 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            <span>
              تحدٍ متقدم: {q.topic} · {q.type === 'tf' ? 'صح / خطأ' : 'اختيار من متعدد'}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-relaxed">
            {q.prompt}
          </h3>
        </div>

        {/* Options */}
        <div className="space-y-2.5">
          {q.options.map((opt, idx) => {
            const selected = answers[q.id] === idx;
            return (
              <button
                key={`${q.id}-${idx}`}
                type="button"
                data-sound="toggle"
                onClick={() => handleSelectOption(q.id, idx)}
                className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-right text-sm font-semibold flex items-center justify-between gap-3 transition-colors ${
                  selected
                    ? 'sys-accent-soft'
                    : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-amber-500/45'
                }`}
              >
                <span>{opt}</span>
                <span
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                    selected
                      ? 'sys-accent-bg sys-accent-border'
                      : 'border-slate-400 dark:border-slate-600'
                  }`}
                >
                  {selected && <span className="w-2 h-2 rounded-full bg-current" />}
                </span>
              </button>
            );
          })}
        </div>

        {submitNotice && (
          <div
            role="alert"
            className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-3.5 py-2.5 text-xs font-bold text-amber-700 dark:text-amber-300"
          >
            {submitNotice}
          </div>
        )}

        {/* Controls */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => {
                setSubmitNotice(null);
                setCurrentIndex((i) => Math.max(0, i - 1));
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40"
            >
              السابق
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              خروج مؤقت
            </button>
          </div>

          <div className="flex items-center gap-2">
            {!isLastQuestion && (
              <button
                type="button"
                data-sound="nav"
                onClick={() => {
                  setSubmitNotice(null);
                  setCurrentIndex((i) =>
                    Math.min(dungeon.questions.length - 1, i + 1)
                  );
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl sys-accent-bg text-xs font-extrabold"
              >
                السؤال التالي
              </button>
            )}

            {(allAnswered || isLastQuestion) && (
              <button
                type="button"
                data-sound="primary"
                disabled={!allAnswered}
                onClick={() => evaluateRun(false)}
                className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                  allAnswered
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                }`}
              >
                {allAnswered
                  ? 'حسم وتطهير الزنزانة'
                  : `أكمل الأسئلة (${answeredCount}/${dungeon.questions.length})`}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
