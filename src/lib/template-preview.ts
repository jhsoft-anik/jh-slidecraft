import { buildElementsForSlide } from '@/features/studio/slide-elements';
import type { GeneratedDeck, GeneratedSlide, SlideElement } from '@/features/studio/types';
import type { TemplateDefinition, ThemeCategory } from '@/config/themes';

export type SampleLanguage = 'en' | 'bn';

function cloneSlides(slides: GeneratedSlide[]): GeneratedSlide[] {
  return slides.map((slide) => ({
    ...slide,
    bullets: [...(slide.bullets ?? [])],
    elements: (slide.elements ?? []).map((el) => ({ ...el })),
  }));
}

/**
 * Layers the template's decorative master shapes behind a slide's own
 * elements, so previews, manual editing and the exported PPTX all show the
 * same framed design the original .pptx had. Shapes already present on the
 * slide (same geometry) are skipped to avoid double-drawing.
 */
function withMasterShapes(slide: GeneratedSlide, master?: SlideElement[]): GeneratedSlide[] | null {
  if (!master?.length) return null;
  const decor = master
    .filter((el) => el.w > 0 && el.h > 0 && el.x < 1280 && el.y < 720 && el.x + el.w > 0 && el.y + el.h > 0)
    .filter(
      (el) =>
        !(slide.elements ?? []).some(
          (s) =>
            s.type === 'shape' &&
            el.type === 'shape' &&
            s.shape === el.shape &&
            Math.abs(s.x - el.x) < 4 &&
            Math.abs(s.y - el.y) < 4 &&
            Math.abs(s.w - el.w) < 4,
        ),
    )
    .map((el, index) => ({ ...el, id: `m${slide.id}-${index}-${el.id}`, z: index, locked: true }));
  if (!decor.length) return null;
  const shift = decor.length;
  return [
    {
      ...slide,
      elements: [...decor, ...(slide.elements ?? []).map((el) => ({ ...el, z: el.z + shift }))],
    },
  ];
}

interface SampleCopy {
  title: string;
  subtitle: string;
  agendaTitle: string;
  agenda: string[];
  chartTitle: string;
  chartLabel: string;
  tableTitle: string;
  tableHeader: string[];
  tableRows: string[][];
  closingTitle: string;
  closingBullets: string[];
  notes: string;
}

