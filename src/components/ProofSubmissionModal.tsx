import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  FileText,
  Paperclip,
  ShieldCheck,
  Timer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ProofAttachment,
  QuestProof,
  SystemProofSeal,
} from '../types/system';
import {
  analyzeWrittenProof,
  buildSystemProofSeal,
} from '../services/systemEngine';
import { SystemProofSealCard } from './SystemProofSealCard';

export interface ProofTarget {
  kind: 'quest' | 'penalty' | 'milestone';
  id: string;
  bossId?: string;
  title: string;
  estimatedMinutes: number;
  minFocusRequired?: number;
  focusMinutesLogged: number;
  existingProof: QuestProof;
}

interface ProofSubmissionModalProps {
  target: ProofTarget | null;
  onClose: () => void;
  onSubmitProof: (payload: {
    target: ProofTarget;
    summaryText: string;
    attachment?: ProofAttachment;
  }) => { verified: boolean; reason: string; proof?: QuestProof };
  onLaunchFocusForTarget?: (target: ProofTarget) => void;
}

async function readAttachmentSafely(file: File): Promise<ProofAttachment> {
  if (file.type.startsWith('image/')) {
    const dataUrl = await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : undefined;
        if (!result) return resolve(undefined);
        const img = new Image();
        img.onload = () => {
          const maxDim = 720;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return resolve(result.slice(0, 200000));
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = () => resolve(undefined);
        img.src = result;
      };
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(file);
    });

    return {
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      previewDataUrl: dataUrl,
    };
  }

  return {
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
  };
}

