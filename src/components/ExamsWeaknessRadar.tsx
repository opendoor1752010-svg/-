import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookX,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Ghost,
  Lock,
  Play,
  Radar,
  ShieldAlert,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  CurseMistakeEntry,
  DomainItem,
  ExamAttempt,
  ExamQuestion,
  PlayerProfile,
  QuestItem,
  ShadowEchoState,
  SystemSkill,
  WeaknessTopicStat,
} from '../types/system';
import { generateExamForDomain } from '../services/examsEngine';
import {
  computePlayerStatModifiers,
  formatArabicDateTime,
  getDomainAccentClasses,
} from '../services/systemEngine';
import {
  getActiveCurseTopicCounts,
  getActiveCursesForDomain,
} from '../services/curseLedgerEngine';
import { ExamShadowComparison } from '../services/shadowEchoEngine';

interface ExamsWeaknessRadarProps {
  player: PlayerProfile;
  skills: SystemSkill[];
  domains: DomainItem[];
  quests: QuestItem[];
  examHistory: ExamAttempt[];
  weaknessTopics: WeaknessTopicStat[];
  curseLedger: CurseMistakeEntry[];
  shadowEcho: ShadowEchoState;
  onExamActiveChange?: (active: boolean) => void;
  onCompleteExam: (payload: {
    domain: DomainItem;
    questions: ExamQuestion[];
    answers: Record<string, number>;
    durationSeconds: number;
  }) => {
    attempt: ExamAttempt;
    gainedExp: number;
    generatedRecoveryCount: number;
    shadowComparison: ExamShadowComparison;
    newMistakesCount: number;
    redeemedCount: number;
  };
  onGoToQuests: () => void;
}

const EXAM_DURATION_SECONDS = 180; // 3 minutes timed quiz

