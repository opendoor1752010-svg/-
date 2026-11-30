import { Eye, Sparkles, X } from 'lucide-react';
import { motion } from 'motion/react';
import { ObservationCategory, ObservationPing } from '../types/system';
import { formatArabicDateTime } from '../services/systemEngine';

interface ObservationPingHudProps {
  ping: ObservationPing | null;
  focusedMode: boolean;
  onDismiss: () => void;
}

const CATEGORY_LABELS: Record<ObservationCategory, string> = {
  pacing_hesitation: 'رصد التباطؤ',
  swift_streak: 'رصد الإيقاع الحاد',
  deadline_watch: 'مراقبة المهل',
  perception_insight: 'بصيرة الإدراك PER',
  consistency: 'مراقبة النظام',
};

export function ObservationPingHud({
  ping,
  focusedMode,
  onDismiss,
}: ObservationPingHudProps) {
  if (!ping) return null;

  // During active timed quizzes/dungeons/focus timer, render only a slim non-blocking top HUD strip
  if (focusedMode) {
    return (
      <div className="fixed top-2 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:max-w-lg z-[60] pointer-events-none">
        <motion.div
          key={ping.id}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          role="status"
          className="pointer-events-auto rounded-xl bg-slate-950/92 text-white border sys-accent-border px-3 py-2 shadow-lg backdrop-blur-md flex items-center justify-between gap-2.5 text-[11px]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="w-3.5 h-3.5 sys-accent-text shrink-0" />
            <span className="font-bold truncate">{ping.message}</span>
          </div>
          <button
            type="button"
            data-sound="none"
            onClick={onDismiss}
            aria-label="إغلاق إشعار المراقبة"
            className="min-w-[28px] min-h-[28px] rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-300 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <motion.aside
      key={ping.id}
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      role="status"
      aria-label="إشعار مراقبة النظام"
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:right-6 lg:right-72 sm:max-w-md z-40 rounded-2xl bg-white/95 dark:bg-[#0B0E17]/95 border sys-accent-border p-3.5 sm:p-4 shadow-2xl backdrop-blur-md hud-glow-accent"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl sys-accent-soft border flex items-center justify-center shrink-0 mt-0.5">
            {ping.category === 'perception_insight' ? (
              <Sparkles className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold sys-accent-text">
              <span>[ SYSTEM OBSERVATION ]</span>
              <span>·</span>
              <span>{CATEGORY_LABELS[ping.category]}</span>
            </div>
            <p className="mt-1 text-xs font-extrabold text-slate-900 dark:text-white leading-relaxed">
              {ping.message}
            </p>
            {ping.subtext && (
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                {ping.subtext}
              </p>
            )}
            <div className="mt-1.5 text-[10px] font-mono-num text-slate-400">
              {formatArabicDateTime(ping.createdAt)}
            </div>
          </div>
        </div>

        <button
          type="button"
          data-sound="none"
          onClick={onDismiss}
          aria-label="إغلاق إشعار المراقبة"
          className="min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </motion.aside>
  );
}
