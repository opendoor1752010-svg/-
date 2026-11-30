import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { PlayerProfile } from '../types/system';

interface BootScreenProps {
  hasExistingPlayer: boolean;
  existingPlayer: PlayerProfile | null;
  onStartOnboarding: () => void;
  onContinueExisting: () => void;
}

export function BootScreen({
  hasExistingPlayer,
  existingPlayer,
  onStartOnboarding,
  onContinueExisting,
}: BootScreenProps) {
  const [phase, setPhase] = useState<'booting' | 'ready'>('booting');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (hasExistingPlayer) {
        onContinueExisting();
      } else {
        setPhase('ready');
      }
    }, 1050);

    return () => window.clearTimeout(timer);
  }, [hasExistingPlayer, onContinueExisting]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-slate-50 dark:bg-[#07090F] hud-grid-bg hud-scanline-overlay overflow-x-clip">
      <AnimatePresence mode="wait">
        {phase === 'booting' ? (
          <motion.div
            key="booting"
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.03, y: -8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#111625] border sys-accent-border p-6 sm:p-8 hud-glow-accent hud-scan-beam hud-corner-brackets text-center"
          >
            <div className="relative mx-auto w-14 h-14 flex items-center justify-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-2xl border border-dashed sys-accent-border opacity-60"
              />
              <motion.div
                animate={{ scale: [1, 1.06, 1] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                className="w-12 h-12 rounded-xl sys-accent-soft border flex items-center justify-center relative z-10"
              >
                <Terminal className="w-6 h-6" />
              </motion.div>
            </div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.55, 1, 0.55] }}
              transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              className="mt-5 font-mono-num text-sm font-bold tracking-wider sys-accent-text relative z-10"
              dir="ltr"
            >
              [SYSTEM INITIALIZING...]
            </motion.p>

            <h1 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white relative z-10">
              نظام اليقظة // THE SYSTEM
            </h1>

            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 relative z-10">
              {hasExistingPlayer && existingPlayer
                ? `جاري استعادة ملف الصياد: ${existingPlayer.name}`
                : 'جاري تهيئة نافذة الحالة ومزامنة سجلات النظام...'}
            </p>

            <div className="mt-6 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden relative z-10">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.95, ease: [0.16, 1, 0.3, 1] }}
                style={{ transformOrigin: 'right' }}
                className="h-full w-full sys-accent-fill"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (hasExistingPlayer) {
                  onContinueExisting();
                } else {
                  setPhase('ready');
                }
              }}
              className="mt-5 min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors relative z-10"
            >
              تخطي التمهيد
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="ready"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 sys-accent-border p-6 sm:p-8 hud-glow-accent hud-scan-beam hud-corner-brackets"
          >
            <div className="relative z-10 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div>
                <p
                  className="text-xs font-semibold sys-accent-text font-mono-num"
                  dir="ltr"
                >
                  SOLO SYSTEM
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white text-balance">
                  THE SYSTEM // نظام اليقظة
                </h1>
              </div>
              <motion.div
                initial={{ scale: 0.8, rotate: -8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="w-12 h-12 rounded-2xl sys-accent-soft border flex items-center justify-center shrink-0 hud-aura-pulse"
              >
                <ShieldCheck className="w-6 h-6" />
              </motion.div>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08, duration: 0.28 }}
              className="relative z-10 mt-5 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300"
            >
              تم رصد استعدادك للدخول إلى النظام. أجب عن أسئلة التهيئة التكيفية ليبني النظام ملفك الحقيقي، يحدد مجالاتك، ويفرض مهامك وقوانين الانضباط الخاصة بك مباشرة.
            </motion.p>

            <div className="relative z-10 mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600 dark:text-slate-300">
              {[
                {
                  title: 'نافذة الحالة',
                  desc: 'متابعة المستوى والرتبة والطاقة وتوزيع نقاط القوة.',
                },
                {
                  title: 'المهام والزعماء',
                  desc: 'مهام موثقة بالإثبات، منطقة عقاب، وزعماء التحدي.',
                },
                {
                  title: 'حفظ تلقائي محلي',
                  desc: 'تُحفظ كافة بياناتك وإنجازاتك مباشرة على جهازك.',
                },
              ].map((item, idx) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.12 + idx * 0.06,
                    duration: 0.28,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="hud-card-interactive rounded-xl bg-slate-100 dark:bg-[#151C2F] border border-slate-200 dark:border-slate-800 p-3.5"
                >
                  <div className="font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </div>
                  <div className="mt-1 text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </div>
                </motion.div>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.28 }}
              className="relative z-10 mt-7"
            >
              <button
                type="button"
                data-sound="primary"
                onClick={onStartOnboarding}
                className="w-full min-h-[50px] px-6 py-3 rounded-xl sys-accent-bg font-extrabold text-sm flex items-center justify-center gap-2 transition-all whitespace-nowrap shadow-lg"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>بدء التهيئة وإعداد ملفك</span>
                <ArrowLeft className="w-4 h-4 shrink-0" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