const EN: Record<ThemeCategory, SampleCopy> = {
  academic: {
    title: 'How Learning Sticks',
    subtitle: 'Memory, attention, and the science of recall',
    agendaTitle: 'What we will cover',
    agenda: [
      'Why forgetting is the default',
      'Attention as a filter',
      'Spacing and retrieval',
      'Sleep and consolidation',
      'Testing as a study tool',
      'Feedback that changes behaviour',
      'Designing a weekly rhythm',
      'What to try this term',
    ],
    chartTitle: 'Recall after one week',
    chartLabel: 'Retention %',
    tableTitle: 'A study plan that fits',
    tableHeader: ['Session', 'Technique', 'Time'],
    tableRows: [
      ['1', 'Active recall', '20 min'],
      ['2', 'Spaced review', '10 min'],
      ['3', 'Teach it back', '15 min'],
    ],
    closingTitle: 'Thank you.',
    closingBullets: ['Questions & discussion', 'Notes and references are in the handout'],
    notes: 'Open with a quick poll: who remembers the first slide of the last lecture?',
  },
  business: {
    title: 'Q3 Strategy Review',
    subtitle: 'Fewer priorities, sharper proof, one plan',
    agendaTitle: 'Today’s agenda',
    agenda: [
      'Where we are',
      'What the numbers say',
      'Three priorities',
      'The trade-offs',
      'Owners and milestones',
      'Risks we are watching',
      'What success looks like',
      'Decisions we need today',
    ],
    chartTitle: 'Revenue by quarter',
    chartLabel: 'Revenue (indexed)',
    tableTitle: 'Priorities and ownership',
    tableHeader: ['Priority', 'Owner', 'Deadline'],
    tableRows: [
      ['Product', 'Ruma', 'September'],
      ['Market', 'Arif', 'October'],
      ['Operations', 'Nila', 'November'],
    ],
    closingTitle: 'Thank you.',
    closingBullets: ['Questions & discussion', 'Decisions are captured in the meeting notes'],
    notes: 'Keep this deck to decisions and proof. Detail lives in the appendix.',
  },
  engineering: {
    title: 'Systems Design Review',
    subtitle: 'Load, failure modes, and a resilient path',
    agendaTitle: 'What we will review',
    agenda: [
      'Current architecture',
      'Load estimates',
      'Failure modes',
      'Data flow',
      'Security boundaries',
      'Observability',
      'Rollout plan',
      'Open questions',
    ],
    chartTitle: 'Latency under load',
    chartLabel: 'Milliseconds',
    tableTitle: 'Risk and mitigation',
    tableHeader: ['Risk', 'Impact', 'Mitigation'],
    tableRows: [
      ['DB saturation', 'High', 'Read replicas'],
      ['API timeout', 'Medium', 'Circuit breaker'],
      ['Deploy regression', 'High', 'Canary release'],
    ],
    closingTitle: 'Thank you.',
    closingBullets: ['Questions & discussion', 'The design doc is linked in the report'],
    notes: 'Walk the failure path before the happy path; it keeps the review honest.',
  },
  medical: {
    title: 'Clinical Case Review',
    subtitle: 'History, findings, and a treatment plan',
    agendaTitle: 'Case summary',
    agenda: [
      'Patient history',
      'Physical findings',
      'Laboratory results',
      'Differential diagnosis',
      'Treatment plan',
      'Monitoring',
      'Patient education',
      'Follow-up',
    ],
    chartTitle: 'Response over 12 weeks',
    chartLabel: 'Symptom score',
    tableTitle: 'Treatment schedule',
    tableHeader: ['Step', 'Decision', 'When'],
    tableRows: [
      ['1', 'Baseline assessment', 'Week 0'],
      ['2', 'Start therapy', 'Week 1'],
      ['3', 'Reassess', 'Week 6'],
    ],
    closingTitle: 'Thank you.',
    closingBullets: ['Questions & discussion', 'The full case note is in the reference file'],
    notes: 'De-identify every detail before this slide leaves the room.',
  },
  pitch: {
    title: 'A Quieter Way to Build Decks',
    subtitle: 'Seed round · 2026',
    agendaTitle: 'What we are building',
    agenda: [
      'The problem',
      'The product',
      'Why now',
      'How it works',
      'Traction',
      'Market',
      'Team',
      'The ask',
    ],
    chartTitle: 'Monthly active teams',
    chartLabel: 'Teams',
    tableTitle: 'The roadmap',
    tableHeader: ['Stage', 'Goal', 'When'],
    tableRows: [
      ['Now', '100 teams', 'Q3'],
      ['Next', '1,000 teams', 'Q4'],
      ['Then', '10,000 teams', '2027'],
    ],
    closingTitle: 'Let’s build.',
    closingBullets: ['Questions & discussion', 'hello@jhsoft.dev'],
    notes: 'Lead with the wedge, not the whole platform. One number per slide.',
  },
  minimal: {
    title: 'Notes on Simplicity',
    subtitle: 'Doing less, better',
    agendaTitle: 'Three principles',
    agenda: [
      'One thing at a time',
      'Remove what is not needed',
      'Keep the ending simple',
      'Fewer words, more meaning',
      'Leave room to breathe',
      'Silence is a feature',
      'Slow is still forward',
      'Only what matters',
    ],
    chartTitle: 'Focus hours per week',
    chartLabel: 'Hours',
    tableTitle: 'The shape of a week',
    tableHeader: ['Day', 'Work', 'Time'],
    tableRows: [
      ['Mon', 'Deep work', '2 hours'],
      ['Wed', 'Review', '1 hour'],
      ['Fri', 'Learn', '1 hour'],
    ],
    closingTitle: 'Thank you.',
    closingBullets: ['Questions & discussion', 'The notes are in the handout'],
    notes: 'Pause after each principle. The whitespace is doing the work.',
  },
};

