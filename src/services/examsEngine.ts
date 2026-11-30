import { DomainItem, ExamQuestion } from '../types/system';
import { uid } from './systemEngine';

interface QuestionTemplate {
  topic: string;
  type: 'mcq' | 'tf';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const DOMAIN_QUESTION_BANKS: Array<{
  keywords: string[];
  questions: QuestionTemplate[];
}> = [
  {
    keywords: ['برمجة', 'كود', 'تطوير', 'تقنية', 'حاسوب', 'react', 'typescript', 'python', 'javascript'],
    questions: [
      {
        topic: 'التعقيد الزمني وهياكل البيانات',
        type: 'mcq',
        prompt: 'ما التعقيد الزمني للبحث الثنائي (Binary Search) في مصفوفة مرتبة طولها n؟',
        options: ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'],
        correctIndex: 1,
        explanation: 'البحث الثنائي ينصّف نطاق البحث في كل خطوة مما يعطي O(log n).',
      },
      {
        topic: 'هياكل البيانات',
        type: 'tf',
        prompt: 'تعتمد بنية المكدس (Stack) على مبدأ آخر ما يدخل هو أول ما يخرج (LIFO).',
        options: ['صحيح', 'خطأ'],
        correctIndex: 0,
        explanation: 'المكدس يعمل بمبدأ LIFO بينما الطابور Queue يعمل بمبدأ FIFO.',
      },
      {
        topic: 'البرمجة الكائنية والمعمارية',
        type: 'mcq',
        prompt: 'أي مبدأ يعني إخفاء التفاصيل الداخلية للكائن وكشف واجهة آمنة فقط؟',
        options: ['التغليف (Encapsulation)', 'التعددية (Polymorphism)', 'الوراثة', 'التكرار'],
        correctIndex: 0,
        explanation: 'التغليف يحمي الحالة الداخلية ويوفر واجهة استخدام محددة.',
      },
      {
        topic: 'الويب وواجهات البرمجة',
        type: 'mcq',
        prompt: 'أي رمز حالة HTTP يدل على نجاح إنشاء مورد جديد عبر طلب POST؟',
        options: ['200 OK', '201 Created', '400 Bad Request', '404 Not Found'],
        correctIndex: 1,
        explanation: 'الرمز 201 يشير تحديداً إلى نجاح إنشاء مورد جديد على الخادم.',
      },
      {
        topic: 'إدارة الأخطاء والاختبارات',
        type: 'tf',
        prompt: 'تُستخدم اختبارات الوحدة (Unit Tests) للتحقق من سلوك دالة أو مكون معزول قبل دمجه.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 0,
        explanation: 'اختبارات الوحدة تفحص أصغر وحدة قابلة للاختبار بشكل مستقل.',
      },
    ],
  },
  {
    keywords: ['رياضيات', 'حساب', 'جبر', 'تفاضل', 'تكامل', 'هندسة', 'إحصاء'],
    questions: [
      {
        topic: 'التفاضل والمشتقات',
        type: 'mcq',
        prompt: 'ما مشتقة الدالة f(x) = 3x² + 5x بالنسبة إلى x؟',
        options: ['6x + 5', '3x + 5', '6x²', 'x³ + 5'],
        correctIndex: 0,
        explanation: 'مشتقة 3x² هي 6x ومشتقة 5x هي 5.',
      },
      {
        topic: 'الجبر والمعادلات',
        type: 'mcq',
        prompt: 'إذا كان المميّز (b² - 4ac) في المعادلة التربيعية سالباً، فما نوع الجذور؟',
        options: ['جذر حقيقي واحد', 'جذران حقيقيان', 'جذران مركبان غير حقيقيين', 'لا توجد حلول نهائياً'],
        correctIndex: 2,
        explanation: 'عندما يكون المميّز أصغر من صفر تكون الجذور مركبة مترافقة.',
      },
      {
        topic: 'المصفوفات',
        type: 'tf',
        prompt: 'ضرب المصفوفات عملية إبدالية دائماً (A × B = B × A).',
        options: ['صحيح', 'خطأ'],
        correctIndex: 1,
        explanation: 'ضرب المصفوفات ليس إبدالياً في الحالة العامة.',
      },
      {
        topic: 'التكامل والمساحات',
        type: 'mcq',
        prompt: 'ما قيمة التكامل غير المحدود للدالة cos(x)؟',
        options: ['-sin(x) + C', 'sin(x) + C', 'tan(x) + C', 'sec²(x) + C'],
        correctIndex: 1,
        explanation: 'مشتقة sin(x) هي cos(x)، لذا تكامل cos(x) هو sin(x) + C.',
      },
      {
        topic: 'الاحتمالات والإحصاء',
        type: 'tf',
        prompt: 'مجموع احتمالات جميع النتائج الممكنة في فضاء العينة يساوي دائماً 1.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 0,
        explanation: 'من بديهيات الاحتمالات أن مجموع احتمالات كل الحوادث الأولية يساوي 1.',
      },
    ],
  },
  {
    keywords: ['عربية', 'عربي', 'نحو', 'بلاغة', 'أدب', 'لغة عربية'],
    questions: [
      {
        topic: 'النحو والإعراب',
        type: 'mcq',
        prompt: 'ما علامة نصب جمع المؤنث السالم في اللغة العربية؟',
        options: ['الفتحة الظاهرة', 'الكسرة نيابة عن الفتحة', 'الياء', 'الألف'],
        correctIndex: 1,
        explanation: 'يُنصب جمع المؤنث السالم بالكسرة نيابةً عن الفتحة.',
      },
      {
        topic: 'البلاغة والبيان',
        type: 'mcq',
        prompt: 'عند حذف المشبه به وذكر شيء من لوازمه، ما نوع الصورة البيانية؟',
        options: ['تشبيه بليغ', 'استعارة مكنية', 'استعارة تصريحية', 'كناية'],
        correctIndex: 1,
        explanation: 'الاستعارة المكنية يُذكر فيها المشبه ويُحذف المشبه به مع الإتيان بلازمة من لوازمه.',
      },
      {
        topic: 'الممنوع من الصرف',
        type: 'tf',
        prompt: 'يُجر الممنوع من الصرف بالفتحة نيابة عن الكسرة ما لم يُضف أو يقترن بأل.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 0,
        explanation: 'تلك هي القاعدة الأساسية للممنوع من الصرف في حالة الجر.',
      },
      {
        topic: 'الأفعال الناسخة',
        type: 'mcq',
        prompt: 'ماذا تفعل "إنّ" وأخواتها في الجملة الاسمية؟',
        options: [
          'ترفع المبتدأ وتنصب الخبر',
          'تنصب المبتدأ وترفع الخبر',
          'ترفع المبتدأ والخبر',
          'تجزم المبتدأ',
        ],
        correctIndex: 1,
        explanation: 'إنّ وأخواتها حروف ناسخة تنصب المبتدأ ويُسمى اسمها وترفع الخبر.',
      },
      {
        topic: 'الإملاء والهمزات',
        type: 'tf',
        prompt: 'تُكتب الهمزة المتوسطة على واو إذا كانت مضمومة وما قبلها مكسوراً.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 1,
        explanation: 'الكسرة أقوى الحركات، فإذا ما قبلها مكسور تُكتب على نبرة (ياء) مثل: فِئُون.',
      },
    ],
  },
  {
    keywords: ['فيزياء', 'كيمياء', 'علوم', 'أحياء'],
    questions: [
      {
        topic: 'قوانين الحركة والطاقة',
        type: 'mcq',
        prompt: 'وفق قانون نيوتن الثاني، ما العلاقة بين القوة والكتلة والتسارع؟',
        options: ['F = m / a', 'F = m × a', 'F = m + a', 'F = a / m'],
        correctIndex: 1,
        explanation: 'القوة المحصلة تساوي حاصل ضرب الكتلة في التسارع.',
      },
      {
        topic: 'الكهرباء والمقاومة',
        type: 'mcq',
        prompt: 'ما وحدة قياس المقاومة الكهربائية في النظام الدولي؟',
        options: ['الفولت', 'الأمبير', 'الأوم', 'الواط'],
        correctIndex: 2,
        explanation: 'المقاومة الكهربائية تُقاس بوحدة الأوم (Ω).',
      },
      {
        topic: 'بنية الذرة والروابط',
        type: 'tf',
        prompt: 'في الرابطة التساهمية تتشارك الذرات في الإلكترونات بدلاً من نقلها كلياً.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 0,
        explanation: 'الرابطة التساهمية تقوم على المشاركة الإلكترونية بين الذرات.',
      },
      {
        topic: 'الموجات والضوء',
        type: 'tf',
        prompt: 'تحتاج الموجات الكهرومغناطيسية إلى وسط مادي لكي تنتقل فيه.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 1,
        explanation: 'الموجات الكهرومغناطيسية تنتقل في الفراغ بسرعة الضوء ولا تحتاج وسطاً مادياً.',
      },
      {
        topic: 'الحرارة والديناميكا',
        type: 'mcq',
        prompt: 'أي كمية تصف متوسط الطاقة الحركية لجزيئات المادة؟',
        options: ['الضغط', 'درجة الحرارة', 'الكثافة', 'الحجم'],
        correctIndex: 1,
        explanation: 'درجة الحرارة هي مقياس لمتوسط الطاقة الحركية للجزيئات.',
      },
    ],
  },
  {
    keywords: ['إنجليزية', 'انجليزي', 'english', 'لغات'],
    questions: [
      {
        topic: 'الأزمنة والقواعد',
        type: 'mcq',
        prompt: 'أي صيغة صحيحة للتعبير عن حدث بدأ في الماضي وما زال مستمراً حتى الآن؟',
        options: [
          'Simple Past',
          'Present Perfect Continuous',
          'Future Simple',
          'Past Perfect',
        ],
        correctIndex: 1,
        explanation: 'المضارع التام المستمر (have/has been + V-ing) يعبر عن استمرارية الحدث حتى الحاضر.',
      },
      {
        topic: 'المبني للمجهول',
        type: 'tf',
        prompt: 'في جملة المبني للمجهول (Passive Voice) يُستخدم الفعل المساعد (be) مع التصريف الثالث للفعل.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 0,
        explanation: 'التركيب الأساسي للمبني للمجهول هو (be + Past Participle).',
      },
      {
        topic: 'حروف الجر',
        type: 'mcq',
        prompt: 'أي حرف جر يُستخدم مع أيام الأسبوع مثل Monday؟',
        options: ['in', 'on', 'at', 'by'],
        correctIndex: 1,
        explanation: 'يُستخدم حرف الجر on مع الأيام والتواريخ المحددة.',
      },
      {
        topic: 'المفردات السياقية',
        type: 'mcq',
        prompt: 'ما المرادف الأقرب لكلمة "Resilient"؟',
        options: ['هش وضعيف', 'مرن وقادر على التعافي', 'مؤقت', 'عشوائي'],
        correctIndex: 1,
        explanation: 'Resilient تعني المرونة والقدرة على الصمود والتعافي السريع.',
      },
      {
        topic: 'الجمل الشرطية',
        type: 'tf',
        prompt: 'تُستخدم الحالة الشرطية الثانية (Second Conditional) للحالات الافتراضية غير المحتملة في الحاضر.',
        options: ['صحيح', 'خطأ'],
        correctIndex: 0,
        explanation: 'تستخدم صيغة If + Past Simple, would + base verb للتعبير عن افتراضات غير واقعية حالياً.',
      },
    ],
  },
];

function buildGenericDomainQuestions(domainName: string): QuestionTemplate[] {
  return [
    {
      topic: `المفاهيم الأساسية في ${domainName}`,
      type: 'mcq',
      prompt: `ما أفضل أسلوب لتثبيت المفاهيم الجديدة أثناء دراسة "${domainName}"؟`,
      options: [
        'القراءة السلبية المتكررة فقط',
        'الاسترجاع النشط (Active Recall) وحل تطبيقات عملية',
        'تأجيل المراجعة حتى آخر يوم',
        'حفظ العناوين دون فهم الروابط',
      ],
      correctIndex: 1,
      explanation: 'الاسترجاع النشط والتطبيق العملي يرفعان الاستبقاء بنسبة تفوق القراءة السلبية.',
    },
    {
      topic: `التطبيق العملي في ${domainName}`,
      type: 'tf',
      prompt: `اختبار نفسك في "${domainName}" دون النظر للملخص يكشف فجوات الفهم الحقيقية بدقة.`,
      options: ['صحيح', 'خطأ'],
      correctIndex: 0,
      explanation: 'الاختبار الذاتي يكشف وهم الإتقان ويحدد مواضع الضعف الفعلية.',
    },
    {
      topic: `تحليل الأخطاء في ${domainName}`,
      type: 'mcq',
      prompt: `عند ارتكاب خطأ متكرر في إحدى مسائل "${domainName}"، ما الإجراء الأكثر فاعلية؟`,
      options: [
        'تجاهل المسألة والانتقال لغيرها',
        'توثيق سبب الخطأ في سجل أخطاء وإعادة حل نظير له',
        'زيادة ساعات السهر دون تركيز',
        'إعادة قراءة نفس الصفحة 10 مرات',
      ],
      correctIndex: 1,
      explanation: 'تحليل سبب الخطأ وإعادة التطبيق يمنعان تكراره في الاختبارات.',
    },
    {
      topic: `التلخيص والربط في ${domainName}`,
      type: 'tf',
      prompt: `تقسيم مادة "${domainName}" إلى جلسات متباعدة (Spaced Repetition) أضعف أثراً من المذاكرة المتواصلة ليوم واحد.`,
      options: ['صحيح', 'خطأ'],
      correctIndex: 1,
      explanation: 'التكرار المتباعد يرسّخ الذاكرة طويلة المدى أفضل من التكديس.',
    },
    {
      topic: `إدارة وقت الاختبار في ${domainName}`,
      type: 'mcq',
      prompt: `كيف تتعامل مع مسألة مستعصية أثناء اختبار موقوت في "${domainName}"؟`,
      options: [
        'الوقوف عندها حتى ينتهي وقت الاختبار',
        'تحديدها والعودة إليها بعد حسم الأسئلة المضمونة',
        'ترك بقية الأسئلة فارغة',
        'تخمين كل الأسئلة منذ البداية',
      ],
      correctIndex: 1,
      explanation: 'حسم الأسئلة المضمونة أولاً يحفظ النقاط والهدوء الذهني.',
    },
  ];
}

export function generateExamForDomain(domain: DomainItem): ExamQuestion[] {
  const lowered = domain.name.toLowerCase();
  const matchedBank = DOMAIN_QUESTION_BANKS.find((bank) =>
    bank.keywords.some((kw) => lowered.includes(kw.toLowerCase()))
  );
  const templates = matchedBank
    ? matchedBank.questions
    : buildGenericDomainQuestions(domain.name);

  return templates.map((tpl) => ({
    id: uid('eq'),
    domainId: domain.id,
    topic: tpl.topic,
    type: tpl.type,
    prompt: tpl.prompt,
    options: tpl.options,
    correctIndex: tpl.correctIndex,
    explanation: tpl.explanation,
  }));
}