export function ExamsWeaknessRadar({
  player,
  skills,
  domains,
  quests,
  examHistory,
  weaknessTopics,
  curseLedger,
  shadowEcho,
  onExamActiveChange,
  onCompleteExam,
  onGoToQuests,
}: ExamsWeaknessRadarProps) {
  const mods = computePlayerStatModifiers(player, skills);
  const [subTab, setSubTab] = useState<'radar' | 'curses'>('radar');
  const [curseFilterStatus, setCurseFilterStatus] = useState<
    'all' | 'active' | 'redeemed'
  >('all');
  const [curseDomainFilter, setCurseDomainFilter] = useState<string>('all');
  const [pendingWarningDomain, setPendingWarningDomain] =
    useState<DomainItem | null>(null);

  const [activeDomain, setActiveDomain] = useState<DomainItem | null>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(EXAM_DURATION_SECONDS);
  const [submitBlockedNotice, setSubmitBlockedNotice] = useState<string | null>(
    null
  );
  const [examResult, setExamResult] = useState<{
    domain: DomainItem;
    questions: ExamQuestion[];
    answers: Record<string, number>;
    attempt: ExamAttempt;
    gainedExp: number;
    generatedRecoveryCount: number;
    shadowComparison: ExamShadowComparison;
    newMistakesCount: number;
    redeemedCount: number;
  } | null>(null);

  const isRunningExam = Boolean(activeDomain && questions.length > 0 && !examResult);

  useEffect(() => {
    onExamActiveChange?.(isRunningExam);
    return () => onExamActiveChange?.(false);
  }, [isRunningExam, onExamActiveChange]);

  const handleFinalizeExam = (forceOnTimeout = false) => {
    if (!activeDomain || questions.length === 0) return;

    const allAnswered = questions.every(
      (item) => answers[item.id] !== undefined
    );
    if (!forceOnTimeout && !allAnswered) {
      const firstUnansweredIdx = questions.findIndex(
        (item) => answers[item.id] === undefined
      );
      setSubmitBlockedNotice(
        'يجب الإجابة عن جميع الأسئلة أولاً قبل تسليم الاختبار وعرض النتيجة.'
      );
      if (firstUnansweredIdx >= 0) {
        setCurrentIndex(firstUnansweredIdx);
      }
      return;
    }

    const durationSeconds = Math.max(
      1,
      EXAM_DURATION_SECONDS - secondsLeft
    );
    const res = onCompleteExam({
      domain: activeDomain,
      questions,
      answers,
      durationSeconds,
    });
    setSubmitBlockedNotice(null);
    setExamResult({
      domain: activeDomain,
      questions,
      answers,
      attempt: res.attempt,
      gainedExp: res.gainedExp,
      generatedRecoveryCount: res.generatedRecoveryCount,
      shadowComparison: res.shadowComparison,
      newMistakesCount: res.newMistakesCount,
      redeemedCount: res.redeemedCount,
    });
  };

  useEffect(() => {
    if (!isRunningExam) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunningExam]);

  useEffect(() => {
    if (isRunningExam && secondsLeft === 0) {
      handleFinalizeExam(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, isRunningExam]);

  const launchExamImmediately = (domain: DomainItem) => {
    const generated = generateExamForDomain(domain);
    setPendingWarningDomain(null);
    setActiveDomain(domain);
    setQuestions(generated);
    setCurrentIndex(0);
    setAnswers({});
    setSecondsLeft(EXAM_DURATION_SECONDS);
    setSubmitBlockedNotice(null);
    setExamResult(null);
  };

  const handleRequestStartExam = (domain: DomainItem) => {
    const activeCurses = getActiveCursesForDomain(curseLedger, domain.id);
    if (activeCurses.length > 0) {
      setPendingWarningDomain(domain);
      return;
    }
    launchExamImmediately(domain);
  };

  const resetExamView = () => {
    setActiveDomain(null);
    setQuestions([]);
    setAnswers({});
    setSubmitBlockedNotice(null);
    setExamResult(null);
  };

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    setSubmitBlockedNotice(null);
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((idx) => Math.min(questions.length - 1, idx + 1));
    }
  };

  const recoveryQuests = quests.filter(
    (q) => q.isRecoveryQuest && q.status !== 'claimed'
  );
  const activeCursesCount = curseLedger.filter(
    (c) => c.status === 'active'
  ).length;
  const redeemedCursesCount = curseLedger.filter(
    (c) => c.status === 'redeemed'
  ).length;
  const curseTopicCounts = useMemo(
    () => getActiveCurseTopicCounts(curseLedger),
    [curseLedger]
  );

  const filteredCurses = useMemo(() => {
    return curseLedger.filter((c) => {
      if (curseFilterStatus !== 'all' && c.status !== curseFilterStatus)
        return false;
      if (curseDomainFilter !== 'all' && c.domainId !== curseDomainFilter)
        return false;
      return true;
    });
  }, [curseLedger, curseFilterStatus, curseDomainFilter]);

  // VIEW 1: ACTIVE TIMED EXAM
  if (isRunningExam && activeDomain) {
    const q = questions[currentIndex];
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const answeredCount = questions.filter(
      (item) => answers[item.id] !== undefined
    ).length;
    const allAnswered = answeredCount === questions.length;
    const isLastQuestion = currentIndex === questions.length - 1;
    const progressPct = Math.round((answeredCount / questions.length) * 100);
    const shadowBaseline = shadowEcho.exams[activeDomain.id];

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="rounded-2xl bg-white dark:bg-[#111625] border sys-accent-border p-5 sm:p-6 hud-glow-accent space-y-5">
          <div className="space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold sys-accent-text">
                  اختبار موقوت · {activeDomain.name}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 font-mono-num font-bold">
                  السؤال {currentIndex + 1} من {questions.length} · المُجاب: {answeredCount}/{questions.length}
                </div>
              </div>

              <div
                className={`px-3.5 py-2 rounded-xl border font-mono-num text-sm font-extrabold flex items-center gap-1.5 shrink-0 ${
                  secondsLeft <= 30
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-400'
                    : 'bg-slate-100 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-700 text-slate-900 dark:sys-accent-text'
                }`}
                dir="ltr"
              >
                <Clock className="w-4 h-4" />
                <span>{timerStr}</span>
              </div>
            </div>

            {shadowBaseline && (
              <div className="rounded-xl bg-violet-500/10 border border-violet-500/30 px-3 py-1.5 text-[11px] font-mono-num text-violet-700 dark:text-violet-300 flex items-center justify-between gap-2">
                <span className="font-bold flex items-center gap-1.5">
                  <Ghost className="w-3.5 h-3.5 shrink-0" />
                  <span>هدف الشبح الشخصي:</span>
                </span>
                <span>
                  {shadowBaseline.bestScorePct}% في {shadowBaseline.fastestDurationSeconds} ث
                </span>
              </div>
            )}

            {/* Clear Question Progress Bar & Step Indicators */}
            <div className="space-y-2">
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full sys-accent-fill transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {questions.map((item, idx) => {
                  const isCurrent = idx === currentIndex;
                  const isAnswered = answers[item.id] !== undefined;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-sound="nav"
                      onClick={() => {
                        setSubmitBlockedNotice(null);
                        setCurrentIndex(idx);
                      }}
                      aria-label={`الانتقال إلى السؤال ${idx + 1}`}
                      className={`min-w-[34px] h-8 px-2 rounded-lg text-xs font-mono-num font-bold border transition-colors ${
                        isCurrent
                          ? 'sys-accent-bg sys-accent-border'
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

          <div>
            <div className="text-xs font-semibold text-violet-600 dark:text-violet-400 mb-2">
              المحور: {q.topic} · {q.type === 'tf' ? 'صح / خطأ' : 'اختيار من متعدد'}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-relaxed">
              {q.prompt}
            </h2>
          </div>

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
                      : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600'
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

          {submitBlockedNotice && (
            <div
              role="alert"
              className="rounded-xl bg-amber-500/10 border border-amber-500/40 px-3.5 py-2.5 text-xs font-bold text-amber-700 dark:text-amber-300"
            >
              {submitBlockedNotice}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => {
                  setSubmitBlockedNotice(null);
                  setCurrentIndex((i) => Math.max(0, i - 1));
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                السابق
              </button>
              <button
                type="button"
                data-sound="click"
                onClick={resetExamView}
                className="min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
              >
                إلغاء
              </button>
            </div>

            <div className="flex items-center gap-2">
              {!isLastQuestion && (
                <button
                  type="button"
                  data-sound="nav"
                  onClick={() => {
                    setSubmitBlockedNotice(null);
                    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1));
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-xl sys-accent-bg text-xs font-extrabold transition-all"
                >
                  السؤال التالي
                </button>
              )}

              {(allAnswered || isLastQuestion) && (
                <button
                  type="button"
                  data-sound="primary"
                  disabled={!allAnswered}
                  onClick={() => handleFinalizeExam(false)}
                  className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-extrabold transition-all ${
                    allAnswered
                      ? 'sys-accent-bg'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {allAnswered
                    ? 'تسليم الاختبار والتصحيح'
                    : `أكمل الإجابة (${answeredCount}/${questions.length})`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // VIEW 2: EXAM RESULT SUMMARY
  if (examResult) {
    const passed = examResult.attempt.scorePct >= 70;
    const sc = examResult.shadowComparison;
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <div
          className={`rounded-2xl bg-white dark:bg-[#111625] border p-5 sm:p-6 space-y-5 ${
            passed
              ? 'border-emerald-500/40 hud-glow-accent'
              : 'border-rose-500/40 hud-glow-crimson'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                نتيجة التقييم الفوري · {examResult.domain.name}
              </div>
              <h2 className="mt-1 text-2xl font-extrabold font-mono-num text-slate-900 dark:text-white">
                الدرجة: {examResult.attempt.scorePct}% ({examResult.attempt.correctCount}/
                {examResult.attempt.totalQuestions}) · {examResult.attempt.durationSeconds} ث
              </h2>
            </div>

            <div className="px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400 text-xs font-extrabold font-mono-num">
              +{examResult.gainedExp} EXP
            </div>
          </div>

          {/* Shadow Echo Comparison Card */}
          <div
            className={`rounded-xl border p-4 space-y-2 ${
              sc.recordBeaten
                ? 'bg-amber-500/10 border-amber-500/45 hud-glow-gold'
                : 'bg-violet-500/10 border-violet-500/35'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                {sc.recordBeaten ? (
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                ) : (
                  <Ghost className="w-4 h-4 text-violet-500 shrink-0" />
                )}
                <span>وضع الشبح: {sc.headline}</span>
              </span>
              {!sc.isFirstBaseline && (
                <span className="font-mono-num font-bold text-slate-700 dark:text-slate-200">
                  السابق: {sc.previousBestScorePct}% ({sc.previousFastestSeconds} ث)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
              {sc.details}
            </p>
          </div>

          {/* Curse Ledger Updates */}
          {(examResult.newMistakesCount > 0 || examResult.redeemedCount > 0) && (
            <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="space-y-1">
                {examResult.redeemedCount > 0 && (
                  <div className="font-bold text-emerald-600 dark:text-emerald-400">
                    ✓ تم تحرير {examResult.redeemedCount} أخطاء من مفكرة الأخطاء الملعونة!
                  </div>
                )}
                {examResult.newMistakesCount > 0 && (
                  <div className="font-bold text-rose-600 dark:text-rose-400">
                    ⚠ أُضيف {examResult.newMistakesCount} خطأ إلى مفكرة الأخطاء الملعونة للمراجعة الإلزامية.
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  resetExamView();
                  setSubTab('curses');
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl sys-accent-soft border text-xs font-bold whitespace-nowrap"
              >
                فتح مفكرة الأخطاء
              </button>
            </div>
          )}

          {examResult.generatedRecoveryCount > 0 && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                <ShieldAlert className="w-5 h-5 shrink-0 text-rose-500" />
                <div>
                  <div className="font-extrabold">
                    رصد رادار الضعف {examResult.attempt.weakTopics.length} محاور تحتاج تقوية
                  </div>
                  <div className="mt-0.5">
                    أضاف النظام {examResult.generatedRecoveryCount} مهام علاجية تلقائياً إلى قائمة مهامك لمعالجة:{' '}
                    {examResult.attempt.weakTopics.join('، ')}.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onGoToQuests}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap shrink-0"
              >
                عرض المهام العلاجية
              </button>
            </div>
          )}

          {/* Question Review */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              مراجعة الإجابات
            </h3>
            {examResult.questions.map((q, idx) => {
              const userChoice = examResult.answers[q.id];
              const isCorrect = userChoice === q.correctIndex;
              return (
                <div
                  key={q.id}
                  className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {q.prompt}
                    </span>
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                    )}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    إجابتك:{' '}
                    <span className="font-semibold">
                      {userChoice !== undefined ? q.options[userChoice] : 'لم تُجب'}
                    </span>{' '}
                    · الصحيح:{' '}
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {q.options[q.correctIndex]}
                    </span>
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {q.explanation}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={resetExamView}
            className="w-full min-h-[46px] rounded-xl sys-accent-bg text-sm font-bold"
          >
            العودة إلى لوحة الاختبارات والرادار
          </button>
        </div>
      </div>
    );
  }

  // VIEW 3: DASHBOARD (EXAMS + WEAKNESS RADAR + CURSE LEDGER)
  return (
    <div className="space-y-6">
      {/* Sub-navigation between Radar/Exams and Curse Mistake Ledger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 sys-accent-text" />
            <span>الاختبارات ورادار نقاط الضعف</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            الذكاء INT +{Math.round(mods.intExamExpBonus * 100)}% خبرة اختبارات · الإدراك PER يكشف الإنذار المبكر دون {mods.perEarlyWeaknessThreshold}%
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-[#111625] border border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            data-sound="nav"
            onClick={() => setSubTab('radar')}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap border ${
              subTab === 'radar'
                ? 'bg-white dark:bg-[#151C2F] sys-accent-text sys-accent-border shadow-sm'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            الاختبارات والرادار
          </button>
          <button
            type="button"
            data-sound="nav"
            onClick={() => setSubTab('curses')}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap border flex items-center justify-center gap-1.5 ${
              subTab === 'curses'
                ? 'bg-white dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 border-rose-500/40 shadow-sm'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookX className="w-3.5 h-3.5 shrink-0" />
            <span>الأخطاء الملعونة ({activeCursesCount})</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB A: EXAMS & WEAKNESS RADAR */}
      {subTab === 'radar' && (
        <>
          {/* Pre-run Curse Ledger Alert Confirmation Banner */}
          {pendingWarningDomain && (
            <div
              role="alert"
              className="rounded-2xl bg-rose-500/10 dark:bg-rose-950/35 border border-rose-500/45 p-4 sm:p-5 space-y-3 hud-glow-crimson"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                    تنبيه الأخطاء الملعونة قبل دخول اختبار: {pendingWarningDomain.name}
                  </h2>
                  <p className="mt-1 text-xs text-rose-700/90 dark:text-rose-200/90 leading-relaxed">
                    رصد النظام وجود{' '}
                    <span className="font-mono-num font-extrabold">
                      {getActiveCursesForDomain(curseLedger, pendingWarningDomain.id).length}
                    </span>{' '}
                    أخطاء ملعونة نشطة في هذا المجال (أبرزها:{' '}
                    {getActiveCursesForDomain(curseLedger, pendingWarningDomain.id)
                      .slice(0, 2)
                      .map((c) => `"${c.topic}"`)
                      .join('، ')}
                    ). إجابتك الصحيحة عليها الآن ستحررها تلقائياً من المفكرة.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-sound="primary"
                  onClick={() => launchExamImmediately(pendingWarningDomain)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold"
                >
                  متابعة وخوض الاختبار الآن
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingWarningDomain(null);
                    setCurseDomainFilter(pendingWarningDomain.id);
                    setCurseFilterStatus('active');
                    setSubTab('curses');
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white dark:bg-[#0B0E17] border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  مراجعة الأخطاء الملعونة أولاً
                </button>
                <button
                  type="button"
                  onClick={() => setPendingWarningDomain(null)}
                  className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          {/* Start Timed Quiz by Domain */}
          <section className="space-y-4">
            {domains.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-[#111625] border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                أضف مجالاً أولاً من تبويب المجالات لتفعيل الاختبارات المخصصة.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {domains.map((dom) => {
                  const accent = getDomainAccentClasses(dom.color);
                  const domainExams = examHistory.filter((e) => e.domainId === dom.id);
                  const lastScore = domainExams[0]?.scorePct;
                  const domainCurses = getActiveCursesForDomain(curseLedger, dom.id);
                  const shadow = shadowEcho.exams[dom.id];

                  return (
                    <article
                      key={dom.id}
                      className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`font-bold ${accent.text}`}>
                            المستوى {dom.level}
                          </span>
                          <span className="font-mono-num text-slate-500 dark:text-slate-400">
                            {lastScore !== undefined
                              ? `آخر درجة: ${lastScore}%`
                              : 'لم يُختبر بعد'}
                          </span>
                        </div>
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                            اختبار: {dom.name}
                          </h2>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            5 أسئلة (اختيار من متعدد وصح/خطأ) · المهلة 3 دقائق
                          </p>
                        </div>

                        {shadow && (
                          <div className="rounded-xl bg-violet-500/10 border border-violet-500/30 px-3 py-1.5 text-[11px] font-mono-num text-violet-700 dark:text-violet-300 flex items-center justify-between gap-2">
                            <span className="font-bold flex items-center gap-1">
                              <Ghost className="w-3.5 h-3.5 shrink-0" />
                              <span>الشبح السابق</span>
                            </span>
                            <span>
                              {shadow.bestScorePct}% ({shadow.fastestDurationSeconds} ث)
                            </span>
                          </div>
                        )}

                        {domainCurses.length > 0 && (
                          <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-3 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                            <span>
                              {domainCurses.length} أخطاء ملعونة نشطة في هذا المجال
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        data-sound="primary"
                        onClick={() => handleRequestStartExam(dom)}
                        className="w-full min-h-[44px] px-4 py-2 rounded-xl sys-accent-bg text-xs font-extrabold flex items-center justify-center gap-2 transition-all"
                      >
                        <Play className="w-4 h-4" />
                        <span>بدء الاختبار الآن</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Weakness Radar + Active Recovery Quests */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Radar className="w-5 h-5 text-rose-500" />
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    رادار نقاط الضعف (Weakness Radar)
                  </h2>
                </div>
                <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  {weaknessTopics.length} محاور مرصودة
                </span>
              </div>

              {weaknessTopics.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  خُض اختباراً قصيراً أعلاه ليقوم الرادار بتحليل دقة كل محور ورصد الفجوات.
                </p>
              ) : (
                <div className="space-y-3">
                  {weaknessTopics.map((wt, idx) => {
                    const isEarlyPerWarning =
                      wt.severity === 'stable' &&
                      wt.accuracyPct < mods.perEarlyWeaknessThreshold;
                    const curseInfo = curseTopicCounts[wt.topic];

                    return (
                      <div
                        key={`${wt.domainId}-${wt.topic}-${idx}`}
                        className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {wt.topic}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {wt.domainName}
                            </span>
                            {curseInfo && (
                              <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-[10px] font-extrabold font-mono-num text-rose-600 dark:text-rose-300">
                                {curseInfo.totalMistakes} تكرار ملعون
                              </span>
                            )}
                          </div>
                          <span
                            className={`font-mono-num font-extrabold shrink-0 ${
                              wt.severity === 'critical'
                                ? 'text-rose-600 dark:text-rose-400'
                                : wt.severity === 'moderate' || isEarlyPerWarning
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {wt.accuracyPct}% (
                            {wt.severity === 'critical'
                              ? 'ضعف حرج'
                              : wt.severity === 'moderate'
                                ? 'يحتاج تقوية'
                                : isEarlyPerWarning
                                  ? 'تنبيه إدراك مبكر'
                                  : 'مستقر'}
                            )
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              wt.severity === 'critical'
                                ? 'bg-rose-500'
                                : wt.severity === 'moderate' || isEarlyPerWarning
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                            }`}
                            style={{ width: `${wt.accuracyPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Active Recovery Quests + Exam Log */}
            <section className="lg:col-span-5 space-y-5">
              <div className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <span>المهام العلاجية النشطة ({recoveryQuests.length})</span>
                  </h3>
                  <button
                    type="button"
                    onClick={onGoToQuests}
                    className="text-xs font-bold sys-accent-text hover:underline"
                  >
                    فتح المهام
                  </button>
                </div>

                {recoveryQuests.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    لا توجد مهام علاجية مفتوحة حالياً.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recoveryQuests.map((rq) => (
                      <div
                        key={rq.id}
                        className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs"
                      >
                        <div className="font-bold text-slate-900 dark:text-white">
                          {rq.title}
                        </div>
                        <div className="mt-1 text-amber-700 dark:text-amber-300 font-mono-num">
                          +{rq.expReward} EXP · يتطلب إثبات إنجاز
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 sys-accent-text" />
                  <span>سجل الاختبارات الأخيرة</span>
                </h3>

                {examHistory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    لم يتم اجتياز اختبارات بعد.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {examHistory.slice(0, 5).map((ex) => (
                      <div
                        key={ex.id}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {ex.domainName}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 font-mono-num">
                            {formatArabicDateTime(ex.takenAt)}
                          </div>
                        </div>
                        <span
                          className={`font-mono-num font-extrabold shrink-0 ${
                            ex.scorePct >= 70
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {ex.scorePct}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* SUB-TAB B: CURSE / MISTAKE LEDGER */}
      {subTab === 'curses' && (
        <section className="space-y-4">
          <div className="rounded-2xl bg-rose-500/10 dark:bg-rose-950/30 border border-rose-500/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <BookX className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-extrabold text-rose-700 dark:text-rose-300">
                  مفكرة الأخطاء الملعونة // Curse Ledger
                </h2>
                <p className="mt-1 text-xs text-rose-800/90 dark:text-rose-200/85 leading-relaxed flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    سجل إلزامي يوثّق كل إجابة خاطئة من الاختبارات ومعارك الزنزانات. لا يمكن حذف الأخطاء يدوياً؛ تتحول تلقائياً إلى "تم تجاوزها" عند الإجابة عليها بشكل صحيح لاحقاً.
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono-num shrink-0">
              <span className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/35 font-extrabold text-rose-700 dark:text-rose-300">
                نشطة: {activeCursesCount}
              </span>
              <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 font-extrabold text-emerald-700 dark:text-emerald-300">
                مُحررة: {redeemedCursesCount}
              </span>
            </div>
          </div>

          {/* Filters */}
          <div className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `الكل (${curseLedger.length})` },
                  { id: 'active', label: `النشطة (${activeCursesCount})` },
                  { id: 'redeemed', label: `التي تم تجاوزها (${redeemedCursesCount})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-sound="toggle"
                  onClick={() => setCurseFilterStatus(opt.id)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                    curseFilterStatus === opt.id
                      ? 'sys-accent-soft'
                      : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <select
              value={curseDomainFilter}
              onChange={(e) => setCurseDomainFilter(e.target.value)}
              aria-label="تصفية الأخطاء حسب المجال"
              className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
            >
              <option value="all">كل المجالات</option>
              {domains.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {filteredCurses.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111625] border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {curseLedger.length === 0
                ? 'مفكرة الأخطاء الملعونة نظيفة حتى الآن — ستُسجّل أي إجابة خاطئة هنا تلقائياً عند خوض الاختبارات أو معارك الزنزانات.'
                : 'لا توجد أخطاء مطابقة للتصفية المحددة.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCurses.map((entry) => {
                const isActive = entry.status === 'active';
                return (
                  <article
                    key={entry.id}
                    className={`rounded-2xl bg-white dark:bg-[#111625] border p-5 space-y-3 ${
                      isActive
                        ? 'border-rose-500/45 hud-glow-crimson'
                        : 'border-emerald-500/40 opacity-90'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-extrabold px-2.5 py-0.5 rounded-lg border ${
                          isActive
                            ? 'bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300'
                            : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {isActive ? 'نشطة / ملعونة' : 'تم تجاوزها ✓'}
                      </span>

                      <span className="font-mono-num font-bold text-slate-500 dark:text-slate-400">
                        تكرار الخطأ: {entry.mistakeCount}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-violet-600 dark:text-violet-400">
                      {entry.domainName} · {entry.topic} · {entry.sourceLabel}
                    </div>

                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-relaxed">
                      {entry.prompt}
                    </h3>

                    <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 text-xs">
                      <div className="text-rose-600 dark:text-rose-400">
                        إجابتك الخاطئة: <span className="font-bold">{entry.chosenAnswer}</span>
                      </div>
                      <div className="text-emerald-600 dark:text-emerald-400">
                        الإجابة الصحيحة: <span className="font-bold">{entry.correctAnswer}</span>
                      </div>
                      {entry.explanation && (
                        <p className="text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800 leading-relaxed">
                          {entry.explanation}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-slate-500 dark:text-slate-400 pt-1">
                      <span>آخر رصد: {formatArabicDateTime(entry.lastOccurredAt)}</span>
                      {entry.redeemedAt && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          تحررت: {formatArabicDateTime(entry.redeemedAt)}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
