import type { Messages } from "./types";

/**
 * Arabic (Modern Standard, Gulf-friendly) catalogue.
 *
 * Typed as `Messages`, so leaving out any key in `en.ts` is a compile error.
 * Plural forms use Arabic's six categories — a `key_zero`/`_one`/`_two`/`_few`
 * variant is picked by `Intl.PluralRules` when a `count` is interpolated, and
 * the base key is the `other` form.
 */
export const ar: Messages = {
  // ── Brand & chrome ──────────────────────────────────────────────────────
  "app.title": "كول بايلوت — مكالمات هاتفية بالذكاء الاصطناعي نيابةً عنك",
  "app.brand": "كول بايلوت",
  "app.loading": "جارٍ التحميل…",
  "app.error": "حدث خطأ ما.",
  "app.reload": "إعادة التحميل",
  "api.timeout": "انتهت مهلة الطلب. يُرجى المحاولة مرة أخرى.",

  "locale.en": "English",
  "locale.ar": "العربية",
  "locale.switchTo": "التبديل إلى {{language}}",

  "nav.tasks": "المهام",
  "nav.schedules": "الجدولة",
  "nav.billing": "الفوترة",
  "nav.connect": "ربط الذكاء الاصطناعي",
  "nav.profile": "الملف الشخصي",
  "nav.newTask": "مهمة جديدة",
  "nav.new": "جديدة",
  "nav.signOut": "تسجيل الخروج",
  "nav.menu": "القائمة",
  "nav.closeMenu": "إغلاق القائمة",
  "nav.company": "الشركة",
  "nav.blog": "المدونة",
  "nav.pricing": "الأسعار",
  "nav.login": "تسجيل الدخول",
  "nav.signup": "إنشاء حساب",

  "meter.minutes": "الدقائق",
  "meter.unlimited": "غير محدودة",
  "meter.none": "لا توجد دقائق بعد",
  "meter.startTrial": "ابدأ تجربتك المجانية ←",
  "meter.left": "الدقائق المتبقية",
  "meter.usage": "{{left}} / {{total}} دقيقة",

  // ── Footer & newsletter ─────────────────────────────────────────────────
  "footer.tagline":
    "الذكاء الاصطناعي الذي يُجري المكالمات التي تؤجّلها دائمًا. سلّمه طلب عرض سعر أو حجزًا أو سعرًا تريد التفاوض عليه — وما عليك سوى اتخاذ القرار.",
  "footer.newsletter": "اشترك في نشرتنا من حين لآخر",
  "footer.col.product": "المنتج",
  "footer.col.company": "الشركة",
  "footer.col.resources": "المصادر",
  "footer.col.legal": "الشؤون القانونية",
  "footer.link.how": "كيف يعمل",
  "footer.link.pricing": "الأسعار",
  "footer.link.callers": "تعرّف على المتحدثين",
  "footer.link.start": "ابدأ مكالمة",
  "footer.link.about": "من نحن",
  "footer.link.blog": "المدونة",
  "footer.link.careers": "الوظائف",
  "footer.link.contact": "تواصل معنا",
  "footer.link.trust": "الثقة والأمان",
  "footer.link.playbook": "دليل التفاوض",
  "footer.link.privacy": "الخصوصية",
  "footer.link.terms": "الشروط",
  "footer.copyright": "© {{year}} كول بايلوت. جميع الحقوق محفوظة.",
  "footer.built": "صُنع من أجل المكالمات التي تفضّل ألّا تُجريها.",

  "newsletter.done": "تم تسجيلك — تابع بريدك الإلكتروني.",
  "newsletter.emailLabel": "البريد الإلكتروني",
  "newsletter.placeholder": "you@example.com",
  "newsletter.subscribe": "اشتراك",

  // ── Shared data ─────────────────────────────────────────────────────────
  "languages.en": "الإنجليزية",
  "languages.ar": "العربية",

  "voices.brian.label": "بريان",
  "voices.brian.note": "إنجليزي، صوت رجل طبيعي — الافتراضي",
  "voices.sara.label": "سارة",
  "voices.sara.note": "عربي سعودي، صوت أنثى",
  "voices.default": "الصوت الافتراضي",

  "callers.brian.language": "الإنجليزية",
  "callers.brian.tagline": "هادئ، ودود، ولا يفقد رباطة جأشه",
  "callers.brian.bio":
    "يتولّى بريان مكالماتك بالإنجليزية — عروض الأسعار والحجوزات والأخذ والرد للوصول إلى سعر أفضل. دافئ الأسلوب وغير متعجّل، يلتزم بهدفك ولا يتجاوزه أبدًا.",
  "callers.brian.strengths": ["التفاوض على الأسعار", "حجز المواعيد", "الصبر على الانتظار"],
  "callers.sara.language": "العربية السعودية",
  "callers.sara.tagline": "طليقة، مهذّبة، ودقيقة",
  "callers.sara.bio":
    "تتولّى سارة مكالماتك بالعربية بلهجة سعودية طبيعية. أسلوبها راقٍ ومحترم، تجمع لك ما طلبته بالضبط وتعيده إليك بلغة واضحة.",
  "callers.sara.strengths": ["لهجة سعودية أصيلة", "تأكيد التفاصيل", "إلحاح مهذّب"],
  "callers.hear": "استمع إلى صوت {{name}}",
  "callers.avatarAlt": "{{name}}، وكيل كول بايلوت الذي يتحدث {{language}}",
  "callers.playing": "قيد التشغيل…",
  "callers.tapToHear": "اضغط للاستماع",

  "status.planning": "قيد التخطيط",
  "status.ready": "جاهزة للاتصال",
  "status.pending": "قيد الانتظار",
  "status.queued": "في قائمة الانتظار",
  "status.calling": "على الهاتف",
  "status.generating_report": "جارٍ كتابة التقرير",
  "status.completed": "مكتملة",
  "status.failed": "فشلت",

  "tier.none": "بدون اشتراك",
  "tier.trial": "تجربة",
  "tier.starter": "المبتدئة",
  "tier.pro": "الاحترافية",
  "tier.scale": "الموسّعة",
  "tier.comped": "مجانية (غير محدودة)",

  "plans.period": "/شهريًا",
  "plans.starter.name": "المبتدئة",
  "plans.starter.minutes": "٦٠ دقيقة / شهريًا",
  "plans.starter.blurb": "للمهام التي تفضّل تسليمها على أن تتولّاها بنفسك.",
  "plans.starter.trial": "تجربة مجانية",
  "plans.starter.features": [
    "تقارير مكالمات بمقارنة جنبًا إلى جنب",
    "تسجيلات المكالمات ونصوصها",
    "تفاوض في كل مكالمة",
    "ميزانية دقائق لكل مهمة",
  ],
  "plans.pro.name": "الاحترافية",
  "plans.pro.minutes": "١٨٠ دقيقة / شهريًا",
  "plans.pro.valueNote": "ثلاثة أضعاف دقائق الخطة المبتدئة",
  "plans.pro.blurb": "قارن على نطاق أوسع — عروض أسعار وحجوزات ومقارنات.",
  "plans.pro.features": [
    "كل ما في الخطة المبتدئة",
    "الاتصال بحتى ٥ أرقام بطلب واحد",
    "مكالمات مجدولة ومتكررة",
  ],
  "plans.scale.name": "الموسّعة",
  "plans.scale.minutes": "٨٠٠ دقيقة / شهريًا",
  "plans.scale.valueNote": "أكثر من أربعة أضعاف دقائق الخطة الاحترافية",
  "plans.scale.blurb": "تواصل بكثافة للمستخدمين المكثّفين والفرق الصغيرة.",
  "plans.scale.features": ["كل ما في الخطة الاحترافية", "الاتصال بحتى ١٠ أرقام دفعة واحدة"],

  "grid.mostPopular": "الأكثر شيوعًا",
  "grid.free": "مجانًا",
  "grid.toStart": "للبداية",
  "grid.freeCalls_zero": "لا مكالمات مجانية للبداية",
  "grid.freeCalls_one": "مكالمة مجانية واحدة للبداية",
  "grid.freeCalls_two": "مكالمتان مجانيتان للبداية",
  "grid.freeCalls_few": "{{count}} مكالمات مجانية للبداية",
  "grid.freeCalls_many": "{{count}} مكالمة مجانية للبداية",
  "grid.freeCalls": "{{count}} مكالمة مجانية للبداية",
  "grid.currentPlan": "خطتك الحالية",
  "grid.redirecting": "جارٍ التحويل…",
  "grid.startFree": "ابدأ مجانًا",
  "grid.choosePlan": "اختر الخطة",
  "grid.trialFinePrint":
    "{{count}} مكالمات مجانية، ثم {{price}}{{period}} تُحتسب بعد تجربتك المجانية لمدة ٧ أيام. يمكنك الإلغاء في أي وقت قبل ذلك.",
  "grid.trialFinePrint_one":
    "مكالمة مجانية واحدة، ثم {{price}}{{period}} تُحتسب بعد تجربتك المجانية لمدة ٧ أيام. يمكنك الإلغاء في أي وقت قبل ذلك.",
  "grid.trialFinePrint_two":
    "مكالمتان مجانيتان، ثم {{price}}{{period}} تُحتسب بعد تجربتك المجانية لمدة ٧ أيام. يمكنك الإلغاء في أي وقت قبل ذلك.",
  "grid.enterprise": "المؤسسات",
  "grid.enterprise.price": "مخصّص",
  "grid.enterprise.minutes": "مصمّمة على حجم استخدامك",
  "grid.enterprise.blurb":
    "أرقام مخصّصة وتسعير بالحجم وتهيئة للفرق التي تعيش على الهاتف.",
  "grid.enterprise.features": [
    "دقائق غير محدودة",
    "تسعير بالحجم وفوترة بالفواتير",
    "تهيئة لفريقك",
  ],
  "grid.enterprise.cta": "اطلب عرض سعر",
  "grid.footnote":
    "كل مكالمة يمكنها جمع عروض الأسعار والحجز والتفاوض — في كل الخطط، بما في ذلك مكالماتك المجانية ({{free}}). تُحتسب المكالمات بالدقيقة بحد أدنى {{min}} دقيقة، والدقائق غير المستخدمة لا تُرحّل.",

  // ── Landing ─────────────────────────────────────────────────────────────
  "landing.badge": "أول مكالمتين على حسابنا",
  "landing.h1.lead": "الذكاء الاصطناعي الذي يُجري",
  "landing.h1.highlight": "المكالمات",
  "landing.h1.tail": "التي تتهرّب منها.",
  "landing.sub":
    "سلّمه طلب عرض سعر أو حجزًا أو سعرًا تريد خفضه. يتّصل وكيل كول بايلوت الصوتي بالجهات، ويتفاوض، ويعود إليك بالنتيجة — فلا يبقى عليك سوى القرار.",
  "landing.input.label": "صِف المكالمة التي تريد إنجازها",
  "landing.input.placeholder": "مثال: احجز موعدًا عند طبيب الأسنان، أو اجمع ٣ عروض تأمين",
  "landing.cta": "أجرِ هذه المكالمة",
  "landing.finePrint": "ابدأ بالكتابة — لا حاجة للتسجيل بعد. مكالمتان مجانًا، ثم ١٩ دولارًا شهريًا بعد ٧ أيام · ",
  "landing.finePrint.link": "اطّلع على الأسعار",
  "landing.stat.parallel": "مكالمات متزامنة",
  "landing.stat.bestQuote": "أفضل عرض تم العثور عليه",
  "landing.stat.hold": "دقائق انتظار — بدلًا عنك",
  "landing.stat.bestQuoteValue": "١٬٢٥٠ $",

  "landing.marquee.title": "المكالمات التي يسلّمها الناس",
  "landing.useCases": [
    "التفاوض على عرض سعر سيارة",
    "حجز موعد عند طبيب الأسنان",
    "تأكيد موعد مع صديق",
    "متابعة استرداد مبلغ",
    "الاستفسار عن توفّر طاولة في مطعم",
    "جمع ثلاثة عروض تأمين",
    "إعادة جدولة عملية توصيل",
    "السؤال عن توفّر منتج",
    "البحث عن أرخص شاحنة سحب",
  ],

  "landing.deck.kicker": "لوحة المهام",
  "landing.deck.title": "تابع العمل وهو يحدث — لا مؤشّر تحميل",
  "landing.deck.body":
    "كل مكالمة تعمل على لوحة حيّة: بمن يتم الاتصال، وما قيل، ومقارنة جنبًا إلى جنب مع سبب الاختيار. لا صندوق أسود.",
  "landing.deck.alt":
    "لوحة مهام كول بايلوت: مسار زمني حيّ للنشاط، وموجة صوتية لمكالمة جارية، ومقارنة أسعار جنبًا إلى جنب مع تمييز أحد الخيارات.",
  "landing.deck.f1.k": "مسار زمني حيّ",
  "landing.deck.f1.v": "شاهد كل مكالمة وهي تبدأ وتتصل وتسأل وتنتهي — لحظة بلحظة.",
  "landing.deck.f2.k": "تقدّم واضح",
  "landing.deck.f2.v": "«الاتصال بـ٣ سبّاكين · مقارنة ٤ عروض»، وليس انتظارًا صامتًا.",
  "landing.deck.f3.k": "لماذا هذا الخيار",
  "landing.deck.f3.v": "ليس الفائز فحسب — بل ما وازنه من اعتبارات وما قايضه.",

  "landing.callers.kicker": "تعرّف على المتحدثين",
  "landing.callers.title": "اختر الصوت الذي يتصل نيابةً عنك",
  "landing.callers.body":
    "وكلاء ذكاء اصطناعي بأصوات طبيعية يلتزمون بهدفك ويعودون إليك بالنتيجة. المزيد من الأصوات واللغات في الطريق.",
  "landing.callers.cta": "تعرّف على الفريق الذي يُجري المكالمات",

  "landing.how.kicker": "كيف يعمل",
  "landing.how.title": "من جملة واحدة إلى إجابة",
  "landing.how.body": "ثلاث خطوات، ولا يلمس الهاتف يدك أبدًا.",
  "landing.step1.title": "صِف المهمة",
  "landing.step1.body":
    "أخبر كول بايلوت بما تحتاجه بلغة بسيطة. سيسألك سؤالين سريعين لضبط التفاصيل.",
  "landing.step2.title": "الوكيل يُجري المكالمات",
  "landing.step2.body":
    "يتّصل وكيل صوتي بكل جهة، ويطرح أسئلتك، ويجمع الأسعار والمواعيد المتاحة — بل ويساوم أيضًا.",
  "landing.step3.title": "تصلك النتيجة",
  "landing.step3.body":
    "مقارنة جنبًا إلى جنب وتوصية واضحة تصلك في بريدك. ما عليك سوى القرار. بلا مطاردة هاتفية.",

  "landing.trust.kicker": "الضوابط",
  "landing.trust.title": "سلّم المكالمة دون أن تسلّم زمام الأمور",
  "landing.trust.body": "اسمك هو الذي على الخط. والوكيل يلتزم بقواعد تحفظه.",
  "landing.trust1.title": "القرار يبقى لك",
  "landing.trust1.body": "أنت تحدّد الهدف والوكيل يلتزم به. لا يحدث شيء لم تطلبه.",
  "landing.trust2.title": "لن ينفق أموالك",
  "landing.trust2.body":
    "لا يوافق الوكيل أبدًا على دفعة أو عربون أو عقد نيابةً عنك. أقصى ما يفعله هو حجز موعد مجاني.",
  "landing.trust3.title": "اقرأ كل كلمة",
  "landing.trust3.body":
    "تعود كل مكالمة بنصّها الكامل وملخّص بلغة واضحة — فترى بالضبط ما قيل.",
  "landing.trust4.title": "الصدق من التصميم",
  "landing.trust4.body":
    "لا انتحال للهوية. وحيثما يوجب القانون ذلك، يُفصح الوكيل بأنه ذكاء اصطناعي يتصل نيابةً عنك.",

  "landing.pricing.kicker": "الأسعار",
  "landing.pricing.title": "ادفع مقابل الدقائق، لا مقابل الإزعاج",
  "landing.pricing.body":
    "اشترك في باقة شهرية من دقائق المكالمات. الوكيل يتّصل، وأنت تقرّر.",

  "landing.final.title": "كفى تهرّبًا من الهاتف.",
  "landing.final.body": "دع كول بايلوت يتولّى المكالمات وواصل يومك.",
  "landing.final.cta": "أنشئ حسابك",

  // ── Pricing ─────────────────────────────────────────────────────────────
  "pricing.kicker": "الأسعار",
  "pricing.title": "مكالمتان مجانًا، ثم الدفع بالدقيقة",
  "pricing.body":
    "كل حساب جديد يحصل على مكالمتين مجانيتين للتجربة. بعدها، كل خطة هي باقة شهرية من دقائق المكالمات — تُحتسب بالدقيقة، مع ميزانية لكل مهمة حتى لا تخرج جولة الاتصالات عن السيطرة.",
  "pricing.haveAccount": "لديك حساب بالفعل؟",
  "pricing.login": "تسجيل الدخول",
  "pricing.faq.kicker": "الأسئلة الشائعة",
  "pricing.faq.title": "أسئلة متكرّرة",
  "pricing.faq1.q": "كيف تعمل المكالمات المجانية؟",
  "pricing.faq1.a":
    "أول مكالمتين لديك (نحو ١٠ دقائق من الحديث) مجانيتان. تضيف بطاقة لبدء تجربة مدّتها ٧ أيام — وفي اليوم السابع تُخصم ١٩ دولارًا شهريًا وتحصل على باقة الخطة المبتدئة كاملة (٦٠ دقيقة). ألغِ في أي وقت قبل اليوم السابع ولن يُخصم منك شيء.",
  "pricing.faq2.q": "كيف تعمل الفوترة؟",
  "pricing.faq2.a":
    "كل خطة تتضمّن باقة شهرية من دقائق المكالمات. تُحتسب المكالمات بالدقيقة بحد أدنى دقيقتين لكل مكالمة، فمكالمة مدّتها ٤٠ ثانية تُحتسب دقيقتين. والدقائق غير المستخدمة لا تُرحّل.",
  "pricing.faq3.q": "هل أستطيع تحديد سقف لما تنفقه المهمة؟",
  "pricing.faq3.a":
    "نعم — حدّد ميزانية دقائق لكل مهمة عند بدء جولة الاتصالات، فيتوقّف الوكيل بمجرّد استهلاكها ثم يبلّغك بما توصّل إليه. بلا مفاجآت.",
  "pricing.faq4.q": "ماذا يحدث عند نفاد دقائقي؟",
  "pricing.faq4.a":
    "تتوقّف المكالمات مؤقتًا حتى دورتك التالية، أو يمكنك ترقية خطتك في أي وقت ومواصلة العمل من حيث توقّفت.",
  "pricing.faq5.q": "هل يستطيع الوكيل التفاوض فعلًا؟",
  "pricing.faq5.a":
    "نعم — أخبره بالسعر الذي تستهدفه وسيدافع عنه في المكالمة، ثم يبلّغك بما توصّل إليه.",

  // ── New task (intake) ───────────────────────────────────────────────────
  "newTask.kicker": "تجهيز المكالمة",
  "newTask.title": "مهمة جديدة",
  "newTask.startOver": "↺ البدء من جديد",
  "newTask.step1": "صِف مهمتك",
  "newTask.step2": "المراجعة والتأكيد",
  "newTask.typing": "المساعد يكتب",
  "newTask.retry": "إعادة المحاولة",
  "newTask.genericError": "حدث خطأ ما",

  "newTask.mode.reply": "كيف تودّ التخطيط لهذه المكالمة؟",
  "newTask.mode.thorough": "بتفصيل — اسألني كل التفاصيل لتنجح المكالمة من أول مرة",
  "newTask.mode.quick": "بسرعة — اجعلها مختصرة، ويمكنني التعديل عند الحاجة",
  "newTask.first.reply":
    "مرحبًا! أنا مساعدك في كول بايلوت — أستطيع الاتصال بجهة أو بشخص نيابةً عنك. ما الذي تودّ إنجازه؟",
  "newTask.first.opt1": "الحصول على عروض أسعار",
  "newTask.first.opt2": "حجز موعد",
  "newTask.first.opt3": "الاستفسار عن التوفّر",
  "newTask.first.opt4": "التفاوض على صفقة",
  "newTask.first.opt5": "إيصال رسالة",
  "newTask.fallbackReply": "عذرًا، لم أفهم ذلك تمامًا — هل يمكنك صياغته بطريقة أخرى؟",

  "newTask.continueWith_zero": "المتابعة",
  "newTask.continueWith_one": "المتابعة بخيار واحد",
  "newTask.continueWith_two": "المتابعة بخيارين",
  "newTask.continueWith_few": "المتابعة بـ{{count}} خيارات",
  "newTask.continueWith_many": "المتابعة بـ{{count}} خيارًا",
  "newTask.continueWith": "المتابعة بـ{{count}} خيار",
  "newTask.answerLabel": "إجابتك",
  "newTask.answerPlaceholder": "اكتب إجابتك…",
  "newTask.answerOrPlaceholder": "أو اكتب إجابتك الخاصة…",
  "newTask.send": "إرسال",

  "newTask.ready": "جاهزة للانطلاق",
  "newTask.multi.proBefore": "الاتصال بعدة أرقام بطلب واحد ميزة في خطة",
  "newTask.multi.pro": "الاحترافية",
  "newTask.multi.proFeature": ". سنتصل بـ",
  "newTask.multi.now": "الآن —",
  "newTask.multi.upgradePro": "قم بالترقية إلى الاحترافية",
  "newTask.multi.toCallAll": "للاتصال بالأرقام الـ{{count}} دفعة واحدة.",
  "newTask.multi.capBefore": "خطتك تتيح الاتصال بحتى",
  "newTask.multi.capAfter": "أرقام لكل مهمة — سنتصل بأول {{max}} من {{total}}.",
  "newTask.multi.upgrade": "قم بالترقية",
  "newTask.multi.toCallMore": "للاتصال بعدد أكبر.",

  "newTask.language": "لغة المكالمة",
  "newTask.voice.legend": "صوت المساعد",
  "newTask.voice.hint": "اختر صوتًا لتسمع تحية قصيرة.",
  "newTask.style.legend": "أسلوب المكالمة",
  "newTask.optional": "(اختياري)",
  "newTask.style.hint":
    "اضبط شخصية الوكيل. هذه تؤثر على النبرة فقط — أما ضوابط الأمان فتبقى سارية دائمًا.",
  "newTask.style.witty": "خفيف الظل",
  "newTask.style.witty.note": "دعابة خفيفة ومزاح لطيف",
  "newTask.style.flirty": "ودود",
  "newTask.style.flirty.note": "لبق ودافئ مع مرح مهذّب — دائمًا في حدود الذوق",
  "newTask.style.persistent": "مُلِحّ",
  "newTask.style.persistent.note": "يتعامل مع «لا» على أنها «ليس بعد» ويبحث عن زوايا جديدة",
  "newTask.style.improvise": "مرتجل",
  "newTask.style.improvise.note": "قد يبتكر تفاصيل بسيطة لإبقاء الحديث منسابًا",

  "newTask.context.label": "هل هناك ما ينبغي أن يعرفه المساعد؟",
  "newTask.context.placeholder": "رقم الحساب، معلومات مرجعية، نقاط يمكن للوكيل استخدامها…",

  "newTask.when": "متى؟",
  "newTask.when.now": "اتصل الآن",
  "newTask.when.later": "جدولة",
  "newTask.when.repeat": "تكرار",
  "newTask.when.proLock": "الجدولة ميزة في الخطة الاحترافية",
  "newTask.when.proBadge": "احترافية",
  "newTask.when.proNoteBefore": "الجدولة والمكالمات المتكررة ميزة في الخطة",
  "newTask.when.proNoteAfter": "—",
  "newTask.when.seePlans": "اطّلع على الخطط",
  "newTask.when.pickDateTime": "اختر تاريخًا ووقتًا",

  "newTask.cron.daily": "كل يوم · ٩ صباحًا",
  "newTask.cron.weekdays": "أيام العمل · ٩ صباحًا",
  "newTask.cron.mondays": "كل اثنين · ٩ صباحًا",
  "newTask.cron.hourly": "كل ساعة",
  "newTask.cron.monthly": "أول كل شهر · ٩ صباحًا",
  "newTask.cron.label": "تعبير cron",
  "newTask.cron.hint": "تعبير cron (دقيقة ساعة يوم شهر يوم-الأسبوع)، يُحتسب بتوقيتك المحلي.",
  "newTask.cron.required": "أدخل تعبير cron",
  "newTask.cron.remember": "دع الوكيل يستند إلى ما جرى في المكالمات السابقة",

  "newTask.budget.label": "حدّ الإنفاق لهذه المهمة",
  "newTask.budget.unit": "(بالدقائق)",
  "newTask.budget.hint_one":
    "يتوقّف الوكيل بعد استهلاك هذا العدد من الدقائق — أي نحو مكالمة واحدة. كل مكالمة تُحتسب {{min}} دقيقة على الأقل.",
  "newTask.budget.hint_two":
    "يتوقّف الوكيل بعد استهلاك هذا العدد من الدقائق — أي نحو مكالمتين. كل مكالمة تُحتسب {{min}} دقيقة على الأقل.",
  "newTask.budget.hint_few":
    "يتوقّف الوكيل بعد استهلاك هذا العدد من الدقائق — أي نحو {{count}} مكالمات. كل مكالمة تُحتسب {{min}} دقيقة على الأقل.",
  "newTask.budget.hint_many":
    "يتوقّف الوكيل بعد استهلاك هذا العدد من الدقائق — أي نحو {{count}} مكالمة. كل مكالمة تُحتسب {{min}} دقيقة على الأقل.",
  "newTask.budget.hint":
    "يتوقّف الوكيل بعد استهلاك هذا العدد من الدقائق — أي نحو {{count}} مكالمة. كل مكالمة تُحتسب {{min}} دقيقة على الأقل.",
  "newTask.willPlace_one":
    "سيؤدي هذا إلى إجراء مكالمة واحدة، تُخصم من دقائقك الشهرية. تنتهي المكالمات تلقائيًا عند نفاد ميزانية المهمة أو رصيدك.",
  "newTask.willPlace_two":
    "سيؤدي هذا إلى إجراء مكالمتين، تُخصمان من دقائقك الشهرية. تنتهي المكالمات تلقائيًا عند نفاد ميزانية المهمة أو رصيدك.",
  "newTask.willPlace_few":
    "سيؤدي هذا إلى إجراء {{count}} مكالمات، تُخصم من دقائقك الشهرية. تنتهي المكالمات تلقائيًا عند نفاد ميزانية المهمة أو رصيدك.",
  "newTask.willPlace_many":
    "سيؤدي هذا إلى إجراء {{count}} مكالمة، تُخصم من دقائقك الشهرية. تنتهي المكالمات تلقائيًا عند نفاد ميزانية المهمة أو رصيدك.",
  "newTask.willPlace":
    "سيؤدي هذا إلى إجراء {{count}} مكالمة، تُخصم من دقائقك الشهرية. تنتهي المكالمات تلقائيًا عند نفاد ميزانية المهمة أو رصيدك.",
  "newTask.goBilling": "الانتقال إلى الفوترة ←",
  "newTask.eu":
    "تم رصد رقم في الاتحاد الأوروبي/المنطقة الاقتصادية الأوروبية — سيُفصح الوكيل خلال المكالمة بأنه ذكاء اصطناعي، وفقًا لقانون الذكاء الاصطناعي الأوروبي. هذا الإجراء إلزامي ولا يمكن تعطيله.",

  "newTask.working": "جارٍ العمل…",
  "newTask.confirmNow": "أكّد وأجرِ المكالمات",
  "newTask.confirmLater": "جدولة المكالمة",
  "newTask.confirmRepeat": "إنشاء جدولة متكررة",
  "newTask.createError": "تعذّر الإنشاء",

  "newTask.reg.title": "الخطوة الأخيرة — أكّد هويتك",
  "newTask.reg.body":
    "نحتاج هذه المعلومات للاتصال نيابةً عنك وإرسال التقرير إليك. أول مكالمتين مجانيتان.",
  "newTask.reg.name": "اسمك",
  "newTask.reg.email": "البريد الإلكتروني",
  "newTask.reg.password": "أنشئ كلمة مرور",
  "newTask.reg.passwordLabel": "كلمة المرور",
  "newTask.reg.creating": "جارٍ الإنشاء…",
  "newTask.reg.submit_one": "أنشئ الحساب وأجرِ المكالمة",
  "newTask.reg.submit_two": "أنشئ الحساب وأجرِ المكالمتين",
  "newTask.reg.submit": "أنشئ الحساب وأجرِ المكالمات",
  "newTask.reg.passwordHint": "٨ أحرف فأكثر، مع حرف كبير وصغير ورقم.",
  "newTask.reg.nameRequired": "الرجاء إدخال اسمك",
  "newTask.reg.accountError": "تعذّر إنشاء حسابك",
  "newTask.reg.codeSent": "أدخل الرمز الذي أرسلناه إلى {{email}}.",
  "newTask.reg.code": "رمز التحقّق",
  "newTask.reg.placing": "جارٍ إجراء مكالمتك…",
  "newTask.reg.verify": "تحقّق وأجرِ المكالمة",
  "newTask.reg.resend": "إعادة إرسال الرمز",
  "newTask.reg.verifyError": "تعذّر التحقّق من الرمز",

  "newTask.brief.title": "ملخّص المهمة",
  "newTask.brief.hint": "يُستكمل مع إجاباتك.",
  "newTask.brief.goal": "الهدف",
  "newTask.brief.filling": "يُستكمل مع إجاباتك…",
  "newTask.brief.calling_one": "الاتصال بجهة واحدة",
  "newTask.brief.calling_two": "الاتصال بجهتين",
  "newTask.brief.calling_few": "الاتصال بـ{{count}} جهات",
  "newTask.brief.calling_many": "الاتصال بـ{{count}} جهة",
  "newTask.brief.calling": "الاتصال بـ{{count}} جهة",
  "newTask.brief.chips": "الصوت · اللغة · التوقيت",
  "newTask.brief.budgetChip": "ميزانية {{count}} دقيقة",
  "newTask.brief.whenNow": "اتصل الآن",
  "newTask.brief.whenLater": "مجدولة",
  "newTask.brief.whenRepeat": "متكررة",

  // ── Task list ───────────────────────────────────────────────────────────
  "taskList.kicker": "لوحة المهام",
  "taskList.title": "المهام",
  "taskList.filter.all": "الكل",
  "taskList.filter.active": "الجارية",
  "taskList.filter.done": "المنتهية",
  "taskList.watch": "متابعة",
  "taskList.emptyTitle": "سلّم أول مكالمة لك",
  "taskList.emptyBody":
    "صِف ما تحتاجه — عروض أسعار أو حجزًا أو سعرًا تريد خفضه — ويتولّى الوكيل إجراء المكالمات نيابةً عنك.",
  "taskList.emptyCta": "أنشئ مهمة",
  "taskList.nothingActive": "لا توجد مهام جارية بعد.",
  "taskList.nothingDone": "لا توجد مهام منتهية بعد.",

  // ── Task detail ─────────────────────────────────────────────────────────
  "taskDetail.back": "المهام",
  "taskDetail.kicker": "المهمة",
  "taskDetail.placing":
    "جارٍ إجراء مكالماتك. تعمل هذه العملية في الخلفية، وسيصلك التقرير هنا فور انتهاء المكالمات.",
  "taskDetail.writing": "انتهت جميع المكالمات. جارٍ مقارنة النتائج وكتابة تقريرك…",
  "taskDetail.recommendation": "التوصية",
  "taskDetail.best": "الأفضل",
  "taskDetail.fullReport": "التقرير الكامل",
  "taskDetail.planAndQuestions": "خطة المكالمة والأسئلة",
  "taskDetail.plan": "خطة المكالمة",
  "taskDetail.calls_zero": "لا مكالمات",
  "taskDetail.calls_one": "مكالمة واحدة",
  "taskDetail.calls_two": "مكالمتان",
  "taskDetail.calls_few": "{{count}} مكالمات",
  "taskDetail.calls_many": "{{count}} مكالمة",
  "taskDetail.calls": "{{count}} مكالمة",
  "taskDetail.noRecording": "لا يوجد تسجيل",
  "taskDetail.loadingAudio": "جارٍ التحميل…",
  "taskDetail.listen": "▶ استماع",
  "taskDetail.hideTranscript": "إخفاء النص",
  "taskDetail.transcript": "نص المكالمة",
  "taskDetail.audioError": "تعذّر تحميل التسجيل",
  "taskDetail.agent": "الوكيل",
  "taskDetail.liveTranscript": "نص مباشر",
  "taskDetail.onTheCall": "المكالمة جارية — يظهر النص بعد انتهائها بلحظات.",
  "taskDetail.hangingUp": "جارٍ إنهاء المكالمة…",
  "taskDetail.cancelCall": "إلغاء المكالمة",
  "taskDetail.queued": "في قائمة الانتظار — بانتظار خط متاح. سيتم الاتصال تلقائيًا.",
  "taskDetail.removeFromQueue": "إزالة من قائمة الانتظار",
  "taskDetail.cancelUnsupported":
    "هذه المكالمة تمرّ عبر مسار SIP ولا يمكن إنهاؤها مبكرًا — ستتوقف تلقائيًا عند حدّ العشر دقائق.",
  "taskDetail.seconds": "{{count}} ث",

  // ── Schedules ───────────────────────────────────────────────────────────
  "schedules.kicker": "متكررة ومنتظرة",
  "schedules.title": "المكالمات المجدولة",
  "schedules.emptyBefore": "لا توجد مكالمات مجدولة. عند إنشاء مهمة، اختر",
  "schedules.emptyOr": "أو",
  "schedules.emptyAfter": "لإعداد واحدة.",
  "schedules.repeats": "تتكرر ·",
  "schedules.remembers": " · تستند إلى المكالمات السابقة",
  "schedules.oneTime": "لمرة واحدة",
  "schedules.next": "التالية:",
  "schedules.recipients_zero": "لا مستقبِلين",
  "schedules.recipients_one": "مستقبِل واحد",
  "schedules.recipients_two": "مستقبِلان",
  "schedules.recipients_few": "{{count}} مستقبِلين",
  "schedules.recipients_many": "{{count}} مستقبِلًا",
  "schedules.recipients": "{{count}} مستقبِل",
  "schedules.cancel": "إلغاء",

  // ── Billing ─────────────────────────────────────────────────────────────
  "billing.kicker": "الحساب",
  "billing.title": "الخطة والفوترة",
  "billing.body": "اختر خطة ليواصل كول بايلوت إجراء مكالماتك.",
  "billing.resuming": "تم تأكيد الدفع — جارٍ إجراء مكالمتك…",
  "billing.cancelled": "أُلغيت عملية الدفع — لم تُجرَ أي تغييرات.",
  "billing.freeTrial": "تجربة مجانية",
  "billing.currentPlan": "الخطة الحالية",
  "billing.twoFreeCalls": "مكالمتان مجانيتان",
  "billing.manage": "إدارة الاشتراك",
  "billing.unlimited": "دقائق غير محدودة.",
  "billing.usedFree": "استُخدمت {{used}} من {{total}} دقيقة (مجانية)",
  "billing.usedPeriod": "استُخدمت {{used}} من {{total}} دقيقة هذه الفترة",
  "billing.remaining_one": "بقيت دقيقة واحدة",
  "billing.remaining_two": "بقيت دقيقتان",
  "billing.remaining_few": "بقيت {{count}} دقائق",
  "billing.remaining_many": "بقيت {{count}} دقيقة",
  "billing.remaining": "بقيت {{count}} دقيقة",
  "billing.renews": "تتجدّد في {{date}}.",
  "billing.outOfMinutes": "نفدت دقائقك — اختر خطة أدناه لمواصلة مكالماتك.",
  "billing.enjoying": "أعجبتك التجربة؟ اختر خطة أدناه قبل نفاد دقائقك المجانية.",
  "billing.low": "دقائقك على وشك النفاد — قم بالترقية أدناه لتجنّب توقّف مكالماتك.",
  "billing.plans": "الخطط",
  "billing.changePlan": "غيّر خطتك",
  "billing.choosePlan": "اختر خطتك",
  "billing.reassure1": "ألغِ في أي وقت — بلا عقد",
  "billing.reassure2": "بدّل أو خفّض خطتك متى شئت",
  "billing.reassure3": "التفاوض متضمّن في كل خطة",
  "billing.promoLabel": "رمز ترويجي أو رمز وصول",
  "billing.promoPlaceholder": "رمز ترويجي / رمز وصول",
  "billing.apply": "تطبيق",
  "billing.havePromo": "لديك رمز ترويجي أو رمز وصول؟",
  "billing.promoComped": "تم تطبيق الرمز — حسابك مجاني الآن. 🎉",
  "billing.promoMinutes_one": "تم تطبيق الرمز — أُضيفت دقيقة تجريبية واحدة. 🎉",
  "billing.promoMinutes_two": "تم تطبيق الرمز — أُضيفت دقيقتان تجريبيتان. 🎉",
  "billing.promoMinutes_few": "تم تطبيق الرمز — أُضيفت {{count}} دقائق تجريبية. 🎉",
  "billing.promoMinutes_many": "تم تطبيق الرمز — أُضيفت {{count}} دقيقة تجريبية. 🎉",
  "billing.promoMinutes": "تم تطبيق الرمز — أُضيفت {{count}} دقيقة تجريبية. 🎉",
  "billing.promoError": "تعذّر استخدام الرمز",
  "billing.checkoutError": "تعذّر بدء عملية الدفع",
  "billing.portalError": "تعذّر فتح بوابة الفوترة",

  // ── Profile ─────────────────────────────────────────────────────────────
  "profile.kicker": "إعدادات الحساب",
  "profile.title": "ملفك الشخصي",
  "profile.body":
    "يستخدم المساعد هذه المعلومات في المكالمات — مثلًا لحجز موعد باسمك أو لإعطاء رقم للتواصل عندما تطلبه الجهة. وبدونها لن يتمكّن من إتمام الحجوزات التي تتطلّب اسمًا.",
  "profile.name": "اسمك",
  "profile.namePlaceholder": "مثال: خالد العتيبي",
  "profile.nameHint": "يُستخدم لحجز المواعيد والطاولات باسمك.",
  "profile.callback": "رقم للتواصل",
  "profile.callbackHint": "بالصيغة الدولية. لا يُعطى إلا إذا سألت الجهة عن طريقة للتواصل معك.",
  "profile.knowledge": "معلومات وسياق",
  "profile.knowledgePlaceholder":
    "معلومات مرجعية ينبغي أن تكون لدى المساعد في كل مكالمة — مثل أرقام الوثائق وعنوانك وتفضيلاتك ونقاط تتكرر باستمرار.",
  "profile.knowledgeHint": "تُطبَّق على كل مكالمة. أما المعلومات الخاصة بمهمة واحدة فأضفها في سياق المهمة.",
  "profile.saved": "تم الحفظ.",
  "profile.saving": "جارٍ الحفظ…",
  "profile.save": "حفظ الملف الشخصي",
  "profile.saveError": "تعذّر الحفظ",

  // ── Login ───────────────────────────────────────────────────────────────
  "login.kicker": "مركز التحكّم",
  "login.title": "أهلًا بعودتك",
  "login.body": "واصل من حيث توقّفت.",
  "login.email": "البريد الإلكتروني",
  "login.password": "كلمة المرور",
  "login.signingIn": "جارٍ تسجيل الدخول…",
  "login.signIn": "تسجيل الدخول",
  "login.error": "تعذّر تسجيل الدخول",
  "login.confirmTitle": "أكّد بريدك الإلكتروني أولًا",
  "login.confirmBody":
    "أرسلنا رمز تأكيد إلى {{email}}. تحقّق من بريدك وأكّد حسابك لتتمكّن من تسجيل الدخول.",
  "login.enterCode": "أدخل رمز التأكيد",
  "login.backToSignIn": "العودة إلى تسجيل الدخول",
  "login.newHere": "أول مرة هنا؟",
  "login.createAccount": "أنشئ حسابًا — مكالمتان مجانًا",

  // ── Signup ──────────────────────────────────────────────────────────────
  "signup.freeToStart": "البداية مجانية",
  "signup.h1.lead": "أول مكالمتين لك",
  "signup.h1.highlight": "على حسابنا.",
  "signup.body":
    "سلّم مكالمة كنت تتهرّب منها واحصل على الإجابة. أضف بطاقة، واحصل على أول مكالمتين مجانًا، ولن تُحاسَب إلا إذا واصلت.",
  "signup.benefits": [
    "مكالمتان مجانًا، ثم ١٩ دولارًا شهريًا تُحتسب بعد تجربة مدّتها ٧ أيام — ألغِ في أي وقت",
    "الوكيل يسأل ويتفاوض ويحجز ويعود إليك بالنتيجة",
    "الإعداد يستغرق أقل من دقيقة",
  ],
  "signup.quote":
    "«خفّض فاتورة الإنترنت ٢٤٠ دولارًا وحجز لي موعدًا عند طبيب الأسنان — ولم أرفع السماعة ولا مرة.»",
  "signup.quoteCaption": "ما يفعله كول بايلوت في مكالمة واحدة.",
  "signup.step1": "إنشاء الحساب",
  "signup.step2": "تأكيد البريد",
  "signup.step3": "ابدأ الاتصال",
  "signup.formTitle": "أنشئ حسابك المجاني",
  "signup.name": "اسمك",
  "signup.nameHint": "ليتمكّن الوكيل من ذكر مَن يتّصل نيابةً عنه.",
  "signup.email": "البريد الإلكتروني",
  "signup.password": "كلمة المرور",
  "signup.passwordHint": "٨ أحرف على الأقل، مع حرف كبير وصغير ورقم.",
  "signup.creating": "جارٍ الإنشاء…",
  "signup.claim": "احصل على مكالمتَيّ المجانيتين",
  "signup.reassure": "مكالمتان مجانًا · تُخصم البطاقة بعد ٧ أيام · ألغِ في أي وقت.",
  "signup.nameRequired": "الرجاء إدخال اسمك",
  "signup.signUpError": "تعذّر إنشاء الحساب",
  "signup.confirmTitle": "تفصلك خطوة واحدة عن مكالماتك المجانية",
  "signup.confirmBody": "أرسلنا رمز تأكيد إلى {{email}}.",
  "signup.code": "رمز التأكيد",
  "signup.verifying": "جارٍ التحقّق…",
  "signup.verify": "تحقّق وابدأ الاتصال",
  "signup.resend": "إعادة إرسال الرمز",
  "signup.confirmError": "تعذّر التأكيد",
  "signup.existsTitle": "الحساب موجود بالفعل",
  "signup.existsBody": "وجدنا حسابًا مرتبطًا بـ{{email}}. هل سبق أن سجّلت؟",
  "signup.sending": "جارٍ الإرسال…",
  "signup.resendVerification": "إعادة إرسال رمز التحقّق",
  "signup.resendError": "تعذّرت إعادة إرسال الرمز",
  "signup.tryLogin": "جرّب تسجيل الدخول بدلًا من ذلك",
  "signup.haveAccount": "لديك حساب بالفعل؟",
  "signup.login": "تسجيل الدخول",

  // ── Company ─────────────────────────────────────────────────────────────
  "company.kicker": "قصّتنا",
  "company.h1.lead": "نبني الشركة التي تُجري",
  "company.h1.highlight": "المكالمات التي تتهرّب منها",
  "company.h1.tail": ".",
  "company.body":
    "بدأ كول بايلوت بقائمة مكالمات ظللنا نؤجّلها. واليوم يُجريها وكيل صوتي بالذكاء الاصطناعي لآلاف الأشخاص — يجمع عروض الأسعار، ويحجز المواعيد، ويخفض الأسعار، ثم يعود بالنتيجة لتقرّر أنت فقط.",
  "company.stat1": "مكالمات مجانية للبداية",
  "company.stat2": "مكالمات تُجرى بالتوازي",
  "company.stat3": "لغتان، والمزيد قادم",
  "company.stat4": "دقائق تقضيها في الانتظار",
  "company.values.kicker": "ما نؤمن به",
  "company.values.title": "مبادئ لا نساوم عليها",
  "company.value1.title": "الثقة هي المنتج",
  "company.value1.body":
    "وكيل يتّصل بأشخاص حقيقيين لا ينجح إلا إذا عومل الجميع باحترام. الصدق والضوابط ليست إضافات ملحقة — بل هي الأساس.",
  "company.value2.title": "أزِل العناء، لا السيطرة",
  "company.value2.body":
    "نرفع عنك العبء مع إبقاء الهدف بيدك. أنت تقرّر ونحن نتّصل.",
  "company.value3.title": "أنجِز المهمة حتى النهاية",
  "company.value3.body":
    "لا نصًّا تعيد قراءته ولا مؤشّر تحميل تراقبه — بل إجابة واضحة وتوصية يمكنك التصرّف بناءً عليها.",
  "company.callers.kicker": "تعرّف على المتحدثين",
  "company.callers.title": "الأصوات التي على الخط",
  "company.callers.body":
    "وكلاء ذكاء اصطناعي بأصوات طبيعية يتّصلون نيابةً عنك. أنت تختار من يتّصل، وهم يلتزمون بهدفك ويعودون إليك بالنتيجة.",
  "company.careers.kicker": "الوظائف",
  "company.careers.title": "انضم إلينا لبناء ألطف وكيل على الهاتف",
  "company.careers.body":
    "نحن فريق صغير من ذوي الخبرة، مهووسون بالصوت والثقة وانتزاع إجابات حقيقية لأشخاص حقيقيين. إن كانت هذه مشكلتك المفضّلة، يسعدنا الحديث معك — حتى لو لم تجد وظيفة معلنة.",
  "company.careers.remote": "العمل عن بُعد أولًا · التواصل غير المتزامن هو الأصل",
  "company.careers.cta": "اطّلع على الوظائف المتاحة",

  // ── Careers ─────────────────────────────────────────────────────────────
  "careers.kicker": "الوظائف",
  "careers.h1.lead": "انضم إلينا لبناء ألطف وكيل",
  "careers.h1.highlight": "على الهاتف",
  "careers.body":
    "نحن فريق صغير من ذوي الخبرة، مهووسون بالصوت والثقة وانتزاع إجابات حقيقية لأشخاص حقيقيين. إن كانت هذه مشكلتك المفضّلة، يسعدنا أن نسمع منك.",
  "careers.openRoles": "الوظائف المتاحة",
  "careers.openCount": "لا وظائف متاحة",
  "careers.noneTitle": "لا توجد وظائف متاحة حاليًا",
  "careers.noneBody":
    "ليست لدينا وظائف شاغرة الآن — لكننا نوظّف قبل الحاجة. إن كنت متميّزًا في الصوت أو تعلّم الآلة أو المنتج، عرّفنا بنفسك وسنضعك في الحسبان عندما نفتح التوظيف.",
  "careers.cta": "عرّفنا بنفسك",
  "careers.how.kicker": "كيف نعمل",
  "careers.how.title": "كيف هي الحياة هنا",
  "careers.how1.title": "العمل عن بُعد أولًا",
  "careers.how1.body":
    "اعمل من حيث تفكّر بأفضل صورة. نميل إلى التواصل غير المتزامن وندوّن كل شيء.",
  "careers.how2.title": "فريق صغير وخبير",
  "careers.how2.body": "فريق صغير يملك فيه كل شخص مساحة حقيقية. بلا طبقات ولا أعمال هامشية.",
  "careers.how3.title": "مهووسون بالمكالمة",
  "careers.how3.body":
    "الصوت والثقة وانتزاع إجابات حقيقية لأشخاص حقيقيين — هذا هو العمل كلّه.",

  // ── Blog ────────────────────────────────────────────────────────────────
  "blog.kicker": "النشرة",
  "blog.title": "ملاحظات من الخط",
  "blog.body":
    "كيف نفكّر في الاتصال نيابةً عنك — المنتج والأساليب والقواعد التي نلتزم بها.",
  "blog.read": "اقرأ",
  "blog.readMinutes_one": "قراءة دقيقة واحدة",
  "blog.readMinutes_two": "قراءة دقيقتين",
  "blog.readMinutes_few": "قراءة {{count}} دقائق",
  "blog.readMinutes_many": "قراءة {{count}} دقيقة",
  "blog.readMinutes": "قراءة {{count}} دقيقة",
  "blog.minutes_one": "دقيقة واحدة",
  "blog.minutes_two": "دقيقتان",
  "blog.minutes_few": "{{count}} دقائق",
  "blog.minutes_many": "{{count}} دقيقة",
  "blog.minutes": "{{count}} دقيقة",
  "blog.allPosts": "كل المقالات",
  "blog.takeaways": "أهم النقاط",
  "blog.newsletterTitle": "استلم المقال التالي في بريدك",
  "blog.newsletterBody":
    "ملاحظات من حين لآخر عن إتقان المكالمات، وبناء كول بايلوت، والمكالمات التي تستحق التسليم.",
  "blog.keepReading": "واصل القراءة",
  "blog.tryCta": "جرّب كول بايلوت مجانًا",

  // ── Connect AI ──────────────────────────────────────────────────────────
  "connect.kicker": "التكاملات",
  "connect.title": "اربط ذكاءك الاصطناعي",
  "connect.body":
    "يدعم كول بايلوت بروتوكول MCP، فيستطيع Claude وChatGPT وغيرهما من المساعدين إجراء المكالمات ومتابعة تقدّمها وقراءة التقارير نيابةً عنك. أضف الموصّل مرة واحدة، وسجّل الدخول بحساب كول بايلوت، ثم اطلب من مساعدك إجراء المكالمة. وتُطبَّق حدود خطتك تمامًا كما تُطبَّق هنا.",
  "connect.urlLabel": "رابط خادم MCP الخاص بك",
  "connect.copy": "نسخ إلى الحافظة",
  "connect.claude.title": "Claude (claude.ai وتطبيق سطح المكتب)",
  "connect.claude.step1": "افتح الإعدادات ← الموصّلات ← إضافة موصّل مخصّص.",
  "connect.claude.step2": "الصق رابط خادم MCP أعلاه وأضِفه.",
  "connect.claude.step3":
    "ستُفتح نافذة تسجيل دخول كول بايلوت — سجّل الدخول ببريدك وكلمة مرورك المعتادين.",
  "connect.claude.step4before": "اطلب من Claude شيئًا مثل",
  "connect.claude.step4quote":
    "«اتصل بهذه المطاعم الثلاثة واسأل عن طاولة لأربعة أشخاص الليلة.»",
  "connect.code.title": "Claude Code",
  "connect.code.body": "أضف الخادم، ثم صادِق عليه من داخل الجلسة:",
  "connect.code.runBefore": "شغّل",
  "connect.code.runAfter": "في Claude Code واختر CallPilot لإتمام تسجيل الدخول.",
  "connect.chatgpt.title": "ChatGPT",
  "connect.chatgpt.step1":
    "فعّل وضع المطوّر: الإعدادات ← التطبيقات والموصّلات ← خيارات متقدمة ← وضع المطوّر.",
  "connect.chatgpt.step2":
    "اختر إنشاء (موصّل مخصّص)، والصق رابط خادم MCP، ثم اختر OAuth.",
  "connect.chatgpt.step3": "سجّل الدخول بحساب كول بايلوت عند الطلب.",
  "connect.good.title": "معلومات مفيدة",
  "connect.good.items": [
    "المكالمات التي تُجرى عبر مساعد تُخصم من دقائق خطتك، تمامًا كالمكالمات التي تُجرى هنا.",
    "يستطيع مساعدك إنشاء المكالمات وإلغاءها وقراءة التقارير وإدارة الجدولة — لكنه لا يستطيع تغيير فوترتك.",
    "يمكنك إلغاء الوصول في أي وقت بإزالة الموصّل من إعدادات المساعد.",
  ],

  // ── Legal ───────────────────────────────────────────────────────────────
  "legal.kicker": "الشؤون القانونية",
  "legal.privacy": "سياسة الخصوصية",
  "legal.terms": "شروط الخدمة",
  "legal.updated": "آخر تحديث {{date}}",
  "legal.updatedDate": "١ يونيو ٢٠٢٦",
  "legal.privacyBody": `يُجري كول بايلوت («نحن») مكالمات هاتفية نيابةً عنك باستخدام وكيل صوتي يعمل بالذكاء الاصطناعي. توضّح هذه السياسة ما نجمعه ولماذا. وهي ملخّص بلغة مبسّطة، وليست استشارة قانونية.

### ما الذي نجمعه

- **بيانات الحساب** — اسمك وبريدك الإلكتروني ورقم التواصل الذي تزوّدنا به.
- **تفاصيل المهمة** — ما تطلبه من الوكيل: الهدف وأسئلتك والجهات المطلوب الاتصال بها.
- **بيانات المكالمات** — تسجيلات المكالمات التي يجريها الوكيل نيابةً عنك ونصوصها، والتقارير التي نولّدها منها.
- **بيانات الفوترة** — يتولّاها مزوّد المدفوعات لدينا (Stripe). ونحن لا نحفظ رقم بطاقتك كاملًا.

### كيف نستخدمها

نستخدم بياناتك لإجراء المكالمات وتوليد تقاريرك وتشغيل حسابك وتحسين الخدمة. ونحن **لا** نبيع بياناتك الشخصية.

### الإفصاح أثناء المكالمة

حيثما يوجب القانون ذلك — كما في الاتحاد الأوروبي والمنطقة الاقتصادية الأوروبية بموجب قانون الذكاء الاصطناعي — يُفصح الوكيل بأنه ذكاء اصطناعي يتّصل نيابةً عنك. ويُطبَّق ذلك على خوادمنا إلزاميًا.

### خياراتك

يمكنك الوصول إلى بيانات حسابك أو تصديرها أو حذفها بمراسلتنا. ويؤدي حذف حسابك إلى إزالة مهامك ونصوص مكالماتك وتقاريرك، مع مراعاة فترات الاحتفاظ القانونية المحدودة.

### التواصل

لديك سؤال؟ راسلنا على privacy@callpilot.ai.`,
  "legal.termsBody": `تحكم هذه الشروط استخدامك لكول بايلوت. وباستخدامك الخدمة فإنك توافق عليها.

### الخدمة

يُجري كول بايلوت مكالمات هاتفية نيابةً عنك باستخدام وكيل صوتي يعمل بالذكاء الاصطناعي، ويجمع المعلومات لتحقيق هدف تحدّده أنت، ثم يعيد إليك تقريرًا. وأنت مسؤول عن الأهداف التي تحدّدها وعن كون المكالمات التي تطلبها مشروعة.

### ما يفعله الوكيل وما لا يفعله

- يسعى إلى الهدف الذي تحدّده ويجمع المعلومات التي تطلبها.
- يحجز حجزًا مجانيًا قابلًا للإلغاء عند الاقتضاء.
- **لن** يقوم بدفع مبالغ أو تقديم عرابين أو توقيع عقود أو إبرام التزامات قانونية نيابةً عنك.

### الاستخدام المقبول

لا تستخدم كول بايلوت للمضايقة أو الخداع أو الاحتيال، ولا لإجراء مكالمات غير قانونية في الولاية القضائية المعنية، ولا للتحايل على الإفصاح المطلوب عن الذكاء الاصطناعي. وقد نوقف الحسابات التي تفعل ذلك.

### الفوترة

تُحتسب الخطط المدفوعة بالدقيقة من باقة شهرية، بحد أدنى لكل مكالمة. وتُدرج مكالمات التجربة المجانية كما هو موضّح عند التسجيل. والدقائق غير المستخدمة لا تُرحّل. ويمكنك الإلغاء في أي وقت.

### إخلاء المسؤولية

تُقدَّم الخدمة «كما هي». ويتصرّف الوكيل بناءً على المعلومات التي تزوّده بها وعلى ما تخبره به الجهات؛ ولا يمكننا ضمان توفّر جهة ما أو أسعارها أو دقّة ما تقوله.

### التواصل

لديك سؤال؟ راسلنا على legal@callpilot.ai.`,
};
