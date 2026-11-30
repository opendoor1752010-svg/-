import {
  DifficultyRank,
  DomainItem,
  ExamQuestion,
  PlayerProfile,
  RareDungeonItem,
  RareDungeonReward,
} from '../types/system';
import { uid } from './systemEngine';

export const RARE_DUNGEON_LOCATION =
  'تبويب المهام ← قسم الزنزانات النادرة (المفتوحة بالمفاتيح)';

interface RareQuestionTemplate {
  category: 'cs' | 'math' | 'science' | 'language' | 'logic';
  topic: string;
  type: 'mcq' | 'tf';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const HARD_QUESTION_BANK: RareQuestionTemplate[] = [
  // Computer Science & Algorithms (Hard)
  {
    category: 'cs',
    topic: 'الخوارزميات والتعقيد الحسابي',
    type: 'mcq',
    prompt:
      'إذا كانت خوارزمية فرز مقارنة تعمل في أسوأ حالة بتعقيد O(n log n)، فما الحد الأدنى النظري لعدد المقارنات لفرز 5 عناصر مختلفة؟',
    options: ['5 مقارنات', '7 مقارنات', '10 مقارنات', '12 مقارنة'],
    correctIndex: 1,
    explanation:
      'من شجرة القرارات: ceil(log2(5!)) = ceil(log2(120)) = 7 مقارنات كحد أدنى نظري.',
  },
  {
    category: 'cs',
    topic: 'هياكل البيانات المتقدمة',
    type: 'mcq',
    prompt:
      'في شجرة بحث ثنائية متوازنة (AVL)، ما أقصى ارتفاع ممكن إذا احتوت على 7 عقد؟',
    options: ['2', '3', '4', '6'],
    correctIndex: 1,
    explanation:
      'الارتفاع الأقصى لـ AVL ذات 7 عقد هو 3 حواف (أقل عدد عقد لارتفاع h هو F(h+3)-1؛ عند h=3 يكون الحد الأدنى 7 عقد، والارتفاع يحسب بالحواف أو المستويات).',
  },
  {
    category: 'cs',
    topic: 'البرمجة الديناميكية والرسوم البيانية',
    type: 'mcq',
    prompt:
      'أي خوارزمية تحسب أقصر المسارات بين جميع الأزواج مع السماح بأوزان سالبة (دون دورات سالبة) بتعقيد O(V³)؟',
    options: [
      'ديكسترا (Dijkstra)',
      'فلويد-وارشال (Floyd-Warshall)',
      'كروسكال (Kruskal)',
      'بريم (Prim)',
    ],
    correctIndex: 1,
    explanation:
      'فلويد-وارشال تحل مسألة أقصر مسار لجميع الأزواج وتتعامل مع الأوزان السالبة بتعقيد O(V³).',
  },
  {
    category: 'cs',
    topic: 'أنظمة التشغيل والتزامن',
    type: 'tf',
    prompt:
      'لا يمكن حدوث الجمود (Deadlock) في نظام متعدد الخيوط إذا تحققت 3 شروط فقط من شروط كوفمان الأربعة وغاب شرط الانتظار الدائري.',
    options: ['صحيح', 'خطأ'],
    correctIndex: 0,
    explanation:
      'حدوث Deadlock يستلزم اجتماع الشروط الأربعة معاً؛ كسر أي شرط منها (مثل Circular Wait) يمنعه تماماً.',
  },
  {
    category: 'cs',
    topic: 'قواعد البيانات والمعاملات',
    type: 'mcq',
    prompt:
      'أي ظاهرة تحدث عندما تقرأ معاملة صفوفاً جديدة أضافتها معاملة أخرى وأنهت التزامها (Commit) بين قراءتين متطابقتين؟',
    options: [
      'القراءة المتسخة (Dirty Read)',
      'القراءة الشبحية (Phantom Read)',
      'فقدان التحديث (Lost Update)',
      'تعارض المخطط (Schema Lock)',
    ],
    correctIndex: 1,
    explanation:
      'الـ Phantom Read يظهر عندما تتغير مجموعة الصفوف المطابقة لنفس الشرط بسبب إدراج أو حذف من معاملة ملتزمة أخرى.',
  },

  // Mathematics & Probability (Hard)
  {
    category: 'math',
    topic: 'نظرية الأعداد والباقي',
    type: 'mcq',
    prompt: 'ما باقي قسمة 2¹⁰⁰ على 7؟',
    options: ['1', '2', '4', '6'],
    correctIndex: 1,
    explanation:
      'بما أن 2³ = 8 ≡ 1 (mod 7)، فإن 2¹⁰⁰ = (2³)³³ × 2¹ ≡ 1³³ × 2 = 2 (mod 7).',
  },
  {
    category: 'math',
    topic: 'التحليل والتكامل',
    type: 'mcq',
    prompt: 'ما قيمة النهاية lim(x → 0) [ (sin(3x) - 3x) / x³ ]؟',
    options: ['0', '-9/2', '-27/6', '-3/2'],
    correctIndex: 1,
    explanation:
      'باستخدام مفكوك تايلور: sin(3x) = 3x - (3x)³/6 + ... = 3x - 27x³/6، ومنه النهاية تساوي -27/6 = -9/2.',
  },
  {
    category: 'math',
    topic: 'الجبر الخطي والمصفوفات',
    type: 'tf',
    prompt:
      'إذا كانت A مصفوفة مربعة قابلة للعكس ومحددتها det(A) = 4 من الرتبة 3×3، فإن det(2A⁻¹) = 2.',
    options: ['صحيح', 'خطأ'],
    correctIndex: 0,
    explanation:
      'det(2A⁻¹) = 2³ × det(A⁻¹) = 8 × (1/4) = 2.',
  },
  {
    category: 'math',
    topic: 'التوافيق والاحتمالات',
    type: 'mcq',
    prompt:
      'في صندوق 4 كرات حمراء و3 زرقاء، سُحبت كرتان عشوائياً دون إرجاع. ما احتمال أن تكونا مختلفتي اللون؟',
    options: ['4/7', '12/49', '3/7', '5/7'],
    correctIndex: 0,
    explanation:
      'احتمال (حمراء ثم زرقاء) + (زرقاء ثم حمراء) = (4/7 × 3/6) + (3/7 × 4/6) = 12/42 + 12/42 = 24/42 = 4/7.',
  },

  // Physics & Hard Sciences
  {
    category: 'science',
    topic: 'الديناميكا الحرارية والانتروبيا',
    type: 'mcq',
    prompt:
      'تعمل آلة كارنو الحرارية بين مستودعين عند 600K و300K. ما أقصى كفاءة نظرية ممكنة لها؟',
    options: ['25%', '50%', '66.7%', '75%'],
    correctIndex: 1,
    explanation: 'كفاءة كارنو = 1 - (T_cold / T_hot) = 1 - (300 / 600) = 50%.',
  },
  {
    category: 'science',
    topic: 'الميكانيكا والطاقة',
    type: 'mcq',
    prompt:
      'إذا تضاعفت السرعة المدارية لقمر صناعي في مدار دائري يتطلب حفظ الزخم الزاوي وتغيّر نصف القطر، كيف تتغير طاقته الحركية عند مضاعفة سرعة جسم كتلته ثابتة؟',
    options: [
      'تتضاعف مرتين',
      'تتضاعف 4 مرات',
      'تتضاعف 8 مرات',
      'تقل إلى النصف',
    ],
    correctIndex: 1,
    explanation: 'الطاقة الحركية K = 1/2 mv² تتناسب طردياً مع مربع السرعة.',
  },
  {
    category: 'science',
    topic: 'الكهرومغناطيسية',
    type: 'tf',
    prompt:
      'عند توصيل ثلاث مقاومات متساوية قيمة كل منها 9Ω على التوازي، تصبح المقاومة المكافئة 3Ω.',
    options: ['صحيح', 'خطأ'],
    correctIndex: 0,
    explanation: 'للمقاومات المتساوية على التوازي: R_eq = R / n = 9 / 3 = 3Ω.',
  },

  // Language & Precision Reasoning
  {
    category: 'language',
    topic: 'النحو الدقيق والإعراب',
    type: 'mcq',
    prompt: 'في جملة "لا طالبَ علمٍ مهملٌ"، ما نوع اسم "لا" النافية للجنس وحكمه الإعرابي؟',
    options: [
      'مفرد مبني على الفتح',
      'مضاف منصوب بالفتحة',
      'شبيه بالمضاف مرفوع',
      'خبر مقدم منصوب',
    ],
    correctIndex: 1,
    explanation:
      '"طالبَ علمٍ" مضاف إليه نكرة، لذلك اسم لا النافية للجنس هنا مضاف معرب منصوب بالفتحة الظاهرة.',
  },
  {
    category: 'language',
    topic: 'التركيب الشرطي المتقدم (English)',
    type: 'mcq',
    prompt:
      'أي جملة تستخدم القلب الشرطي (Inverted Third Conditional) بصورة نحوية دقيقة؟',
    options: [
      'Had he studied harder, he would have cleared the gate.',
      'Did he studied harder, he would have cleared the gate.',
      'Were he studied harder, he would clear the gate.',
      'Had he study harder, he would cleared the gate.',
    ],
    correctIndex: 0,
    explanation:
      'في الحالة الشرطية الثالثة عند حذف If، نبدأ بـ Had + الفاعل + التصريف الثالث.',
  },

  // Analytical Logic & System Strategy
  {
    category: 'logic',
    topic: 'الاستدلال المنطقي الصارم',
    type: 'mcq',
    prompt:
      'العبارة المنطقية: "إذا اجتزت الزنزانة، فستحصل على المكافأة". أي عبارة تكافئها منطقياً (Contrapositive)؟',
    options: [
      'إذا حصلت على المكافأة، فقد اجتزت الزنزانة.',
      'إذا لم تجتز الزنزانة، فلن تحصل على المكافأة.',
      'إذا لم تحصل على المكافأة، فإنك لم تجتز الزنزانة.',
      'المكافأة مستحيلة في كل الأحوال.',
    ],
    correctIndex: 2,
    explanation:
      'المكافئ المنطقي لـ (P → Q) هو العكس النقيض (¬Q → ¬P) أي: نفي النتيجة يستلزم نفي الشرط.',
  },
  {
    category: 'logic',
    topic: 'لغز التوزيع والتحدي',
    type: 'mcq',
    prompt:
      'تتنافس 5 فرق في بطولة خروج المغلوب (كل مباراة تخرج فريقاً واحداً). كم عدد المباريات المطلوبة لحسم البطل؟',
    options: ['3 مباريات', '4 مباريات', '5 مباريات', '6 مباريات'],
    correctIndex: 1,
    explanation:
      'لإقصاء n - 1 فريقاً من أصل n فرق حيث كل مباراة تقصي فريقاً واحداً، يلزم 5 - 1 = 4 مباريات.',
  },
  {
    category: 'logic',
    topic: 'مفارقات الاحتمال',
    type: 'tf',
    prompt:
      'في تجربة رمي قطعة نقدية متزنة 3 مرات، احتمال الحصول على صورتين على الأقل يساوي 50%.',
    options: ['صحيح', 'خطأ'],
    correctIndex: 0,
    explanation:
      'الحالات المواتية: (ص،ص،ص)، (ص،ص،ك)، (ص،ك،ص)، (ك،ص،ص) = 4 من أصل 8 = 50%.',
  },
  {
    category: 'logic',
    topic: 'أولوية التنفيذ وتحليل عنق الزجاجة',
    type: 'mcq',
    prompt:
      'إذا كان المشروع يتكون من مسار حرج مدته 14 ساعة ومسار موازٍ مدته 9 ساعات، وتأخرت مهمة في المسار الموازي 3 ساعات، فكم يصبح إجمالي زمن المشروع؟',
    options: ['17 ساعة', '14 ساعة', '12 ساعة', '11 ساعة'],
    correctIndex: 1,
    explanation:
      'المسار الموازي لديه فائض زمني (Float) قدره 5 ساعات؛ تأخر 3 ساعات يبقيه 12 ساعة أي أقل من المسار الحرج (14 ساعة).',
  },
];

interface RareDungeonTemplate {
  templateId: string;
  keyName: string;
  keyCode: string;
  keyRarity: 'نادر' | 'نادر جداً' | 'أسطوري';
  dungeonName: string;
  subtitle: string;
  rank: 'A' | 'S';
  timeLimitSeconds: number;
  baseReward: RareDungeonReward;
}

const RARE_DUNGEON_TEMPLATES: RareDungeonTemplate[] = [
  {
    templateId: 'crimson_throne',
    keyName: 'مفتاح الصدع القرمزي النادر',
    keyCode: 'KEY-CRIMSON-S1',
    keyRarity: 'أسطوري',
    dungeonName: 'قلعة الصدع القرمزي المغلقة',
    subtitle: 'اختبار نخبوي مغلق من 10 تحديات عالية الصعوبة — دون عقوبات عند الإخفاق.',
    rank: 'S',
    timeLimitSeconds: 270,
    baseReward: {
      exp: 340,
      statPoints: 3,
      skillPoints: 2,
      staminaRestore: 40,
      fatigueDrop: 25,
      activatesOverdrive: true,
      bonusLabel: '+3 نقاط تطوير · +2 نقاط مهارة · تفعيل اليقظة القصوى',
    },
  },
  {
    templateId: 'silent_citadel',
    keyName: 'مفتاح العرش الصامت الأثري',
    keyCode: 'KEY-SILENT-A2',
    keyRarity: 'نادر جداً',
    dungeonName: 'متاهة العرش الصامت',
    subtitle: 'بوابة زمنية خفية تختبر سرعة التحليل ودقة المنطق تحت الضغط.',
    rank: 'A',
    timeLimitSeconds: 260,
    baseReward: {
      exp: 280,
      statPoints: 2,
      skillPoints: 2,
      staminaRestore: 35,
      fatigueDrop: 20,
      activatesOverdrive: true,
      bonusLabel: '+2 نقاط تطوير · +2 نقاط مهارة · استعادة طاقة +35',
    },
  },
  {
    templateId: 'broken_matrix_tower',
    keyName: 'مفتاح برج المصفوفات المكسورة',
    keyCode: 'KEY-MATRIX-S3',
    keyRarity: 'أسطوري',
    dungeonName: 'برج المصفوفات المكسورة',
    subtitle: 'طابق محصّن من المسائل الرياضية والخوارزمية الصعبة.',
    rank: 'S',
    timeLimitSeconds: 280,
    baseReward: {
      exp: 370,
      statPoints: 3,
      skillPoints: 1,
      staminaRestore: 45,
      fatigueDrop: 30,
      activatesOverdrive: true,
      bonusLabel: '+3 نقاط تطوير · +1 نقطة مهارة · خفض إرهاق -30%',
    },
  },
  {
    templateId: 'abyss_perception_temple',
    keyName: 'مفتاح معبد الإدراك السحيق',
    keyCode: 'KEY-PERCEPTION-A4',
    keyRarity: 'نادر جداً',
    dungeonName: 'معبد الإدراك السحيق',
    subtitle: 'بوابة مخفية لا تنفتح إلا بنجاح الإثباتات النادرة؛ أعد دخولها بحرية حتى النصر.',
    rank: 'A',
    timeLimitSeconds: 250,
    baseReward: {
      exp: 295,
      statPoints: 2,
      skillPoints: 1,
      staminaRestore: 30,
      fatigueDrop: 22,
      activatesOverdrive: false,
      bonusLabel: '+2 نقاط تطوير · +1 نقطة مهارة · +30 طاقة حيوية',
    },
  },
];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildRareDungeonQuestions(
  domains: DomainItem[],
  count = 10
): ExamQuestion[] {
  const domainNamesJoined = domains.map((d) => d.name.toLowerCase()).join(' ');
  const preferredCategories = new Set<RareQuestionTemplate['category']>(['logic']);

  if (/(برمجة|كود|تقنية|تطوير|حاسوب|react|python|typescript)/.test(domainNamesJoined)) {
    preferredCategories.add('cs');
  }
  if (/(رياضيات|جبر|حساب|تفاضل|تكامل|إحصاء)/.test(domainNamesJoined)) {
    preferredCategories.add('math');
  }
  if (/(فيزياء|كيمياء|علوم|أحياء)/.test(domainNamesJoined)) {
    preferredCategories.add('science');
  }
  if (/(عربي|عربية|نحو|بلاغة|إنجليزي|انجليزي|english|لغة)/.test(domainNamesJoined)) {
    preferredCategories.add('language');
  }

  const prioritized = shuffleArray(
    HARD_QUESTION_BANK.filter((q) => preferredCategories.has(q.category))
  );
  const remaining = shuffleArray(
    HARD_QUESTION_BANK.filter((q) => !preferredCategories.has(q.category))
  );
  const picked = [...prioritized, ...remaining].slice(0, count);
  const fallbackDomainId = domains[0]?.id ?? 'rare_domain';

  return picked.map((tpl) => ({
    id: uid('rq_ex'),
    domainId: fallbackDomainId,
    topic: tpl.topic,
    type: tpl.type,
    prompt: tpl.prompt,
    options: tpl.options,
    correctIndex: tpl.correctIndex,
    explanation: tpl.explanation,
  }));
}

export function maybeDropRareDungeonKey(params: {
  player: PlayerProfile;
  domains: DomainItem[];
  existingRareDungeons: RareDungeonItem[];
  sourceQuestTitle: string;
  difficulty?: DifficultyRank;
}): RareDungeonItem | null {
  const {
    player,
    domains,
    existingRareDungeons,
    sourceQuestTitle,
    difficulty = 'D',
  } = params;

  const activeUnclearedCount = existingRareDungeons.filter(
    (d) => d.status === 'unlocked'
  ).length;
  if (activeUnclearedCount >= 2) {
    return null;
  }

  const diffChance: Record<DifficultyRank, number> = {
    E: 0.16,
    D: 0.2,
    C: 0.26,
    B: 0.34,
    A: 0.42,
    S: 0.52,
  };

  const perBonus = Math.min(0.1, Math.max(0, player.stats.per - 10) * 0.012);
  const totalChance = Math.min(0.65, diffChance[difficulty] + perBonus);
  const pityFirstDrop =
    existingRareDungeons.length === 0 && player.verifiedProofCount >= 4;

  if (!pityFirstDrop && Math.random() > totalChance) {
    return null;
  }

  const usedTemplates = new Set(existingRareDungeons.map((d) => d.templateId));
  const availableTemplates = RARE_DUNGEON_TEMPLATES.filter(
    (t) => !usedTemplates.has(t.templateId)
  );
  const pool =
    availableTemplates.length > 0 ? availableTemplates : RARE_DUNGEON_TEMPLATES;
  const chosen = pool[Math.floor(Math.random() * pool.length)];

  const levelExpBonus = Math.min(180, player.level * 10);
  const scaledReward: RareDungeonReward = {
    ...chosen.baseReward,
    exp: chosen.baseReward.exp + levelExpBonus,
  };

  return {
    id: uid('rare_dg'),
    templateId: chosen.templateId,
    keyName: chosen.keyName,
    keyCode: chosen.keyCode,
    keyRarity: chosen.keyRarity,
    dungeonName: chosen.dungeonName,
    subtitle: chosen.subtitle,
    rank: chosen.rank,
    locationInApp: RARE_DUNGEON_LOCATION,
    sourceQuestTitle,
    droppedAt: new Date().toISOString(),
    timeLimitSeconds: chosen.timeLimitSeconds,
    passThresholdPct: 70,
    questions: buildRareDungeonQuestions(domains, 10),
    status: 'unlocked',
    attemptsCount: 0,
    bestScorePct: 0,
    reward: scaledReward,
  };
}

export function formatDurationSecondsArabic(seconds: number): string {
  const safe = Math.max(1, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs} ثانية`;
  return `${mins} د ${String(secs).padStart(2, '0')} ث`;
}
