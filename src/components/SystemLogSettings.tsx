import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Award,
  BellOff,
  Check,
  Download,
  Lock,
  Moon,
  RotateCcw,
  Save,
  ScrollText,
  Sliders,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AppState,
  MotivationStyle,
  PeakWindow,
  PlayerProfile,
  SystemLogEntry,
  SystemLogType,
  ThemeMode,
} from '../types/system';
import {
  MOTIVATION_LABELS,
  PEAK_WINDOW_LABELS,
  formatArabicDateTime,
} from '../services/systemEngine';
import { storageRepository } from '../services/storageRepository';
import { playSystemSound } from '../services/soundEffects';
import { SYSTEM_ACCENT_PRESETS, normalizeHex } from '../services/accentTheme';
import { ConfirmModal } from './ConfirmModal';

interface SystemLogSettingsProps {
  player: PlayerProfile;
  logs: SystemLogEntry[];
  theme: ThemeMode;
  accentColor: string;
  soundEnabled: boolean;
  soundVolume: number;
  quietMode: boolean;
  onToggleTheme: (theme: ThemeMode) => void;
  onChangeAccentColor: (hex: string) => void;
  onToggleSound: (enabled: boolean) => void;
  onChangeSoundVolume: (volume: number) => void;
  onToggleQuietMode: (quiet: boolean) => void;
  onUpdateProfile: (updates: {
    name: string;
    track: string;
    dailyHours: number;
    peakWindow: PeakWindow;
    motivationStyle: MotivationStyle;
  }) => void;
  onRerunOnboarding: () => void;
  onImportBackup: (importedState: AppState) => void;
  onResetAll: () => void;
}

const LOG_TYPE_LABELS: Record<SystemLogType, string> = {
  level_up: 'ترقية مستوى',
  rank_up: 'ترقية رتبة',
  title: 'تحديث اللقب',
  proof: 'فحص الإثبات',
  quest: 'مهام',
  penalty: 'عقوبات',
  boss: 'زعماء',
  exam: 'اختبارات ورادار',
  achievement: 'إنجازات',
  overdrive: 'اليقظة القصوى',
  burnout: 'درع الاحتراق',
  rare_dungeon: 'زنزانات نادرة',
  stat: 'إحصائيات',
  skill: 'مهارات',
  observation: 'مراقبة النظام',
  shadow_echo: 'وضع الشبح',
  system: 'النظام',
};