export function ProofSubmissionModal({
  target,
  onClose,
  onSubmitProof,
  onLaunchFocusForTarget,
}: ProofSubmissionModalProps) {
  const [summaryText, setSummaryText] = useState('');
  const [attachment, setAttachment] = useState<ProofAttachment | undefined>(
    undefined
  );
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [activeSeal, setActiveSeal] = useState<SystemProofSeal | null>(null);

  useEffect(() => {
    if (target) {
      setSummaryText(target.existingProof.summaryText ?? '');
      setAttachment(target.existingProof.attachment);
      setReviewing(false);
      setActiveSeal(target.existingProof.seal ?? null);
      setFeedbackError(
        target.existingProof.status === 'rejected'
          ? (target.existingProof.rejectionReason ?? 'تم رفض الإثبات السابق.')
          : null
      );
    }
  }, [target]);

  if (!target) return null;

  const analysis = analyzeWrittenProof(summaryText);
  const minFocusRequired =
    target.minFocusRequired ??
    Math.max(5, Math.floor(target.estimatedMinutes * 0.5));
  const focusMet = target.focusMinutesLogged >= minFocusRequired;
  const isVerifiedSettled = activeSeal?.verdict === 'verified';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFeedbackError('حجم الملف يتجاوز الحد الأقصى المسموح (5 ميجابايت).');
      return;
    }
    setUploading(true);
    setFeedbackError(null);
    try {
      const processed = await readAttachmentSafely(file);
      setAttachment(processed);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reviewing || isVerifiedSettled) return;

    setFeedbackError(null);
    setReviewing(true);
    setActiveSeal(
      buildSystemProofSeal({
        verdict: 'pending_review',
        channelsUsed: ['قنوات التحقق المرفقة'],
        reason:
          'يقوم النظام بفحص صدق المخرجات والمرفقات وسجل التركيز قبل إصدار الختم الرسمي...',
      })
    );

    window.setTimeout(() => {
      const res = onSubmitProof({
        target,
        summaryText,
        attachment,
      });
      setReviewing(false);
      if (res.proof?.seal) {
        setActiveSeal(res.proof.seal);
      } else {
        setActiveSeal(
          buildSystemProofSeal({
            verdict: res.verified ? 'verified' : 'rejected',
            channelsUsed: [],
            reason: res.reason,
          })
        );
      }
      if (!res.verified) {
        setFeedbackError(res.reason);
      } else {
        setFeedbackError(null);
      }
    }, 450);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm hud-scanline-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-modal-title"
    >
      <motion.form
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:sys-accent-border p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto hud-glow-accent"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl sys-accent-soft border flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold sys-accent-text">
                بوابة التحقق وختم النظام الرسمي
              </div>
              <h3
                id="proof-modal-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate"
              >
                {target.title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          لا يعتمد النظام الإكمال الشكلي. قدّم دليلاً فعلياً واحداً على الأقل: ملخصاً تفصيلياً للمخرجات، أو مرفقاً/صورة للحل، أو سجل جلسة تركيز مكتملة ليصدر النظام ختمه الرسمي.
        </p>

        {/* System Seal Status Card (Pending Review / Verified / Rejected) */}
        {activeSeal && <SystemProofSealCard seal={activeSeal} />}
        {!activeSeal && feedbackError && (
          <SystemProofSealCard
            seal={buildSystemProofSeal({
              verdict: 'rejected',
              channelsUsed: [],
              reason: feedbackError,
            })}
          />
        )}

        {!isVerifiedSettled && (
          <>
            {/* Channel 1: Written Output */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <label
                  htmlFor="proof-summary-input"
                  className="text-slate-700 dark:text-slate-200"
                >
                  1. ملخص الإنجاز والمخرجات الفعلية
                </label>
                <span
                  className={`font-mono-num ${
                    analysis.valid
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {analysis.wordCount} / 5 كلمات · {analysis.charCount} / 24 حرفاً
                </span>
              </div>
              <textarea
                id="proof-summary-input"
                rows={3}
                disabled={reviewing}
                value={summaryText}
                onChange={(e) => setSummaryText(e.target.value)}
                placeholder="اشرح ما أنجزته بالتحديد (مثال: حللت 4 مسائل في البحث الثنائي وكتبت كود الاختبار وتحقق من تعقيد O(log n))..."
                className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-500 disabled:opacity-60"
              />
            </div>

            {/* Channel 2: File / Image Attachment */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                2. إرفاق ملف أو لقطة شاشة للعمل المنجز
              </div>

              {!attachment ? (
                <label className="min-h-[56px] px-4 py-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0E17] hover:border-slate-400 cursor-pointer flex items-center justify-center gap-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 transition-colors">
                  <Upload className="w-4 h-4 sys-accent-text" />
                  <span>
                    {uploading ? 'جاري معالجة الملف...' : 'اختر صورة أو ملف إثبات (PDF, PNG, JPG, TXT)'}
                  </span>
                  <input
                    type="file"
                    disabled={reviewing}
                    accept="image/*,.pdf,.txt,.md,.js,.ts,.py,.doc,.docx"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>
              ) : (
                <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border sys-accent-border p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {attachment.previewDataUrl ? (
                      <img
                        src={attachment.previewDataUrl}
                        alt={attachment.name}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg sys-accent-soft flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5 sys-accent-text shrink-0" />
                        <span className="truncate">{attachment.name}</span>
                      </div>
                      <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                        {Math.max(1, Math.round(attachment.sizeBytes / 1024))} KB
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={reviewing}
                    onClick={() => setAttachment(undefined)}
                    aria-label="إزالة المرفق"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Channel 3: Focus Session Log */}
            {target.kind !== 'milestone' && (
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Timer
                    className={`w-5 h-5 shrink-0 ${
                      focusMet ? 'text-emerald-500' : 'text-violet-500'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      3. سجل جلسة التركيز المرتبطة
                    </div>
                    <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                      المسجل: {target.focusMinutesLogged} د / الحد الأدنى:{' '}
                      {minFocusRequired} د
                    </div>
                  </div>
                </div>

                {focusMet ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>جلسة موثقة</span>
                  </span>
                ) : (
                  onLaunchFocusForTarget && (
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => {
                        onClose();
                        onLaunchFocusForTarget(target);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold whitespace-nowrap transition-colors"
                    >
                      بدء جلسة تركيز
                    </button>
                  )
                )}
              </div>
            )}
          </>
        )}

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          {isVerifiedSettled ? (
            <button
              type="button"
              data-sound="primary"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>تم الختم — إغلاق والعودة</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={reviewing}
                onClick={onClose}
                className="min-h-[44px] px-5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={reviewing || uploading}
                data-sound="none"
                className="min-h-[46px] px-6 py-2.5 rounded-xl sys-accent-bg text-sm font-extrabold flex items-center justify-center gap-2 transition-all disabled:opacity-60"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{reviewing ? 'قيد فحص النظام...' : 'إرسال للتحقق والاعتماد'}</span>
              </button>
            </>
          )}
        </div>
      </motion.form>
    </div>
  );
}
