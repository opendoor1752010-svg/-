import { Clock, Crown, Ghost, Sparkles, Trophy, Zap } from 'lucide-react';
import { motion } from 'motion/react';
import { formatDurationSecondsArabic } from '../services/rareDungeonEngine';
import { DungeonShadowComparison } from '../services/shadowEchoEngine';

export interface RareDungeonClearInfo {
  dungeonName: string;
  rank: 'A' | 'S';
  durationSeconds: number;
  scorePct: number;
  correctCount: number;
  totalQuestions: number;
  gainedExp: number;
  statPoints: number;
  skillPoints: number;
  staminaRestore: number;
  fatigueDrop: number;
  activatesOverdrive: boolean;
  shadowComparison?: DungeonShadowComparison;
}

interface RareDungeonClearOverlayProps {
  info: RareDungeonClearInfo | null;
  onClose: () => void;
}

export function RareDungeonClearOverlay({
  info,
  onClose,
}: RareDungeonClearOverlayProps) {
  if (!info) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md hud-scanline-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rare-dungeon-clear-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-[#111625] border-2 border-amber-500/70 p-6 sm:p-8 shadow-2xl hud-glow-gold text-center overflow-hidden max-h-[92vh] overflow-y-auto"
      >
        {/* Ambient Celebration Halo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 inset-x-8 h-48 rounded-full bg-amber-500/25 blur-3xl hud-aura-pulse"
        />

        <motion.div
          initial={{ scale: 0.6, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative mx-auto w-20 h-20 rounded-2xl bg-amber-500/20 border border-amber-400/60 flex items-center justify-center text-amber-500 shadow-xl"
        >
          <Crown className="w-10 h-10" />
        </motion.div>

        <p className="relative mt-5 text-xs font-extrabold tracking-widest text-amber-600 dark:text-amber-400 font-mono-num">
          [ SYSTEM DUNGEON CLEAR · {info.rank}-RANK ]
        </p>

        <h2
          id="rare-dungeon-clear-title"
          className="relative mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight"
        >
          تم إنهاء الزنزانة: {info.dungeonName}
        </h2>

        <div className="relative mt-4 flex flex-wrap items-center justify-center gap-3 text-xs font-mono-num">
          <span className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 font-bold inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 sys-accent-text" />
            <span>الوقت المستغرق: {formatDurationSecondsArabic(info.durationSeconds)}</span>
          </span>
          <span className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-extrabold inline-flex items-center gap-1.5">
            <Trophy className="w-4 h-4" />
            <span>
              الدقة: {info.scorePct}% ({info.correctCount}/{info.totalQuestions})
            </span>
          </span>
        </div>

        {/* Varied Substantial Rewards */}
        <div className="relative mt-6 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">خبرة</div>
            <div className="mt-1 text-lg sm:text-xl font-extrabold font-mono-num text-amber-600 dark:text-amber-300">
              +{info.gainedExp}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">نقاط تطوير</div>
            <div className="mt-1 text-lg sm:text-xl font-extrabold font-mono-num sys-accent-text">
              +{info.statPoints}
            </div>
          </div>
          <div className="rounded-xl bg-violet-500/10 border border-violet-500/30 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">نقاط مهارة</div>
            <div className="mt-1 text-lg sm:text-xl font-extrabold font-mono-num text-violet-600 dark:text-violet-300">
              +{info.skillPoints}
            </div>
          </div>
        </div>

        <div className="relative mt-4 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-700 dark:text-slate-200 flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            استعادة +{info.staminaRestore} طاقة وتخفيض -{info.fatigueDrop}% إرهاق
          </span>
          {info.activatesOverdrive && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 font-extrabold">
              <Zap className="w-3.5 h-3.5" />
              تفعيل اليقظة القصوى
            </span>
          )}
        </div>

        {info.shadowComparison && (
          <div
            className={`relative mt-3 rounded-xl border p-3 text-xs text-right space-y-1 ${
              info.shadowComparison.recordBeaten
                ? 'bg-amber-500/10 border-amber-500/45 text-amber-800 dark:text-amber-200'
                : 'bg-violet-500/10 border-violet-500/35 text-violet-800 dark:text-violet-200'
            }`}
          >
            <div className="font-extrabold flex items-center gap-1.5">
              <Ghost className="w-4 h-4 shrink-0" />
              <span>وضع الشبح: {info.shadowComparison.headline}</span>
            </div>
            <p className="leading-relaxed opacity-90">
              {info.shadowComparison.details}
            </p>
          </div>
        )}

        <button
          type="button"
          data-sound="primary"
          onClick={onClose}
          className="relative mt-6 w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow-lg"
        >
          استلام الغنائم والعودة للنظام
        </button>
      </motion.div>
    </div>
  );
}
