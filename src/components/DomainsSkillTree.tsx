import { useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Edit3,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DomainColor,
  DomainIconKey,
  DomainItem,
  QuestItem,
  SystemSkill,
} from '../types/system';
import {
  DOMAIN_COLOR_OPTIONS,
  DOMAIN_ICON_OPTIONS,
  getDomainAccentClasses,
} from '../services/systemEngine';
import { DomainIcon } from './DomainIcon';
import { ConfirmModal } from './ConfirmModal';

interface DomainsSkillTreeProps {
  domains: DomainItem[];
  quests: QuestItem[];
  skills: SystemSkill[];
  skillPoints: number;
  onAddDomain: (payload: {
    name: string;
    color: DomainColor;
    icon: DomainIconKey;
    weeklyTargetHours: number;
  }) => void;
  onUpdateDomain: (domain: DomainItem) => void;
  onDeleteDomain: (domainId: string) => void;
  onUpgradeSkill: (skillId: string) => void;
}

export function DomainsSkillTree({
  domains,
  quests,
  skills,
  skillPoints,
  onAddDomain,
  onUpdateDomain,
  onDeleteDomain,
  onUpgradeSkill,
}: DomainsSkillTreeProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDomain, setEditingDomain] = useState<DomainItem | null>(null);
  const [dName, setDName] = useState('');
  const [dColor, setDColor] = useState<DomainColor>('cyan');
  const [dIcon, setDIcon] = useState<DomainIconKey>('code');
  const [dHours, setDHours] = useState(6);

  const [deleteTarget, setDeleteTarget] = useState<DomainItem | null>(null);

  const openCreate = () => {
    setEditingDomain(null);
    setDName('');
    setDColor('cyan');
    setDIcon('code');
    setDHours(6);
    setModalOpen(true);
  };

  const openEdit = (dom: DomainItem) => {
    setEditingDomain(dom);
    setDName(dom.name);
    setDColor(dom.color);
    setDIcon(dom.icon);
    setDHours(dom.weeklyTargetHours);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dName.trim()) return;
    if (editingDomain) {
      onUpdateDomain({
        ...editingDomain,
        name: dName.trim(),
        color: dColor,
        icon: dIcon,
        weeklyTargetHours: Math.max(1, dHours),
      });
    } else {
      onAddDomain({
        name: dName.trim(),
        color: dColor,
        icon: dIcon,
        weeklyTargetHours: Math.max(1, dHours),
      });
    }
    setModalOpen(false);
  };

  const tiers: Array<{ tier: 1 | 2 | 3; label: string; desc: string }> = [
    {
      tier: 1,
      label: 'المستوى الأول: قدرات التأسيس',
      desc: 'ترقيات أساسية لرفع الخبرة وتقليل الإجهاد اليومي.',
    },
    {
      tier: 2,
      label: 'المستوى الثاني: مهارات الاختراق',
      desc: 'تتطلب فتح المهارة التأسيسية المرتبطة لتعزيز الهجوم والاستشفاء.',
    },
    {
      tier: 3,
      label: 'المستوى الثالث: سيادة النظام',
      desc: 'قدرات متقدمة لمضاعفة عوائد المهام العليا وتقليص العقوبات.',
    },
  ];

  return (
    <div className="space-y-8">
      {/* DOMAINS SECTION */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              المجالات والمواد ({domains.length})
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              تابع تطور مستواك في كل مجال أو مادة وأدر أهدافك الأسبوعية
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[44px] px-4 py-2 rounded-xl sys-accent-bg text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مجال جديد</span>
          </button>
        </div>

        {domains.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#111625] border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              لا توجد مجالات مضافة حالياً. أضف مجالك الأول لربطه بالمهام والزنزانات.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl sys-accent-bg text-xs font-bold"
            >
              إضافة مجال
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {domains.map((dom) => {
              const accent = getDomainAccentClasses(dom.color);
              const expPct =
                dom.expToNext > 0
                  ? Math.min(100, Math.round((dom.exp / dom.expToNext) * 100))
                  : 0;
              const linkedQuests = quests.filter((q) => q.domainId === dom.id);
              const activeCount = linkedQuests.filter(
                (q) => q.status !== 'claimed'
              ).length;
              const doneCount = linkedQuests.filter(
                (q) => q.status === 'claimed'
              ).length;
              const completedHours = (dom.completedMinutes / 60).toFixed(1);

              return (
                <article
                  key={dom.id}
                  className="rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${accent.bg} ${accent.text} ${accent.border}`}
                        >
                          <DomainIcon icon={dom.icon} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                            {dom.name}
                          </h2>
                          <div className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                            المستوى {dom.level} · {completedHours} /{' '}
                            {dom.weeklyTargetHours} س
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEdit(dom)}
                          aria-label={`تعديل ${dom.name}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-sky-500 hover:bg-sky-500/10 transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(dom)}
                          aria-label={`حذف ${dom.name}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between text-xs font-mono-num mb-1.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          خبرة المجال
                        </span>
                        <span className={accent.text} dir="ltr">
                          {dom.exp} / {dom.expToNext} EXP ({expPct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#0B0E17] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${accent.bar}`}
                          style={{ width: `${expPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                    <span>مهام نشطة: {activeCount}</span>
                    <span>منجزة: {doneCount}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SKILL TREE SECTION */}
      <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              شجرة المهارات والترقيات
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              استثمر نقاط المهارة المكتسبة من المستويات والزعماء لتعزيز قدرات النظام الفعلية
            </p>
          </div>
          <div className="px-4 py-2 rounded-xl bg-violet-500/15 border border-violet-500/35 text-violet-700 dark:text-violet-300 text-xs sm:text-sm font-extrabold font-mono-num whitespace-nowrap self-start sm:self-auto">
            نقاط المهارة المتاحة: {skillPoints}
          </div>
        </div>

        <div className="space-y-6">
          {tiers.map(({ tier, label, desc }) => {
            const tierSkills = skills.filter((s) => s.tier === tier);
            return (
              <div key={tier} className="space-y-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {desc}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {tierSkills.map((sk) => {
                    const prereq = sk.prerequisiteId
                      ? skills.find((p) => p.id === sk.prerequisiteId)
                      : null;
                    const prereqMet = !prereq || prereq.level > 0;
                    const isMax = sk.level >= sk.maxLevel;
                    const canAfford = skillPoints >= sk.costPerLevel;
                    const canUpgrade = prereqMet && !isMax && canAfford;

                    return (
                      <article
                        key={sk.id}
                        className={`rounded-2xl bg-white dark:bg-[#111625] border p-5 flex flex-col justify-between gap-4 ${
                          sk.level > 0
                            ? 'border-violet-500/45 hud-glow-violet'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2 text-xs font-mono-num">
                                <span
                                  className={
                                    sk.level > 0
                                      ? 'text-violet-600 dark:text-violet-400 font-bold'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }
                                >
                                  المستوى {sk.level} / {sk.maxLevel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="sys-accent-text font-bold">
                                  {sk.effectLabel}
                                </span>
                              </div>
                              <h4 className="mt-1.5 text-base font-extrabold text-slate-900 dark:text-white">
                                {sk.name}
                              </h4>
                            </div>

                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                                isMax
                                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-500'
                                  : sk.level > 0
                                    ? 'bg-violet-500/15 border-violet-500/40 text-violet-500'
                                    : !prereqMet
                                      ? 'bg-slate-100 dark:bg-[#0B0E17] border-slate-200 dark:border-slate-800 text-slate-400'
                                      : 'bg-sky-500/10 border-sky-500/30 text-sky-500'
                              }`}
                            >
                              {isMax ? (
                                <Check className="w-5 h-5" />
                              ) : !prereqMet ? (
                                <Lock className="w-5 h-5" />
                              ) : (
                                <Sparkles className="w-5 h-5" />
                              )}
                            </div>
                          </div>

                          <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                            {sk.description}
                          </p>

                          {prereq && !prereqMet && (
                            <p className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                              المتطلب المسبق: فتح مهارة &quot;{prereq.name}&quot; أولاً
                            </p>
                          )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                          <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                            التكلفة: {sk.costPerLevel} نقطة مهارة
                          </span>

                          {isMax ? (
                            <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                              الحد الأقصى مكتمل
                            </span>
                          ) : (
                            <button
                              type="button"
                              data-sound="stat"
                              disabled={!canUpgrade}
                              onClick={() => onUpgradeSkill(sk.id)}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <ArrowUpCircle className="w-4 h-4" />
                              <span>{sk.level === 0 ? 'فتح المهارة' : 'ترقية'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ADD / EDIT DOMAIN MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111625] border border-slate-200 dark:sys-accent-border p-6 shadow-2xl space-y-4 hud-glow-accent"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {editingDomain ? 'تعديل المجال' : 'إضافة مجال جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                اسم المجال / المادة <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={dName}
                onChange={(e) => setDName(e.target.value)}
                placeholder="مثال: الأمن السيبراني، الفيزياء..."
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  الرمز
                </label>
                <select
                  value={dIcon}
                  onChange={(e) => setDIcon(e.target.value as DomainIconKey)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  {DOMAIN_ICON_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  اللون
                </label>
                <select
                  value={dColor}
                  onChange={(e) => setDColor(e.target.value as DomainColor)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                >
                  {DOMAIN_COLOR_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                الهدف الأسبوعي (بالساعات)
              </label>
              <input
                type="number"
                min={1}
                max={70}
                value={dHours}
                onChange={(e) => setDHours(Number(e.target.value) || 1)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0E17] border border-slate-300 dark:border-slate-700 text-sm font-mono-num text-slate-900 dark:text-white"
              />
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2 rounded-xl sys-accent-bg text-sm font-bold"
              >
                {editingDomain ? 'حفظ التعديلات' : 'إضافة المجال'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Domain Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف المجال"
        description={`سيتم حذف "${deleteTarget?.name ?? ''}". هل ترغب بالمتابعة؟`}
        confirmLabel="تأكيد الحذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            onDeleteDomain(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
