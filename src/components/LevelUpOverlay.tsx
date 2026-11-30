import { Award, ShieldAlert, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { HunterRank } from '../types/system';

export interface LevelUpInfo {
  fromLevel: number;
  toLevel: number;
  rankedUp: boolean;
  fromRank: HunterRank;
  toRank: HunterRank;
  statPointsGained: number;
  skillPointsGained: number;
}

interface LevelUpOverlayProps {
  info: LevelUpInfo | null;
  onClose: () => void;
}

export function LevelUpOverlay({ info, onClose }: LevelUpOverlayProps) {
  if (!info) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm hud-scanline-overlay"
      role="dialog"
      aria-modal="true"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden w-full max-w-md rounded-2xl bg-white dark:bg-[#111625] border border-amber-500/55 dark:border-amber-400/55 p-6 shadow-2xl hud-glow-gold text-center"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 inset-x-10 h-40 rounded-full bg-amber-500/20 blur-2xl hud-aura-pulse"
        />
        <div className="relative mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-600 dark:text-amber-400 hud-aura-pulse">
          {info.rankedUp ? (
            <Award className="w-7 h-7" />
          ) : (
            <Sparkles className="w-7 h-7" />
          )}
        </div>

        <p className="mt-4 text-xs font-semibold tracking-wider text-amber-600 dark:text-amber-400 font-mono-num">
          [ SYSTEM NOTIFICATION ]
        </p>

        <h2 className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-white">
          {info.rankedUp ? 'ترقية رتبة الصياد!' : 'ارتقاء المستوى!'}
        </h2>

        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          ارتفع مستواك من{' '}
          <span className="font-mono-num font-bold text-slate-900 dark:text-white">
            Lv.{info.fromLevel}
          </span>{' '}
          إلى{' '}
          <span className="font-mono-num font-bold text-amber-600 dark:text-amber-400">
            Lv.{info.toLevel}
          </span>
          .
        </p>

        {info.rankedUp && (
          <div className="mt-4 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-center justify-center gap-3 text-sm font-bold">
            <span className="text-slate-500 dark:text-slate-400 font-mono-num">
              {info.fromRank}
            </span>
            <span className="text-amber-500">←</span>
            <span className="text-amber-600 dark:text-amber-300 font-mono-num">
              {info.toRank}
            </span>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 text-right">
          <div className="rounded-xl bg-slate-100 dark:bg-[#151C2F] border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              نقاط تطوير مكتسبة
            </div>
            <div className="mt-1 text-xl font-bold font-mono-num text-sky-600 dark:text-sky-400">
              +{info.statPointsGained}
            </div>
          </div>
          <div className="rounded-xl bg-slate-100 dark:bg-[#151C2F] border border-slate-200 dark:border-slate-800 p-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              نقاط مهارة مكتسبة
            </div>
            <div className="mt-1 text-xl font-bold font-mono-num text-violet-600 dark:text-violet-400">
              +{info.skillPointsGained}
            </div>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
          <ShieldAlert className="w-4 h-4" />
          <span>تم تجديد +30% من طاقتك وخفض الإجهاد تلقائياً</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full min-h-[48px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
        >
          متابعة التطور
        </button>
      </motion.div>
    </div>
  );
}
