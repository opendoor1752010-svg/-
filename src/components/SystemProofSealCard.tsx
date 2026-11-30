import {
  AlertOctagon,
  Award,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Swords,
} from 'lucide-react';
import { SystemProofSeal } from '../types/system';
import { formatArabicDateTime } from '../services/systemEngine';

interface SystemProofSealCardProps {
  seal: SystemProofSeal;
  compact?: boolean;
}

export function SystemProofSealCard({
  seal,
  compact = false,
}: SystemProofSealCardProps) {
  if (seal.verdict === 'pending_review') {
    return (
      <div
        role="status"
        className="rounded-xl bg-sky-500/10 border sys-accent-border p-3.5 space-y-2 hud-glow-accent"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-extrabold sys-accent-text flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{seal.sealTitle}</span>
          </span>
          <span className="font-mono-num text-[11px] font-bold sys-accent-text" dir="ltr">
            {seal.sealCode}
          </span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {seal.reason}
        </p>
      </div>
    );
  }

  if (seal.verdict === 'rejected') {
    return (
      <div
        role="alert"
        className="rounded-xl bg-rose-500/10 border border-rose-500/45 p-3.5 space-y-2 hud-glow-crimson"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-extrabold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
            <AlertOctagon className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{seal.sealTitle}</span>
          </span>
          <span
            className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-300"
            dir="ltr"
          >
            {seal.sealCode}
          </span>
        </div>

        <p className="text-xs text-rose-700 dark:text-rose-200 leading-relaxed">
          {seal.reason}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-rose-500/20 text-[11px] font-mono-num text-rose-600 dark:text-rose-300">
          <span>المكافأة: 0 EXP · قابل لإعادة المحاولة</span>
          <span>{formatArabicDateTime(seal.decidedAt)}</span>
        </div>
      </div>
    );
  }

  // Verified Seal
  const bd = seal.rewardBreakdown;
  const modifiers: string[] = [];
  if (bd) {
    if (bd.intBonusPct) modifiers.push(`INT +${bd.intBonusPct}%`);
    if (bd.strBonusPct) modifiers.push(`STR +${bd.strBonusPct}%`);
    if (bd.agiSpeedBonusPct) modifiers.push(`AGI سرعة +${bd.agiSpeedBonusPct}%`);
    if (bd.perSecretBonusPct) modifiers.push(`PER سري +${bd.perSecretBonusPct}%`);
    if (bd.overdriveBonusPct) modifiers.push(`يقظة قصوى +${bd.overdriveBonusPct}%`);
    if (bd.skillBonusPct) modifiers.push(`مهارات +${bd.skillBonusPct}%`);
    if (bd.fatiguePenaltyPct) modifiers.push(`إرهاق -${bd.fatiguePenaltyPct}%`);
  }

  return (
    <div className="rounded-xl bg-emerald-500/10 dark:bg-emerald-950/30 border border-emerald-500/45 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-500" />
          <span>{seal.sealTitle}</span>
        </span>
        <span
          className="font-mono-num text-[11px] font-extrabold px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
          dir="ltr"
        >
          {seal.sealCode}
        </span>
      </div>

      <div className="text-[11px] text-emerald-800/90 dark:text-emerald-200/90 leading-relaxed">
        {seal.reason}
      </div>

      {seal.channelsUsed.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {seal.channelsUsed.map((ch, idx) => (
            <span
              key={`${ch}-${idx}`}
              className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/70 dark:bg-[#0B0E17] border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[200px]">{ch}</span>
            </span>
          ))}
        </div>
      )}

      {bd && (
        <div
          className={`rounded-lg bg-white/80 dark:bg-[#0B0E17]/90 border border-emerald-500/25 p-2.5 space-y-1.5 text-[11px] ${
            compact ? '' : 'sm:p-3'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num">
            {bd.bossDamageDealt !== undefined ? (
              <span className="font-extrabold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                <Swords className="w-3.5 h-3.5" />
                ضرر الزعيم: -{bd.bossDamageDealt} HP
              </span>
            ) : (
              <span className="font-extrabold text-amber-600 dark:text-amber-300 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                EXP المعتمد: +{bd.finalExp}
                {bd.baseExp !== bd.finalExp ? ` (أساسي ${bd.baseExp})` : ''}
              </span>
            )}

            <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
              {bd.staminaCost !== undefined && bd.staminaCost > 0 && (
                <span>-{bd.staminaCost} طاقة</span>
              )}
              {bd.fatigueGain !== undefined && bd.fatigueGain > 0 && (
                <span>+{bd.fatigueGain}% إرهاق</span>
              )}
              {bd.streakDaysAfter !== undefined && bd.streakDaysAfter > 0 && (
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                  سلسلة {bd.streakDaysAfter} يوم
                </span>
              )}
            </div>
          </div>

          {modifiers.length > 0 && (
            <div className="text-[11px] font-mono-num text-slate-600 dark:text-slate-400">
              المعاملات: {modifiers.join(' · ')}
            </div>
          )}

          {bd.rareKeyDroppedName && (
            <div className="rounded bg-amber-500/15 border border-amber-500/40 px-2 py-1 text-[11px] font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>سقوط مفتاح نادر: {bd.rareKeyDroppedName}</span>
            </div>
          )}

          {!compact && bd.notes && bd.notes.length > 0 && (
            <div className="space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {bd.notes.map((n, i) => (
                <div key={i} className="flex items-center gap-1">
                  <Award className="w-3 h-3 shrink-0 text-emerald-500" />
                  <span>{n}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num text-emerald-700/80 dark:text-emerald-300/80 pt-1 border-t border-emerald-500/20">
        <span>وثيقة نظام معتمدة</span>
        <span>{formatArabicDateTime(seal.decidedAt)}</span>
      </div>
    </div>
  );
}