const BN: Record<ThemeCategory, SampleCopy> = {
  academic: {
    title: 'শেখা কেন টেকে',
    subtitle: 'স্মৃতি, মনোযোগ আর পুনরুদ্ধারের বিজ্ঞান',
    agendaTitle: 'আজকের আলোচনা',
    agenda: [
      'ভুলে যাওয়াই স্বাভাবিক',
      'মনোযোগ এক ধরনের ছাঁকনি',
      'স্পেসিং ও পুনরুদ্ধার',
      'ঘুম ও স্মৃতি সংহতকরণ',
      'পরীক্ষাকে অধ্যয়নের হাতিয়ার করুন',
      'যে ফিডব্যাক আচরণ বদলায়',
      'সাপ্তাহিক রুটিন',
      'এই টার্মে যা করবেন',
    ],
    chartTitle: 'এক সপ্তাহ পর মনে রাখা',
    chartLabel: 'মনে রাখার হার %',
    tableTitle: 'অধ্যয়ন পরিকল্পনা',
    tableHeader: ['সেশন', 'কৌশল', 'সময়'],
    tableRows: [
      ['১', 'সক্রিয় রিকল', '২০ মিনিট'],
      ['২', 'স্পেসড রিভিউ', '১০ মিনিট'],
      ['৩', 'শেখানো', '১৫ মিনিট'],
    ],
    closingTitle: 'ধন্যবাদ।',
    closingBullets: ['প্রশ্ন ও আলোচনা', 'নোট ও রেফারেন্স হ্যান্ডআউটে আছে'],
    notes: 'শুরুতে ছোট প্রশ্ন করুন: গত ক্লাসের প্রথম স্লাইডটি কে মনে আছে?',
  },
  business: {
    title: 'ত্রৈমাসিক কৌশল পর্যালোচনা',
    subtitle: 'কম অগ্রাধিকার, স্পষ্ট প্রমাণ, এক পরিকল্পনা',
    agendaTitle: 'আজকের এজেন্ডা',
    agenda: [
      'আমরা কোথায় আছি',
      'সংখ্যা কী বলছে',
      'তিনটি অগ্রাধিকার',
      'বিনিময়গুলো',
      'দায়িত্ব ও মাইলফলক',
      'যে ঝুঁকিগুলো দেখছি',
      'সফলতা দেখতে কেমন',
      'আজ যে সিদ্ধান্ত দরকার',
    ],
    chartTitle: 'ত্রৈমাসিক আয়',
    chartLabel: 'আয় (সূচক)',
    tableTitle: 'অগ্রাধিকার ও মালিকানা',
    tableHeader: ['অগ্রাধিকার', 'মালিক', 'সময়সীমা'],
    tableRows: [
      ['প্রোডাক্ট', 'রুমা', 'সেপ্টেম্বর'],
      ['বাজার', 'আরিফ', 'অক্টোবর'],
      ['অপারেশন', 'নীলা', 'নভেম্বর'],
    ],
    closingTitle: 'ধন্যবাদ।',
    closingBullets: ['প্রশ্ন ও আলোচনা', 'সিদ্ধান্তগুলো মিটিং নোটে আছে'],
    notes: 'ডেকটি সিদ্ধান্ত ও প্রমাণে সীমিত রাখুন। বিস্তারিত পরিশিষ্টে।',
  },
  engineering: {
    title: 'সিস্টেম ডিজাইন পর্যালোচনা',
    subtitle: 'লোড, ব্যর্থতা আর টেকসই পথ',
    agendaTitle: 'আজকের আলোচনা',
    agenda: [
      'বর্তমান আর্কিটেকচার',
      'লোড অনুমান',
      'ব্যর্থতার ধরন',
      'ডেটা প্রবাহ',
      'নিরাপত্তা সীমা',
      'পর্যবেক্ষণ',
      'রোলআউট পরিকল্পনা',
      'খোলা প্রশ্ন',
    ],
    chartTitle: 'লোডে লেটেন্সি',
    chartLabel: 'মিলিসেকেন্ড',
    tableTitle: 'ঝুঁকি ও প্রশমন',
    tableHeader: ['ঝুঁকি', 'প্রভাব', 'প্রশমন'],
    tableRows: [
      ['DB স্যাচুরেশন', 'উচ্চ', 'রিড রেপ্লিকা'],
      ['API টাইমআউট', 'মাঝারি', 'সার্কিট ব্রেকার'],
      ['ডিপ্লয় রিগ্রেশন', 'উচ্চ', 'ক্যানারি রিলিজ'],
    ],
    closingTitle: 'ধন্যবাদ।',
    closingBullets: ['প্রশ্ন ও আলোচনা', 'ডিজাইন ডক রিপোর্টে সংযুক্ত'],
    notes: 'সুখের পথের আগে ব্যর্থতার পথ দেখান; পর্যালোচনা তখন সৎ থাকে।',
  },
  medical: {
    title: 'ক্লিনিক্যাল কেস পর্যালোচনা',
    subtitle: 'ইতিহাস, লক্ষণ আর চিকিৎসা পরিকল্পনা',
    agendaTitle: 'কেস সারসংক্ষেপ',
    agenda: [
      'রোগীর ইতিহাস',
      'শারীরিক পরীক্ষা',
      'ল্যাব ফলাফল',
      'ডিফারেনশিয়াল ডায়াগনোসিস',
      'চিকিৎসা পরিকল্পনা',
      'মনিটরিং',
      'রোগীর শিক্ষা',
      'ফলো-আপ',
    ],
    chartTitle: '১২ সপ্তাহে সাড়া',
    chartLabel: 'লক্ষণ স্কোর',
    tableTitle: 'চিকিৎসা সময়সূচি',
    tableHeader: ['ধাপ', 'সিদ্ধান্ত', 'সময়'],
    tableRows: [
      ['১', 'বেসলাইন মূল্যায়ন', 'সপ্তাহ ০'],
      ['২', 'থেরাপি শুরু', 'সপ্তাহ ১'],
      ['৩', 'পুনর্মূল্যায়ন', 'সপ্তাহ ৬'],
    ],
    closingTitle: 'ধন্যবাদ।',
    closingBullets: ['প্রশ্ন ও আলোচনা', 'সম্পূর্ণ কেস নোট রেফারেন্সে আছে'],
    notes: 'এই স্লাইড ঘর থেকে বের হওয়ার আগে প্রতিটি তথ্য ডি-আইডেন্টিফাই করুন।',
  },
  pitch: {
    title: 'ডেক বানানোর শান্ত পথ',
    subtitle: 'সিড রাউন্ড · ২০২৬',
    agendaTitle: 'আমরা যা করছি',
    agenda: [
      'সমস্যা',
      'পণ্য',
      'কেন এখন',
      'কীভাবে কাজ করে',
      'ট্র্যাকশন',
      'বাজার',
      'টিম',
      'আহ্বান',
    ],
    chartTitle: 'মাসিক সক্রিয় দল',
    chartLabel: 'দল',
    tableTitle: 'রোডম্যাপ',
    tableHeader: ['ধাপ', 'লক্ষ্য', 'সময়'],
    tableRows: [
      ['এখন', '১০০ দল', 'Q3'],
      ['পরবর্তী', '১,০০০ দল', 'Q4'],
      ['এরপর', '১০,০০০ দল', '২০২৭'],
    ],
    closingTitle: 'চলুন গড়ি।',
    closingBullets: ['প্রশ্ন ও আলোচনা', 'hello@jhsoft.dev'],
    notes: 'প্ল্যাটফর্মের পুরোটা নয়, প্রথম ওয়েজ দিয়ে শুরু করুন। প্রতি স্লাইডে এক সংখ্যা।',
  },
  minimal: {
    title: 'সরলতার নোট',
    subtitle: 'কম করে, ভালোভাবে',
    agendaTitle: 'তিনটি নীতি',
    agenda: [
      'একটি সময়ে একটি কাজ',
      'অপ্রয়োজনীয় জিনিস বাদ',
      'শেষটা সহজ রাখা',
      'লেখা কম, অর্থ বেশি',
      'শ্বাস নেওয়ার জায়গা',
      'নীরবতা একটি বৈশিষ্ট্য',
      'ধীরে তবু নিশ্চিত',
      'কেবল যা দরকার',
    ],
    chartTitle: 'সাপ্তাহিক ফোকাস সময়',
    chartLabel: 'ঘণ্টা',
    tableTitle: 'সপ্তাহের ছন্দ',
    tableHeader: ['দিন', 'কাজ', 'সময়'],
    tableRows: [
      ['সোম', 'গভীর কাজ', '২ ঘণ্টা'],
      ['বুধ', 'পর্যালোচনা', '১ ঘণ্টা'],
      ['শুক্র', 'শেখা', '১ ঘণ্টা'],
    ],
    closingTitle: 'ধন্যবাদ।',
    closingBullets: ['প্রশ্ন ও আলোচনা', 'নোটগুলো হ্যান্ডআউটে আছে'],
    notes: 'প্রতিটি নীতির পরে থামুন। খালি জায়গাটাই এখানে কাজ করছে।',
  },
};

