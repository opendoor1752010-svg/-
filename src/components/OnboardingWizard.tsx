import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Palette,
  Plus,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  DomainColor,
  DomainIconKey,
  MotivationStyle,
  OnboardingInput,
  PeakWindow,
} from '../types/system';
import {
  DOMAIN_COLOR_OPTIONS,
  DOMAIN_ICON_OPTIONS,
  MOTIVATION_LABELS,
  PEAK_WINDOW_LABELS,
  getDomainAccentClasses,
} from '../services/systemEngine';
import {
  DEFAULT_ACCENT_HEX,
  SYSTEM_ACCENT_PRESETS,
  normalizeHex,
} from '../services/accentTheme';
import { playSystemSound } from '../services/soundEffects';
import { DomainIcon } from './DomainIcon';

interface OnboardingWizardProps {
  isRerun?: boolean;
  initialValues?: Partial<OnboardingInput>;
  onPreviewAccentColor?: (hex: string) => void;
  onComplete: (input: OnboardingInput) => void;
  onCancel?: () => void;
}

const TRACK_SUGGESTIONS = [
  'المرحلة الثانوية',
  'الدراسة الجامعية',
  'تطوير البرمجيات والتقنية',
  'العمل الحر وبناء المشاريع',
  'تطوير الذات واللغات',
];

const QUICK_DOMAIN_SUGGESTIONS: Array<{
  name: string;
  icon: DomainIconKey;
  color: DomainColor;
}> = [
  { name: 'البرمجة', icon: 'code', color: 'cyan' },
  { name: 'الرياضيات', icon: 'calculator', color: 'violet' },
  { name: 'اللغة الإنجليزية', icon: 'languages', color: 'emerald' },
  { name: 'الفيزياء', icon: 'flask', color: 'indigo' },
  { name: 'اللغة العربية', icon: 'book', color: 'amber' },
  { name: 'التصميم', icon: 'pen', color: 'rose' },
];

