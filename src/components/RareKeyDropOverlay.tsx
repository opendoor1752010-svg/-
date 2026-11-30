import { Compass, KeyRound, MapPin, ShieldAlert, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { RareDungeonItem } from '../types/system';

interface RareKeyDropOverlayProps {
  droppedDungeon: RareDungeonItem | null;
  onGoToRareDungeons: () => void;
  onClose: () => void;
}

export function RareKeyDropOverlay({
  droppedDungeon,
  onGoToRareDungeons,
  onClose,
}: RareKeyDropOverlayProps) {
  if (!droppedDungeon) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm hud-scanline-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rare-key-drop-title"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.88, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-[#111625] border border-amber-500/60 dark:border-amber-400/60 p-6 sm:p-7 shadow-2xl hud-glow-gold text-center overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 inset-x-10 h-40 rounded-full bg-amber-500/20 blur-2xl hud-aura-pulse"
        />

        <div className="relative mx-auto w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/45 flex items-center justify-center text-amber-600 dark:text-amber-300 shadow-lg">
          <KeyRound className="w-8 h-8" />
        </div>

        <p className="relative mt-4 text-xs font-extrabold tracking-wider text-amber-600 dark:text-amber-400 font-mono-num">
          [ سقوط عنصر نادر من النظام ]
        </p>

        <h2
          id="rare-key-drop-title"
          className="relative mt-1.5 text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white"
        >
          حصلت على مفتاح زنزانة نادرة!
        </h2>

        <p className="relative mt-1.5 text-xs text-slate-600 dark:text-slate-300">
          تم كشف بوابة سرية عالية الصعوبة بعد إثبات مهمتك: {droppedDungeon.sourceQuestTitle}
        </p>

        <div className="relative mt-5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-4 text-right space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">المفتاح</span>
            <span className="font-extrabold text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {droppedDungeon.keyName} ({droppedDungeon.keyRarity})
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
            <span className="text-slate-500 dark:text-slate-400">اسم الزنزانة</span>
            <span className="font-extrabold text-slate-900 dark:text-white">
              {droppedDungeon.dungeonName} (رتبة {droppedDungeon.rank})
            </span>
          </div>

          <div className="flex items-start justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400 shrink-0 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-rose-500" />
              <span>الموقع داخل التطبيق</span>
            </span>
            <span className="font-bold sys-accent-text text-left">
              {droppedDungeon.locationInApp}
            </span>
          </div>
        </div>

        <div className="relative mt-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>الزنزانة خالية تماماً من العقوبات — يمكنك إعادة دخولها بحرية حتى النصر.</span>
        </div>

        <div className="relative mt-6 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-sound="primary"
            onClick={onGoToRareDungeons}
            className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl sys-accent-bg text-sm font-extrabold flex items-center justify-center gap-2"
          >
            <Compass className="w-4 h-4" />
            <span>الانتقال إلى الزنزانة النادرة</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
          >
            متابعة التصفح
          </button>
        </div>
      </motion.div>
    </div>
  );
}