export function SystemLogSettings({
  player,
  logs,
  theme,
  accentColor,
  soundEnabled,
  soundVolume,
  quietMode,
  onToggleTheme,
  onChangeAccentColor,
  onToggleSound,
  onChangeSoundVolume,
  onToggleQuietMode,
  onUpdateProfile,
  onRerunOnboarding,
  onImportBackup,
  onResetAll,
}: SystemLogSettingsProps) {
  const [activeSection, setActiveSection] = useState<'log' | 'settings'>('log');
  const [logFilter, setLogFilter] = useState<string>('all');

  // Settings form state (Title & Punishment are 100% System-governed)
  const [name, setName] = useState(player.name);
  const [track, setTrack] = useState(player.track);
  const [dailyHours, setDailyHours] = useState(player.dailyHours);
  const [peakWindow, setPeakWindow] = useState<PeakWindow>(player.peakWindow);
  const [motivationStyle, setMotivationStyle] = useState<MotivationStyle>(
    player.motivationStyle
  );
  const [savedNotice, setSavedNotice] = useState(false);

  // Backup Import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImportState, setPendingImportState] = useState<AppState | null>(
    null
  );
  const [backupFeedback, setBackupFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Confirm reset modal
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return logs;
    if (logFilter === 'progression') {
      return logs.filter(
        (l) =>
          l.type === 'level_up' ||
          l.type === 'rank_up' ||
          l.type === 'skill' ||
          l.type === 'stat' ||
          l.type === 'achievement'
      );
    }
    if (logFilter === 'authority') {
      return logs.filter((l) => l.type === 'title' || l.type === 'proof');
    }
    return logs.filter((l) => l.type === logFilter);
  }, [logs, logFilter]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateProfile({
      name: name.trim(),
      track: track.trim() || player.track,
      dailyHours,
      peakWindow,
      motivationStyle,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleExportBackup = () => {
    const json = storageRepository.exportStateJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `the-system-backup-${dateStr}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    playSystemSound('success');
    setBackupFeedback({
      ok: true,
      message: 'تم تصدير النسخة الاحتياطية بصيغة JSON بنجاح.',
    });
  };

  const handleImportFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = storageRepository.validateAndImportJson(text);
      if (!result.ok || !result.state) {
        playSystemSound('warning');
        setBackupFeedback({
          ok: false,
          message: result.error ?? 'فشلت قراءة النسخة الاحتياطية.',
        });
        return;
      }
      setBackupFeedback(null);
      setPendingImportState(result.state);
    } catch {
      setBackupFeedback({
        ok: false,
        message: 'تعذرت قراءة الملف المختار.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-[#111625] border border-slate-200 dark:border-slate-800 max-w-md">
        <button
          type="button"
          data-sound="nav"
          onClick={() => setActiveSection('log')}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap border ${
            activeSection === 'log'
              ? 'bg-white dark:bg-[#151C2F] sys-accent-text sys-accent-border shadow-sm'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ScrollText className="w-4 h-4 shrink-0" />
          <span>سجل النظام ({logs.length})</span>
        </button>

        <button
          type="button"
          data-sound="nav"
          onClick={() => setActiveSection('settings')}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap border ${
            activeSection === 'settings'
              ? 'bg-white dark:bg-[#151C2F] sys-accent-text sys-accent-border shadow-sm'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sliders className="w-4 h-4 shrink-0" />
          <span>إعدادات النظام</span>
        </button>
      </div>

      {/* SECTION 1: SYSTEM LOG */}
      {activeSection === 'log' && (
        <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
                سجل أحداث النظام الزمني
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                توثيق صارم لفحص الإثباتات، تغييرات الألقاب، الاختبارات، الإنجازات، وتنبيهات العقاب
              </p>
            </div>

            <select
              value={logFilter}
              onChange={(e) => setLogFilter(e.target.value)}
              aria-label="تصفية السجل"
              className="min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
            >
              <option value="all">جميع الأحداث</option>
              <option value="authority">الألقاب وفحص الإثباتات</option>
              <option value="progression">المستوى والإنجازات والمهارات</option>
              <option value="observation">مراقبة النظام</option>
              <option value="shadow_echo">أرقام وضع الشبح</option>
              <option value="overdrive">اليقظة القصوى (Overdrive)</option>
              <option value="burnout">درع الاحتراق والإرهاق</option>
              <option value="exam">الاختبارات ورادار الضعف</option>
              <option value="quest">المهام اليومية</option>
              <option value="boss">الزنزانات والزعماء</option>
              <option value="rare_dungeon">الزنزانات النادرة والمفاتيح</option>
              <option value="penalty">منطقة العقاب</option>
            </select>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              لا توجد سجلات مطابقة لهذا التصنيف.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredLogs.map((entry) => {
                const isRejectedOrPenalty =
                  entry.type === 'penalty' ||
                  entry.type === 'burnout' ||
                  (entry.type === 'proof' && entry.title.includes('رفض'));
                const typeColor = isRejectedOrPenalty
                  ? 'text-rose-600 dark:text-rose-400'
                  : entry.type === 'level_up' ||
                      entry.type === 'rank_up' ||
                      entry.type === 'title' ||
                      entry.type === 'achievement' ||
                      entry.type === 'overdrive' ||
                      entry.type === 'rare_dungeon' ||
                      entry.type === 'shadow_echo'
                    ? 'text-amber-600 dark:text-amber-400'
                    : entry.type === 'boss' ||
                        entry.type === 'exam' ||
                        entry.type === 'observation'
                      ? 'text-violet-600 dark:text-violet-400'
                      : 'text-sky-600 dark:text-sky-400';

                return (
                  <div
                    key={entry.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className={`font-bold ${typeColor}`}>
                          {LOG_TYPE_LABELS[entry.type]}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">
                          ·
                        </span>
                        <span className="font-mono-num text-slate-500 dark:text-slate-400">
                          {formatArabicDateTime(entry.timestamp)}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                        {entry.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {entry.details}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: SETTINGS */}
      {activeSection === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Edit Player Profile */}
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
          >
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                بيانات الصياد وإعدادات المسار
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                الألقاب ونظام العقوبات تُدار حصرياً من النظام دون تدخل يدوي
              </p>
            </div>

            {/* Read-only System-assigned Title display */}
            <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-amber-500/30 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-600 dark:text-amber-400">
                  <Award className="w-4 h-4" />
                  <span>اللقب الحالي (مُدار حصرياً من النظام)</span>
                </div>
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white">
                {player.title}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {player.titleReason}
              </p>
              {player.titleHistory.length > 1 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    سجل الألقاب السابقة:
                  </div>
                  {player.titleHistory.slice(0, 3).map((th, idx) => (
                    <div
                      key={`${th.title}-${idx}`}
                      className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{th.title}</span>
                      <span className="font-mono-num text-slate-400 shrink-0">
                        {formatArabicDateTime(th.changedAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  الاسم
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  المسار / المرحلة
                </label>
                <input
                  type="text"
                  value={track}
                  onChange={(e) => setTrack(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  الساعات اليومية المتاحة
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={dailyHours}
                  onChange={(e) =>
                    setDailyHours(Math.max(1, Math.min(14, Number(e.target.value) || 1)))
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm font-mono-num text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  ذروة التركيز
                </label>
                <select
                  value={peakWindow}
                  onChange={(e) => setPeakWindow(e.target.value as PeakWindow)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  {(Object.keys(PEAK_WINDOW_LABELS) as PeakWindow[]).map((k) => (
                    <option key={k} value={k}>
                      {PEAK_WINDOW_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                أسلوب التحفيز
              </label>
              <select
                value={motivationStyle}
                onChange={(e) =>
                  setMotivationStyle(e.target.value as MotivationStyle)
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
              >
                {(Object.keys(MOTIVATION_LABELS) as MotivationStyle[]).map(
                  (k) => (
                    <option key={k} value={k}>
                      {MOTIVATION_LABELS[k]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-xl sys-accent-bg text-sm font-bold flex items-center gap-2 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>حفظ التغييرات</span>
              </button>

              {savedNotice && (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Check className="w-4 h-4" />
                  <span>تم حفظ الإعدادات</span>
                </span>
              )}
            </div>
          </form>

          {/* Theme + Backup + System Actions */}
          <div className="lg:col-span-5 space-y-5">
            {/* Appearance Card */}
            <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  مظهر الواجهة (Theme)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  اختر بين واجهة النظام الداكنة أو الوضع النهاري الفاتح
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-sound="toggle"
                  onClick={() => onToggleTheme('dark')}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    theme === 'dark'
                      ? 'sys-accent-soft'
                      : 'bg-slate-100 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>الوضع الداكن HUD</span>
                </button>
                <button
                  type="button"
                  data-sound="toggle"
                  onClick={() => onToggleTheme('day')}
                  className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    theme === 'day'
                      ? 'sys-accent-soft'
                      : 'bg-slate-100 dark:bg-[#151C2F] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>الوضع النهاري</span>
                </button>
              </div>

              {/* System Accent Color Switcher */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    اللون المميز للنظام
                  </span>
                  <span className="font-mono-num sys-accent-text font-bold" dir="ltr">
                    {normalizeHex(accentColor)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {SYSTEM_ACCENT_PRESETS.map((p) => {
                    const active =
                      normalizeHex(accentColor) === p.hex.toUpperCase();
                    return (
                      <button
                        key={p.id}
                        type="button"
                        data-sound="toggle"
                        title={p.name}
                        aria-label={p.name}
                        onClick={() => onChangeAccentColor(p.hex)}
                        className={`w-9 h-9 rounded-xl border-2 transition-transform ${
                          active
                            ? 'scale-110 border-white dark:border-white shadow-md'
                            : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: p.hex }}
                      />
                    );
                  })}
                  <label className="min-h-[36px] px-2.5 rounded-xl bg-slate-100 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-slate-700 dark:text-slate-200">
                    <input
                      type="color"
                      aria-label="تخصيص لون النظام"
                      value={normalizeHex(accentColor)}
                      onChange={(e) => onChangeAccentColor(e.target.value)}
                      className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer p-0"
                    />
                    <span>مخصص</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      محرك الصوت التفاعلي للنظام
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      نغمات هادئة للأزرار والتنقل والارتقاء والتنبيهات
                    </div>
                  </div>
                  <button
                    type="button"
                    data-sound="none"
                    onClick={() => onToggleSound(!soundEnabled)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      soundEnabled
                        ? 'sys-accent-soft'
                        : 'bg-slate-100 dark:bg-[#151C2F] border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {soundEnabled ? (
                      <>
                        <Volume2 className="w-4 h-4" />
                        <span>مفعّل</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="w-4 h-4" />
                        <span>صامت</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Volume Control Slider + Preview */}
                <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label
                      htmlFor="system-sound-volume"
                      className="font-semibold text-slate-700 dark:text-slate-300"
                    >
                      مستوى الصوت
                    </label>
                    <span className="font-mono-num font-bold sys-accent-text">
                      {soundEnabled ? `${Math.round(soundVolume * 100)}%` : '0% (صامت)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      id="system-sound-volume"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      disabled={!soundEnabled}
                      value={Math.round(soundVolume * 100)}
                      onChange={(e) => {
                        const nextVol = Number(e.target.value) / 100;
                        onChangeSoundVolume(nextVol);
                      }}
                      style={{ accentColor: 'var(--sys-accent)' }}
                      className="flex-1 h-9 cursor-pointer disabled:opacity-40"
                    />
                    <button
                      type="button"
                      disabled={!soundEnabled || soundVolume <= 0}
                      data-sound="none"
                      onClick={() =>
                        playSystemSound('verified', soundEnabled, soundVolume)
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-xl sys-accent-soft hover:opacity-90 disabled:opacity-40 border text-[11px] font-bold whitespace-nowrap transition-opacity"
                    >
                      اختبار النغمة
                    </button>
                  </div>
                </div>

                {/* Quiet Mode Toggle for Observation Pings */}
                <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <BellOff className="w-3.5 h-3.5 sys-accent-text" />
                      <span>الوضع الهادئ لإشعارات المراقبة (Quiet Mode)</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      يكتم صوت إشعارات "النظام يراقبك" ويقلص ظهورها أثناء الجلسات
                    </div>
                  </div>
                  <button
                    type="button"
                    data-sound="toggle"
                    onClick={() => onToggleQuietMode(!quietMode)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-colors ${
                      quietMode
                        ? 'sys-accent-soft'
                        : 'bg-white dark:bg-[#151C2F] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {quietMode ? 'هادئ (مفعّل)' : 'عادي'}
                  </button>
                </div>
              </div>
            </section>

            {/* JSON Backup Export & Import */}
            <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  النسخ الاحتياطي والاستعادة
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  احفظ ملف تقدمك كملف JSON أو استعده بأمان على أي جهاز
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl sys-accent-soft hover:opacity-90 border text-xs font-bold flex items-center justify-center gap-2 transition-opacity whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>تصدير نسخة احتياطية</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>استعادة نسخة</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFileSelect}
                  className="sr-only"
                />
              </div>

              {backupFeedback && (
                <div
                  role="status"
                  className={`rounded-xl p-3 text-xs font-semibold flex items-center gap-2 ${
                    backupFeedback.ok
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {backupFeedback.ok ? (
                    <Check className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{backupFeedback.message}</span>
                </div>
              )}
            </section>

            {/* Data & Wizard Management */}
            <section className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  إدارة البيانات والتهيئة
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  أعد تشغيل معالج التهيئة أو امسح كل البيانات للبدء من جديد
                </p>
              </div>

              <button
                type="button"
                onClick={onRerunOnboarding}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#151C2F] hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4 sys-accent-text" />
                <span>إعادة تشغيل معالج التهيئة (5 خطوات)</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/35 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>إعادة ضبط / مسح الكل</span>
              </button>
            </section>
          </div>
        </div>
      )}

      {/* Confirm Import Backup */}
      <ConfirmModal
        open={Boolean(pendingImportState)}
        title="استعادة نسخة احتياطية"
        description={`سيتم استبدال بياناتك الحالية بملف الصياد "${pendingImportState?.player?.name ?? ''}" (المستوى ${pendingImportState?.player?.level ?? 1}). هل ترغب بالمتابعة؟`}
        confirmLabel="تأكيد الاستعادة"
        variant="primary"
        onCancel={() => setPendingImportState(null)}
        onConfirm={() => {
          if (pendingImportState) {
            onImportBackup(pendingImportState);
            setBackupFeedback({
              ok: true,
              message: 'تمت استعادة النسخة الاحتياطية بنجاح.',
            });
          }
          setPendingImportState(null);
        }}
      />

      {/* Confirm Reset All */}
      <ConfirmModal
        open={confirmResetOpen}
        title="إعادة ضبط ومسح كافة البيانات"
        description="سيتم مسح ملف الصياد والمهام والمجالات وسجل النظام من ذاكرة الجهاز نهائياً والعودة إلى شاشة البداية."
        confirmLabel="مسح الكل والبدء من جديد"
        variant="danger"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          onResetAll();
        }}
      />
    </div>
  );
}
