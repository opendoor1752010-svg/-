import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Ghost,
  ShieldAlert,
  Swords,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import {
  CurseMistakeEntry,
  DomainItem,
  DungeonBoss,
  DungeonShadowRecord,
  ExamQuestion,
} from '../types/system';
import { generateExamForDomain } from '../services/examsEngine';
import { getActiveCursesForDomain } from '../services/curseLedgerEngine';
import { DungeonShadowComparison } from '../services/shadowEchoEngine';

const TRIAL_DURATION_SECONDS = 120;

export interface DungeonTrialResult {
  scorePct: number;
  correctCount: number;
  totalQuestions: number;
  damageDealt: number;
  bossDefeated: boolean;
  newMistakesCount: number;
  redeemedCount: number;
  shadowComparison: DungeonShadowComparison;
}

interface DungeonTrialModalProps {
  boss: DungeonBoss | null;
  domain?: DomainItem;
  curseLedger: CurseMistakeEntry[];
  shadowRecord?: DungeonShadowRecord;
  onClose: () => void;
  onCompleteTrial: (payload: {
    bossId: string;
    domain: DomainItem;
    questions: ExamQuestion[];
    answers: Record<string, number>;
    durationSeconds: number;
  }) => DungeonTrialResult;
}

export function DungeonTrialModal({
  boss,
  domain,
  curseLedger,
  shadowRecord,
  onClose,
  onCompleteTrial,
}: DungeonTrialModalProps) {
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(TRIAL_DURATION_SECONDS);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [result, setResult] = useState<{
    questions: ExamQuestion[];
    answers: Record<string, number>;
    summary: DungeonTrialResult;
  } | null>(null);

  const effectiveDomain: DomainItem = domain ?? {
    id: boss?.domainId ?? 'general',
    name: 'تحدي البوابة العام',
    color: 'violet',
    icon: 'target',
    level: 1,
    exp: 0,
    expToNext: 100,
    weeklyTargetHours: 3,
    completedMinutes: 0,
  };

  useEffect(() => {
    if (!boss) return;
    const generated = generateExamForDomain(effectiveDomain).slice(0, 4);
    setQuestions(generated);
    setCurrentIndex(0);
    setAnswers({});
    setSecondsLeft(TRIAL_DURATION_SECONDS);
    setSubmitNotice(null);
    setResult(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boss?.id]);

  const isRunning = Boolean(boss && questions.length > 0 && !result);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning]);

  const handleFinalize = (timedOut = false) => {
    if (!boss || questions.length === 0) return;

    if (!timedOut) {
      const firstUnanswered = questions.findIndex(
        (q) => answers[q.id] === undefined
      );
      if (firstUnanswered >= 0) {
        setSubmitNotice(
          'أجب عن جميع أسئلة الاشتباك أولاً قبل احتساب الضرر ضد الزعيم.'
        );
        setCurrentIndex(firstUnanswered);
        return;
      }
    }

    const durationSeconds = Math.max(1, TRIAL_DURATION_SECONDS - secondsLeft);
    const summary = onCompleteTrial({
      bossId: boss.id,
      domain: effectiveDomain,
      questions,
      answers,
      durationSeconds,
    });
    setSubmitNotice(null);
    setResult({ questions, answers, summary });
  };

  useEffect(() => {
    if (isRunning && secondsLeft === 0) {
      handleFinalize(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning, secondsLeft]);

  if (!boss) return null;

  const activeCurses = getActiveCursesForDomain(curseLedger, effectiveDomain.id);

  // Result view
  if (result) {
    const { summary } = result;
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm hud-scanline-overlay"
        role="dialog"
        aria-modal="true"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-xl rounded-2xl bg-white dark:bg-[#111625] border border-violet-500/45 p-5 sm:p-6 shadow-2xl hud-glow-violet space-y-4 max-h-[92vh] overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-extrabold text-violet-600 dark:text-violet-400">
                نتيجة معركة البوابة · {boss.name}
              </div>
              <h3 className="mt-1 text-xl font-extrabold font-mono-num text-slate-900 dark:text-white">
                الدقة: {summary.scorePct}% ({summary.correctCount}/
                {summary.totalQuestions})
              </h3>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 font-mono-num text-xs font-extrabold">
              -{summary.damageDealt} Boss HP
            </div>
          </div>

          {summary.bossDefeated && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-500/45 p-3 text-xs font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <Trophy className="w-4 h-4 shrink-0" />
              <span>تم إسقاط صحة الزعيم إلى الصفر! يمكنك الآن استلام غنائمه من بطاقة الزعيم.</span>
            </div>
          )}

          {/* Shadow Echo Comparison */}
          <div
            className={`rounded-xl border p-3.5 space-y-1 text-xs ${
              summary.shadowComparison.recordBeaten
                ? 'bg-amber-500/10 border-amber-500/45 text-amber-800 dark:text-amber-200'
                : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <div className="font-extrabold flex items-center gap-1.5">
              <Ghost className="w-4 h-4 text-violet-500 shrink-0" />
              <span>وضع الشبح: {summary.shadowComparison.headline}</span>
            </div>
            <p className="leading-relaxed opacity-90">
              {summary.shadowComparison.details}
            </p>
          </div>

          {/* Curse Ledger Impact */}
          {(summary.newMistakesCount > 0 || summary.redeemedCount > 0) && (
            <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
              {summary.redeemedCount > 0 && (
                <div className="font-bold text-emerald-600 dark:text-emerald-400">
                  ✓ تم تحرير وتجاوز {summary.redeemedCount} خطأ ملعون من مفكرتك!
                </div>
              )}
              {summary.newMistakesCount > 0 && (
                <div className="font-bold text-rose-600 dark:text-rose-400">
                  ⚠ تم تدوين {summary.newMistakesCount} أخطاء في مفكرة الأخطاء الملعونة للمراجعة.
                </div>
              )}
            </div>
          )}

          {/* Review */}
          <div className="space-y-2.5">
            {result.questions.map((q, idx) => {
              const choice = result.answers[q.id];
              const ok = choice === q.correctIndex;
              return (
                <div
                  key={q.id}
                  className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {q.prompt}
                    </span>
                    {ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    )}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    إجابتك: <span className="font-semibold">{choice !== undefined ? q.options[choice] : 'لم تُجب'}</span> · الصحيح:{' '}
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {q.options[q.correctIndex]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            data-sound="primary"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-xl sys-accent-bg text-sm font-extrabold"
          >
            إغلاق والعودة للزنزانة
          </button>
        </motion.div>
      </div>
    );
  }

  const q = questions[currentIndex];
  if (!q) return null;

  const answeredCount = questions.filter(
    (item) => answers[item.id] !== undefined
  ).length;
  const allAnswered = answeredCount === questions.length;
  const isLast = currentIndex === questions.length - 1;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-sm hud-scanline-overlay"
      role="dialog"
      aria-modal="true"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#111625] border border-violet-500/45 p-5 sm:p-6 shadow-2xl hud-glow-violet space-y-4 max-h-[94vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-violet-600 dark:text-violet-400 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 shrink-0" />
              <span>معركة البوابة · {effectiveDomain.name}</span>
            </div>
            <h2 className="mt-0.5 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {boss.name}
            </h2>
            <div className="text-xs font-mono-num font-bold text-slate-500 dark:text-slate-400">
              السؤال {currentIndex + 1} من {questions.length} · المُجاب: {answeredCount}/{questions.length}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`px-3 py-2 rounded-xl border font-mono-num text-sm font-extrabold flex items-center gap-1.5 ${
                secondsLeft <= 25
                  ? 'bg-rose-500/15 border-rose-500/45 text-rose-600 dark:text-rose-400'
                  : 'bg-slate-100 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-700 text-slate-900 dark:text-violet-300'
              }`}
              dir="ltr"
            >
              <Clock className="w-4 h-4" />
              <span>{timerStr}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Non-blocking Curse & Shadow Echo strips */}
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
              <div className="rounded-xl bg-violet-500/10 border border-violet-500/35 px-3 py-2 text-violet-700 dark:text-violet-300 flex items-center gap-1.5 font-mono-num">
                <Ghost className="w-3.5 h-3.5 shrink-0" />
                <span>
                  الشبح السابق: {shadowRecord.bestScorePct ?? 0}% في {shadowRecord.fastestClearSeconds} ث
                </span>
              </div>
            )}
          </div>
        )}

        {/* Question */}
        <div>
          <div className="text-xs font-bold text-violet-600 dark:text-violet-400 mb-1.5 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>
              المحور: {q.topic} · {q.type === 'tf' ? 'صح / خطأ' : 'اختيار من متعدد'}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-relaxed">
            {q.prompt}
          </h3>
        </div>

        <div className="space-y-2.5">
          {q.options.map((opt, idx) => {
            const selected = answers[q.id] === idx;
            return (
              <button
                key={`${q.id}-${idx}`}
                type="button"
                data-sound="toggle"
                onClick={() => {
                  setSubmitNotice(null);
                  setAnswers((prev) => ({ ...prev, [q.id]: idx }));
                  if (currentIndex < questions.length - 1) {
                    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                  }
                }}
                className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-right text-sm font-semibold flex items-center justify-between gap-3 transition-colors ${
                  selected
                    ? 'sys-accent-soft'
                    : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-violet-500/45'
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

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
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

          <div className="flex items-center gap-2">
            {!isLast && (
              <button
                type="button"
                data-sound="nav"
                onClick={() => {
                  setSubmitNotice(null);
                  setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl sys-accent-bg text-xs font-extrabold"
              >
                التالي
              </button>
            )}

            {(allAnswered || isLast) && (
              <button
                type="button"
                data-sound="primary"
                disabled={!allAnswered}
                onClick={() => handleFinalize(false)}
                className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                  allAnswered
                    ? 'bg-violet-600 hover:bg-violet-500 text-white shadow-lg'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                }`}
              >
                {allAnswered
                  ? 'توجيه الضربة وحسم المعركة'
                  : `أكمل الأسئلة (${answeredCount}/${questions.length})`}
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