const CHART_VALUES: Record<ThemeCategory, number[]> = {
  academic: [72, 64, 58, 49],
  business: [18, 24, 31, 38],
  engineering: [120, 96, 82, 74],
  medical: [8, 6, 4, 2],
  pitch: [12, 28, 54, 96],
  minimal: [6, 9, 7, 11],
};

function copyFor(template: TemplateDefinition, language: SampleLanguage): SampleCopy {
  const copy = language === 'bn' ? BN[template.category] : EN[template.category];
  return copy ?? EN.minimal;
}

function buildDeck(template: TemplateDefinition, slides: GeneratedSlide[], language: SampleLanguage): GeneratedDeck {
  const deck: GeneratedDeck = {
    title: slides[0]?.title ?? template.name,
    language,
    theme: template.id,
    slides,
  };
  for (const slide of deck.slides) {
    slide.elements = buildElementsForSlide(slide, deck);
  }
  return deck;
}

/** A single title slide used by the template gallery cards. */
export function createTemplateCoverDeck(
  template: TemplateDefinition,
  language: SampleLanguage = 'en',
): GeneratedDeck {
  if (template.slides && template.slides.length) {
    const first = cloneSlides([template.slides[0]!])[0]!;
    const framed = withMasterShapes(first, template.masterShapes)?.[0] ?? first;
    return { title: template.name, language, theme: template.id, slides: [framed] };
  }
  const copy = copyFor(template, language);
  return buildDeck(
    template,
    [
      {
        id: 1,
        title: copy.title,
        bullets: [copy.subtitle],
        notes: copy.notes,
        layout: 'title',
      },
    ],
    language,
  );
}