export function OnboardingWizard({
  isRerun = false,
  initialValues,
  onPreviewAccentColor,
  onComplete,
  onCancel,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(1);
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [accentPulseKey, setAccentPulseKey] = useState(0);
  const [name, setName] = useState(initialValues?.name ?? '');
  const [accentColor, setAccentColor] = useState(
    normalizeHex(initialValues?.accentColor ?? DEFAULT_ACCENT_HEX)
  );
  const [track, setTrack] = useState(initialValues?.track ?? '');
  // Never force pre-filled domains on a real user during onboarding
  const [domains, setDomains] = useState<OnboardingInput['domains']>([]);

  const [newDomainName, setNewDomainName] = useState('');
  const [newDomainColor, setNewDomainColor] = useState<DomainColor>('cyan');
  const [newDomainIcon, setNewDomainIcon] = useState<DomainIconKey>('code');
  const [newDomainHours, setNewDomainHours] = useState(6);

  const [dailyHours, setDailyHours] = useState(initialValues?.dailyHours ?? 4);
  const [peakWindow, setPeakWindow] = useState<PeakWindow>(
    initialValues?.peakWindow ?? 'morning'
  );
  const [motivationStyle, setMotivationStyle] = useState<MotivationStyle>(
    initialValues?.motivationStyle ?? 'balanced'
  );

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSelectAccentColor = (hex: string) => {
    const norm = normalizeHex(hex);
    setAccentColor(norm);
    setAccentPulseKey((k) => k + 1);
    onPreviewAccentColor?.(norm);
  };

  const handleAddDomain = (custom?: {
    name: string;
    icon: DomainIconKey;
    color: DomainColor;
  }) => {
    const targetName = (custom ? custom.name : newDomainName).trim();
    if (!targetName) {
      playSystemSound('warning');
      setErrorMsg('يرجى كتابة اسم المجال أو المادة أولاً.');
      return;
    }
    if (
      domains.some(
        (d) => d.name.trim().toLowerCase() === targetName.toLowerCase()
      )
    ) {
      playSystemSound('warning');
      setErrorMsg('هذا المجال مضاف بالفعل.');
      return;
    }
    setDomains((prev) => [
      ...prev,
      {
        name: targetName,
        color: custom ? custom.color : newDomainColor,
        icon: custom ? custom.icon : newDomainIcon,
        weeklyTargetHours: newDomainHours,
      },
    ]);
    if (!custom) {
      setNewDomainName('');
    }
    setErrorMsg(null);
  };

  const handleRemoveDomain = (idx: number) => {
    setDomains((prev) => prev.filter((_, i) => i !== idx));
  };

  const validateAndNext = () => {
    setErrorMsg(null);
    if (step === 1 && !name.trim()) {
      playSystemSound('warning');
      setErrorMsg('يرجى إدخال اسم اللاعب للمتابعة.');
      return;
    }
    if (step === 2 && !track.trim()) {
      playSystemSound('warning');
      setErrorMsg('يرجى اختيار أو كتابة المسار أو المرحلة الحالية.');
      return;
    }
    if (step === 3 && domains.length === 0) {
      playSystemSound('warning');
      setErrorMsg('أضف مجالاً أو مادة واحدة على الأقل لتوليد مهامك.');
      return;
    }

    if (step < 5) {
      setStepDirection(1);
      setStep((s) => s + 1);
    } else {
      onComplete({
        name: name.trim(),
        track: track.trim(),
        accentColor: normalizeHex(accentColor),
        domains,
        dailyHours,
        peakWindow,
        motivationStyle,
      });
    }
  };

  const stepTitles = [
    'هوية الصياد واللون المميز',
    'المسار والمرحلة',
    'المجالات والمواد الفعلية',
    'ساعات الإنجاز وذروة التركيز',
    'أسلوب التحفيز وبروتوكول النظام',
  ];

  const isPresetSelected = SYSTEM_ACCENT_PRESETS.some(
    (p) => p.hex.toUpperCase() === accentColor.toUpperCase()
  );

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-slate-50 dark:bg-[#07090F] hud-grid-bg hud-scanline-overlay overflow-x-clip">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 sys-accent-border p-5 sm:p-8 hud-glow-accent hud-corner-brackets overflow-hidden"
      >
        {/* Live Signature Accent Frequency Shift Wave */}
        {accentPulseKey > 0 && (
          <motion.div
            key={accentPulseKey}
            aria-hidden="true"
            initial={{ opacity: 0.5, scale: 0.75 }}
            animate={{ opacity: 0, scale: 1.5 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            style={{
              background:
                'radial-gradient(circle, rgba(var(--sys-accent-rgb), 0.32) 0%, rgba(var(--sys-accent-rgb), 0.08) 45%, transparent 72%)',
            }}
            className="pointer-events-none fixed inset-0 z-[70]"
          />
        )}

        {/* Top Header */}
        <div className="relative z-10 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <motion.div
              key={`shield-${step}-${accentPulseKey}`}
              initial={{ scale: 0.85, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="w-10 h-10 rounded-xl sys-accent-soft border flex items-center justify-center shrink-0"
            >
              <Shield className="w-5 h-5" />
            </motion.div>
            <div>
              <div className="text-xs font-semibold sys-accent-text font-mono-num">
                الخطوة {step} من 5
              </div>
              <AnimatePresence mode="wait">
                <motion.h1
                  key={step}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white"
                >
                  {stepTitles[step - 1]}
                </motion.h1>
              </AnimatePresence>
            </div>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="إلغاء معالج التهيئة"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Step Progress Segments */}
        <div className="relative z-10 mt-4 grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map((n) => {
            const active = n <= step;
            return (
              <div
                key={n}
                className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
              >
                <motion.div
                  initial={false}
                  animate={{ scaleX: active ? 1 : 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  style={{ transformOrigin: 'right' }}
                  className="h-full w-full rounded-full sys-accent-fill"
                />
              </div>
            );
          })}
        </div>

        {/* Step Body */}
        <div className="relative z-10 mt-6 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: stepDirection * -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: stepDirection * 20 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
          {step === 1 && (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                أدخل اسمك الحقيقي واختر اللون المميز لطاقة النظام؛ ستتكيّف كامل الواجهة والتوهجات فورياً على هذا التردد اللوني.
              </p>

              <div>
                <label
                  htmlFor="player-name"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
                >
                  اسم اللاعب <span className="text-rose-500">*</span>
                </label>
                <input
                  id="player-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: سيف الدين، سارة، أو اسمك الحقيقي"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[var(--sys-accent)]"
                />
              </div>

              {/* High-Energy HUD Accent Color Selection + Custom Picker */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Palette className="w-4 h-4 sys-accent-text" />
                    <span>اللون المميز للنظام (HUD Accent)</span>
                  </label>
                  <span
                    className="text-xs font-mono-num font-bold sys-accent-text px-2 py-0.5 rounded-lg sys-accent-soft border"
                    dir="ltr"
                  >
                    {accentColor}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SYSTEM_ACCENT_PRESETS.map((preset) => {
                    const selected =
                      accentColor.toUpperCase() === preset.hex.toUpperCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-sound="toggle"
                        onClick={() => handleSelectAccentColor(preset.hex)}
                        className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-right flex items-center justify-between gap-3 transition-all ${
                          selected
                            ? 'sys-accent-soft border-[var(--sys-accent)] shadow-sm'
                            : 'bg-slate-50 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-6 h-6 rounded-lg shrink-0 border border-white/25 shadow-sm"
                            style={{ backgroundColor: preset.hex }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {preset.subtitle}
                            </div>
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 sys-accent-text shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Color Picker */}
                <div
                  className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                    !isPresetSelected
                      ? 'sys-accent-soft'
                      : 'bg-slate-50 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      اختيار لون مخصص بحرية كاملة
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      تلتقط الواجهة أي درجة تختارها وتكيّف التباين للوضع الداكن والنهاري تلقائياً
                    </div>
                  </div>
                  <label className="min-h-[42px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#151C2F] border border-slate-300 dark:border-slate-700 flex items-center gap-2 cursor-pointer shrink-0">
                    <input
                      type="color"
                      aria-label="اختيار لون مخصص للنظام"
                      value={accentColor}
                      onChange={(e) => handleSelectAccentColor(e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer p-0"
                    />
                    <span className="text-xs font-mono-num font-bold text-slate-700 dark:text-slate-200" dir="ltr">
                      {accentColor}
                    </span>
                  </label>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border sys-accent-border p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <span className="font-bold sys-accent-text">
                  قواعد سلطة النظام:
                </span>{' '}
                سيمنحك النظام لقب التأسيس تلقائياً، ولن تُعتمد أي مهمة أو ترقية دون تقديم إثبات إنجاز حقيقي.
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                حدد مرحلتك الدراسية أو مسارك المهني والمهاري الحالي لتخصيص المهام والزنزانات.
              </p>
              <div>
                <label
                  htmlFor="player-track"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
                >
                  المسار / المرحلة <span className="text-rose-500">*</span>
                </label>
                <input
                  id="player-track"
                  type="text"
                  value={track}
                  onChange={(e) => setTrack(e.target.value)}
                  placeholder="اكتب مسارك أو اختر من الخيارات السريعة أدناه"
                  className="w-full min-h-[48px] px-4 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[var(--sys-accent)]"
                />
              </div>
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  خيارات سريعة:
                </div>
                <div className="flex flex-wrap gap-2">
                  {TRACK_SUGGESTIONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      data-sound="toggle"
                      onClick={() => setTrack(item)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                        track === item
                          ? 'sys-accent-soft'
                          : 'bg-slate-100 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                أضف المواد الدراسية أو المهارات أو المجالات الفعلية التي تعمل عليها الآن. لن يفرض النظام أي مجالات مسبقة.
              </p>

              {/* Dynamic add domain form */}
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="domain-name-input"
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      اسم المادة أو المهارة
                    </label>
                    <input
                      id="domain-name-input"
                      type="text"
                      value={newDomainName}
                      onChange={(e) => setNewDomainName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddDomain();
                        }
                      }}
                      placeholder="مثال: الكيمياء العضوية، React، حفظ القرآن..."
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#111625] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[var(--sys-accent)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="domain-hours-input"
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                    >
                      الهدف الأسبوعي (ساعة)
                    </label>
                    <input
                      id="domain-hours-input"
                      type="number"
                      min={1}
                      max={60}
                      value={newDomainHours}
                      onChange={(e) =>
                        setNewDomainHours(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#111625] border border-slate-300 dark:border-slate-700 text-sm font-mono-num text-slate-900 dark:text-white focus:outline-none focus:border-[var(--sys-accent)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      الرمز
                    </label>
                    <select
                      value={newDomainIcon}
                      onChange={(e) =>
                        setNewDomainIcon(e.target.value as DomainIconKey)
                      }
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#111625] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[var(--sys-accent)]"
                    >
                      {DOMAIN_ICON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      لون بطاقة المجال
                    </label>
                    <select
                      value={newDomainColor}
                      onChange={(e) =>
                        setNewDomainColor(e.target.value as DomainColor)
                      }
                      className="w-full min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#111625] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[var(--sys-accent)]"
                    >
                      {DOMAIN_COLOR_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="button"
                  data-sound="primary"
                  onClick={() => handleAddDomain()}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl sys-accent-bg font-bold text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة المجال إلى القائمة</span>
                </button>
              </div>

              {/* Optional quick-add buttons */}
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  إضافة سريعة اختيارية:
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUICK_DOMAIN_SUGGESTIONS.map((s) => {
                    const already = domains.some((d) => d.name === s.name);
                    return (
                      <button
                        key={s.name}
                        type="button"
                        disabled={already}
                        onClick={() => handleAddDomain(s)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#151C2F] text-slate-700 dark:text-slate-300 hover:border-[var(--sys-accent)] disabled:opacity-40 transition-colors flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{s.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Entered domains list */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span>المجالات المضافة ({domains.length})</span>
                </div>
                {domains.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    لم تُضف أي مجالات بعد. اكتب اسم مجالك بالأعلى ثم اضغط إضافة.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {domains.map((dom, idx) => {
                      const accent = getDomainAccentClasses(dom.color);
                      return (
                        <div
                          key={`${dom.name}-${idx}`}
                          className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-[#151C2F] border border-slate-200 dark:border-slate-800 px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${accent.bg} ${accent.text} border ${accent.border}`}
                            >
                              <DomainIcon icon={dom.icon} className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {dom.name}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                                {dom.weeklyTargetHours} ساعة / أسبوع
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveDomain(idx)}
                            aria-label={`حذف ${dom.name}`}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                حدد طاقتك الزمنية اليومية ووقت ذروة التركيز لضبط مدة المهام المقترحة.
              </p>

              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    ساعات الإنجاز اليومية المتاحة
                  </span>
                  <span className="text-lg font-extrabold font-mono-num sys-accent-text">
                    {dailyHours} ساعات
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className="mt-4 w-full cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                  <span>1 س</span>
                  <span>6 س</span>
                  <span>12 س</span>
                </div>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2.5">
                  نافذة ذروة التركيز
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.keys(PEAK_WINDOW_LABELS) as PeakWindow[]).map(
                    (key) => (
                      <button
                        key={key}
                        type="button"
                        data-sound="toggle"
                        onClick={() => setPeakWindow(key)}
                        className={`min-h-[48px] px-4 py-3 rounded-xl border text-right text-sm font-semibold flex items-center justify-between transition-colors ${
                          peakWindow === key
                            ? 'sys-accent-soft'
                            : 'bg-slate-50 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        <span>{PEAK_WINDOW_LABELS[key]}</span>
                        {peakWindow === key && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    )
                  )}
                </div>
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <div>
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2.5">
                  أسلوب التحفيز المفضل
                </div>
                <div className="space-y-2.5">
                  {(Object.keys(MOTIVATION_LABELS) as MotivationStyle[]).map(
                    (key) => (
                      <button
                        key={key}
                        type="button"
                        data-sound="toggle"
                        onClick={() => setMotivationStyle(key)}
                        className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-right text-sm font-semibold flex items-center justify-between transition-colors ${
                          motivationStyle === key
                            ? 'sys-accent-soft'
                            : 'bg-slate-50 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        <span>{MOTIVATION_LABELS[key]}</span>
                        {motivationStyle === key && (
                          <Check className="w-4 h-4 shrink-0" />
                        )}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 space-y-1.5 text-xs leading-relaxed text-rose-700 dark:text-rose-200">
                <div className="font-extrabold text-rose-600 dark:text-rose-400">
                  بروتوكول العقاب التلقائي للنظام
                </div>
                <p>
                  لا يختار اللاعب عقوبته؛ عند تفويت المهام اليومية أو فشل التحقق من الإثبات، يفرض النظام تلقائياً مهمة إلزامية في منطقة العقاب بمهلة زمنية محددة، ويُقفل استلام المكافآت والترقيات والشفاء حتى تُنجز بإثبات موثق.
                </p>
              </div>
            </>
          )}
            </motion.div>
          </AnimatePresence>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-rose-500/10 border border-rose-500/35 px-4 py-3 text-xs font-semibold text-rose-600 dark:text-rose-400"
          >
            {errorMsg}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-7 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              if (step > 1) {
                setStep((s) => s - 1);
              } else if (onCancel) {
                onCancel();
              }
            }}
            disabled={step === 1 && !onCancel}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <ArrowRight className="w-4 h-4" />
            <span>{step === 1 && onCancel ? 'إلغاء' : 'السابق'}</span>
          </button>

          <button
            type="button"
            data-sound="primary"
            onClick={validateAndNext}
            className="min-h-[48px] px-6 py-2.5 rounded-xl sys-accent-bg font-bold text-sm flex items-center gap-2 transition-all whitespace-nowrap"
          >
            <span>
              {step === 5
                ? isRerun
                  ? 'حفظ وإعادة بناء المهام'
                  : 'توليد نافذة الحالة والانطلاق'
                : 'التالي'}
            </span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
}