/** Four fully designed sample slides used by the preview and manual editor. */
export function createTemplateDeck(
  template: TemplateDefinition,
  language: SampleLanguage = 'en',
): GeneratedDeck {
  // Real .pptx-parsed templates carry their own extracted slides + shapes.
  if (template.slides && template.slides.length) {
    return {
      title: template.name,
      language,
      theme: template.id,
      slides: cloneSlides(template.slides).map(
        (slide) => withMasterShapes(slide, template.masterShapes)?.[0] ?? slide,
      ),
    };
  }

  const copy = copyFor(template, language);
  const useTable = template.layoutPreset === 'table';
  const values = CHART_VALUES[template.category] ?? CHART_VALUES.minimal;

  const slides: GeneratedSlide[] = [
    {
      id: 1,
      title: copy.title,
      bullets: [copy.subtitle],
      notes: copy.notes,
      layout: 'title',
    },
    {
      id: 2,
      title: copy.agendaTitle,
      bullets: copy.agenda,
      notes: copy.notes,
      layout: 'content',
    },
    useTable
      ? {
          id: 3,
          title: copy.tableTitle,
          bullets: [],
          notes: copy.notes,
          layout: 'table',
          tableRows: [copy.tableHeader, ...copy.tableRows],
        }
      : {
          id: 3,
          title: copy.chartTitle,
          bullets: [],
          notes: copy.notes,
          layout: 'chart',
          chartData: {
            labels: ['Q1', 'Q2', 'Q3', 'Q4'],
            values,
            label: copy.chartLabel,
          },
        },
    {
      id: 4,
      title: copy.closingTitle,
      bullets: copy.closingBullets,
      notes: copy.notes,
      layout: 'conclusion',
    },
  ];

  return buildDeck(template, slides, language);
}

/** Backwards-compatible alias for callers that only need a sample deck. */
export function createSampleDeck(template: TemplateDefinition): GeneratedDeck {
  return createTemplateDeck(template);
}
