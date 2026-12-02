import type {
  Difficulty,
  DifficultyStep,
  PlannerSpec,
  PracticeMode,
  QuestionType,
  SimilarTarget,
  TopicArea,
} from '../src/types.ts';
import { difficultyToStep, getStepInfo } from '../src/lib/constants.ts';
import { computeAnswerKey } from '../src/lib/answerKey.ts';

interface MarketEntry {
  market: string;
  category: string;
  difficultyBias?: 'easy' | 'medium' | 'hard';
}

const MARKET_POOL: MarketEntry[] = [
  // Food and drink (avoiding coffee shops & bakeries)
  { market: 'Sparkling mineral water', category: 'food and drink', difficultyBias: 'easy' },
  { market: 'Frozen blueberries', category: 'food and drink', difficultyBias: 'easy' },
  { market: 'Oat-based ice cream', category: 'food and drink', difficultyBias: 'medium' },
  { market: 'Artisanal cheddar cheese', category: 'food and drink', difficultyBias: 'medium' },
  { market: 'Canned chickpeas', category: 'food and drink', difficultyBias: 'hard' },
  { market: 'Instant ramen noodles', category: 'food and drink', difficultyBias: 'hard' },

  // Technology
  { market: 'Noise-cancelling headphones', category: 'technology', difficultyBias: 'easy' },
  { market: 'Portable power banks', category: 'technology', difficultyBias: 'easy' },
  { market: 'E-ink reading tablets', category: 'technology', difficultyBias: 'medium' },
  { market: 'Mechanical keyboards', category: 'technology', difficultyBias: 'medium' },
  { market: 'External solid-state drives', category: 'technology', difficultyBias: 'hard' },
  { market: 'Home smart thermostats', category: 'technology', difficultyBias: 'medium' },

  // Transport
  { market: 'Commuter bicycles', category: 'transport', difficultyBias: 'easy' },
  { market: 'Electric scooters', category: 'transport', difficultyBias: 'easy' },
  { market: 'Intercity bus tickets', category: 'transport', difficultyBias: 'hard' },
  { market: 'Roof-mounted bike racks', category: 'transport', difficultyBias: 'hard' },
  { market: 'Used compact hatchbacks', category: 'transport', difficultyBias: 'medium' },
  { market: 'Motorcycle helmets', category: 'transport', difficultyBias: 'medium' },

  // Housing
  { market: 'Studio apartment rentals', category: 'housing', difficultyBias: 'medium' },
  { market: 'Student shared flats', category: 'housing', difficultyBias: 'medium' },
  { market: 'Modular bookshelves', category: 'housing', difficultyBias: 'easy' },
  { market: 'Ceramic space heaters', category: 'housing', difficultyBias: 'medium' },
  { market: 'Prefabricated garden sheds', category: 'housing', difficultyBias: 'hard' },
  { market: 'LED ceiling light fixtures', category: 'housing', difficultyBias: 'easy' },

  // Clothing
  { market: 'Waterproof rain jackets', category: 'clothing', difficultyBias: 'easy' },
  { market: 'Trail running shoes', category: 'clothing', difficultyBias: 'medium' },
  { market: 'Merino wool sweaters', category: 'clothing', difficultyBias: 'medium' },
  { market: 'Second-hand denim jackets', category: 'clothing', difficultyBias: 'hard' },
  { market: 'Canvas tote bags', category: 'clothing', difficultyBias: 'easy' },
  { market: 'Thermal winter gloves', category: 'clothing', difficultyBias: 'easy' },

  // Entertainment
  { market: 'Vinyl LP records', category: 'entertainment', difficultyBias: 'medium' },
  { market: 'Matinee cinema tickets', category: 'entertainment', difficultyBias: 'medium' },
  { market: 'Strategy board games', category: 'entertainment', difficultyBias: 'easy' },
  { market: 'Acoustic steel-string guitars', category: 'entertainment', difficultyBias: 'medium' },
  { market: 'Digital concert livestreams', category: 'entertainment', difficultyBias: 'hard' },
  { market: 'Paperback mystery novels', category: 'entertainment', difficultyBias: 'easy' },

  // Energy
  { market: 'Residential rooftop solar panels', category: 'energy', difficultyBias: 'medium' },
  { market: 'Rechargeable AA batteries', category: 'energy', difficultyBias: 'easy' },
  { market: 'Natural gas heating fuel', category: 'energy', difficultyBias: 'hard' },
  { market: 'Home battery backup units', category: 'energy', difficultyBias: 'hard' },
  { market: 'Propane camping canisters', category: 'energy', difficultyBias: 'medium' },
  { market: 'Biodiesel fuel', category: 'energy', difficultyBias: 'hard' },

  // Agriculture
  { market: 'Organic maple syrup', category: 'agriculture', difficultyBias: 'medium' },
  { market: 'Greenhouse heirloom tomatoes', category: 'agriculture', difficultyBias: 'easy' },
  { market: 'Raw wildflower honey', category: 'agriculture', difficultyBias: 'medium' },
  { market: 'Dry roasted almonds', category: 'agriculture', difficultyBias: 'medium' },
  { market: 'Soybean animal feed', category: 'agriculture', difficultyBias: 'hard' },
  { market: 'Fresh-cut tulips', category: 'agriculture', difficultyBias: 'easy' },

  // Services
  { market: 'Bicycle tune-up services', category: 'services', difficultyBias: 'easy' },
  { market: 'Online language tutoring sessions', category: 'services', difficultyBias: 'medium' },
  { market: 'Residential window cleaning', category: 'services', difficultyBias: 'easy' },
  { market: 'Dry-cleaning garment care', category: 'services', difficultyBias: 'medium' },
  { market: 'Mobile pet grooming', category: 'services', difficultyBias: 'medium' },
  { market: 'Independent appliance repair', category: 'services', difficultyBias: 'hard' },

  // Travel
  { market: 'Weekend rail passes', category: 'travel', difficultyBias: 'medium' },
  { market: 'Budget hostel beds', category: 'travel', difficultyBias: 'hard' },
  { market: 'Carry-on hardshell suitcases', category: 'travel', difficultyBias: 'easy' },
  { market: 'National park cabin stays', category: 'travel', difficultyBias: 'medium' },
  { market: 'Kayak day rentals', category: 'travel', difficultyBias: 'easy' },
  { market: 'Cross-channel ferry tickets', category: 'travel', difficultyBias: 'hard' },
];

interface TopicDef {
  topic: TopicArea;
  label: string;
  easyFriendly: boolean;
  events: {
    increase: string[];
    decrease: string[];
  };
}

const DEMAND_TOPICS: TopicDef[] = [
  {
    topic: 'demand_income',
    label: 'income (normal good)',
    easyFriendly: true,
    events: {
      increase: [
        'average household incomes rise across the region (normal good)',
        'employers pay higher year-end bonuses to workers (normal good)',
        'an income tax cut raises households’ take-home pay (normal good)',
        'steady job growth boosts average household earnings (normal good)',
      ],
      decrease: [
        'a regional slowdown lowers average household incomes (normal good)',
        'higher payroll deductions reduce workers’ take-home pay (normal good)',
        'cutbacks in overtime hours lower monthly household earnings (normal good)',
        'rising living bills leave households with less disposable income (normal good)',
      ],
    },
  },
  {
    topic: 'demand_income',
    label: 'income (inferior good)',
    easyFriendly: false,
    events: {
      increase: [
        'average household incomes fall during an economic slowdown (inferior good)',
        'reduced work hours shrink households’ take-home pay (inferior good)',
        'higher household expenses leave consumers with lower disposable income (inferior good)',
      ],
      decrease: [
        'a strong job market raises average household incomes (inferior good)',
        'widespread wage increases boost household purchasing power (inferior good)',
        'higher household earnings allow consumers to trade up to pricier alternatives (inferior good)',
      ],
    },
  },
  {
    topic: 'demand_related_goods',
    label: 'related goods (substitute)',
    easyFriendly: false,
    events: {
      increase: [
        'the price of a popular substitute product rises sharply',
        'shortages drive up the retail price of a close substitute',
        'new tariffs make a competing substitute alternative much more expensive',
        'supply bottlenecks push up the price of a close everyday substitute',
      ],
      decrease: [
        'the price of a popular substitute product drops sharply',
        'a competing substitute alternative goes on a long-term discount',
        'lower production costs make a close substitute much cheaper for buyers',
        'a rival substitute product cuts its retail price substantially',
      ],
    },
  },
  {
    topic: 'demand_related_goods',
    label: 'related goods (complement)',
    easyFriendly: false,
    events: {
      increase: [
        'the price of an essential complementary item falls sharply',
        'a paired accessory or service used alongside this good becomes much cheaper',
        'discounts on a complementary good lower the combined cost of using this product',
      ],
      decrease: [
        'the price of an essential complementary item rises sharply',
        'usage fees for a paired complementary product jump significantly',
        'supply disruptions double the price of a required complementary good',
      ],
    },
  },
  {
    topic: 'demand_tastes',
    label: 'tastes and preferences',
    easyFriendly: true,
    events: {
      increase: [
        'a viral social media trend makes the good fashionable among consumers',
        'a popular documentary sparks enthusiastic consumer interest in the good',
        'updated independent durability ratings make buyers strongly prefer this good',
        'a seasonal lifestyle shift makes consumers value this product more highly',
      ],
      decrease: [
        'changing consumer habits make this product fall out of fashion',
        'buyers shift away from this style after widespread negative user reviews',
        'a consumer report highlights design drawbacks that cool buyer enthusiasm',
        'older features lose appeal as buyer preferences shift elsewhere',
      ],
    },
  },
  {
    topic: 'demand_expectations',
    label: 'buyer price or income expectations',
    easyFriendly: false,
    events: {
      increase: [
        'buyers expect the good’s price to rise substantially next month, prompting earlier purchases',
        'consumers expect higher future earnings, increasing their current willingness to buy',
        'news of an upcoming retail surcharge leads shoppers to buy now before prices climb',
      ],
      decrease: [
        'buyers expect a major price drop next month and hold off purchasing today',
        'consumers worry about future job stability and cut back on current purchases',
        'announcements of an upcoming clearance sale lead buyers to delay buying today',
      ],
    },
  },
  {
    topic: 'demand_buyers',
    label: 'number of buyers',
    easyFriendly: true,
    events: {
      increase: [
        'thousands of new students and residents move into the city, expanding the buyer base',
        'the product launches in several neighboring towns, adding many new customers',
        'a growing regional population increases the total number of buyers',
        'relaxed eligibility rules allow a large new group of buyers to enter the market',
      ],
      decrease: [
        'a major local employer relocates, shrinking the number of buyers in the area',
        'new travel restrictions reduce the number of visiting shoppers in the market',
        'out-migration shrinks the local population of potential customers',
        'export restrictions remove a large group of overseas buyers from the market',
      ],
    },
  },
];

const SUPPLY_TOPICS: TopicDef[] = [
  {
    topic: 'supply_input_costs',
    label: 'input costs',
    easyFriendly: true,
    events: {
      increase: [
        'the price of a key raw material rises sharply',
        'hourly worker wages increase following a new industry pay agreement',
        'commercial electricity and freight shipping costs jump significantly',
        'supplier bottlenecks drive up the cost of essential components and packaging',
      ],
      decrease: [
        'the price of a key raw material falls sharply',
        'commercial energy and freight delivery prices fall significantly',
        'upstream component prices drop as raw-material supply expands',
        'lower warehouse rent and utility rates cut producers’ operating costs',
      ],
    },
  },
  {
    topic: 'supply_technology',
    label: 'production technology',
    easyFriendly: true,
    events: {
      increase: [
        'producers adopt a faster automated machine that cuts production time per unit',
        'a new manufacturing process reduces material waste and boosts output per worker',
        'upgraded scheduling and routing tools let suppliers deliver more at lower cost',
        'improved processing equipment raises output per batch without raising input prices',
      ],
      decrease: [
        'new safety rules prohibit a fast chemical process, forcing a slower method',
        'wear and licensing limits force producers back to slower manual assembly',
        'restrictions on a specialized production tool lower output per worker',
      ],
    },
  },
  {
    topic: 'supply_expectations',
    label: 'seller expectations',
    easyFriendly: false,
    events: {
      increase: [
        'producers expect prices to fall next month, so they bring more stock to market today',
        'sellers expect tighter storage rules next quarter and release more output immediately',
        'firms anticipate weaker future prices and sell more of their current inventory now',
      ],
      decrease: [
        'producers expect prices to rise sharply next month, so they hold back supply today',
        'sellers anticipate a peak-season price surge and store inventory for later sale',
        'firms expect higher future prices and withhold units from today’s market',
      ],
    },
  },
  {
    topic: 'supply_sellers',
    label: 'number of sellers',
    easyFriendly: true,
    events: {
      increase: [
        'several new competing producers enter the market',
        'lower startup costs allow many independent makers to begin selling',
        'out-of-region suppliers receive approval to sell in the local market',
        'existing workshops expand their operations to begin supplying this good',
      ],
      decrease: [
        'several existing producers close down and exit the market',
        'retirements and rising compliance burdens shrink the number of active sellers',
        'stricter licensing requirements force smaller sellers out of the industry',
        'factory closures leave fewer competing firms supplying the market',
      ],
    },
  },
  {
    topic: 'supply_taxes_subsidies',
    label: 'per-unit producer taxes or subsidies',
    easyFriendly: false,
    events: {
      increase: [
        'the government introduces a new per-unit production subsidy paid to sellers',
        'an existing per-unit excise tax on producers is repealed',
        'authorities launch a per-unit manufacturing rebate for every unit produced',
      ],
      decrease: [
        'the government imposes a new per-unit excise tax on producers',
        'an existing per-unit subsidy for producers expires',
        'a new per-unit environmental levy is charged on each unit supplied',
      ],
    },
  },
];

const MOVEMENT_EVENTS: Record<'demand:price_up' | 'demand:price_down' | 'supply:price_up' | 'supply:price_down', string[]> = {
  'demand:price_up': [
    'the good’s own market price rises sharply while buyers’ incomes, tastes, and other factors stay unchanged',
    'retailers raise the selling price of this good while all non-price demand factors remain unchanged',
    'a price hike raises the sticker price buyers face for this good, holding other factors constant',
  ],
  'demand:price_down': [
    'the good’s own market price drops sharply while buyers’ incomes, tastes, and other factors stay unchanged',
    'stores mark down the selling price of this good while all non-price demand factors remain unchanged',
    'a lower market price makes the good cheaper for buyers, holding all other factors constant',
  ],
  'supply:price_up': [
    'the good’s own market price rises sharply while sellers’ input costs, technology, and other factors stay unchanged',
    'the market price sellers receive for each unit increases while all non-price supply factors remain unchanged',
    'a higher going market price gives sellers a stronger price signal, holding production costs and other factors constant',
  ],
  'supply:price_down': [
    'the good’s own market price falls sharply while sellers’ input costs, technology, and other factors stay unchanged',
    'the market price sellers receive per unit drops while all non-price supply factors remain unchanged',
    'a lower going market price reduces the price sellers receive per unit, holding costs and other factors constant',
  ],
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface PlannerContext {
  mode: PracticeMode;
  difficulty: Difficulty;
  difficultyStep?: DifficultyStep;
  topicArea: TopicArea;
  usedMarkets: string[];
  usedConcreteEvents: string[];
  recentQuestionTypes: QuestionType[];
  recentCombos: string[]; // e.g. 'demand:increase', 'supply:decrease'
  similarTarget?: SimilarTarget | null;
}

export function planNextScenario(ctx: PlannerContext): PlannerSpec {
  const stepInfo = getStepInfo(ctx.difficultyStep ?? difficultyToStep(ctx.difficulty));
  const step = stepInfo.step;
  const effectiveDifficulty = stepInfo.baseDifficulty;
  const similar = ctx.similarTarget ?? null;

  // 1. Determine QuestionType (similar practice keeps the same questionType even in mixed mode)
  let questionType: QuestionType;
  if (similar) {
    questionType = similar.questionType;
  } else if (ctx.mode === 'mixed') {
    const allTypes: QuestionType[] = ['movement', 'single_shift', 'double_shift'];
    const lastType = ctx.recentQuestionTypes[ctx.recentQuestionTypes.length - 1];
    const candidates = lastType ? allTypes.filter((t) => t !== lastType) : allTypes;
    const counts = new Map<QuestionType, number>();
    for (const t of allTypes) counts.set(t, 0);
    for (const t of ctx.recentQuestionTypes) counts.set(t, (counts.get(t) ?? 0) + 1);
    candidates.sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0));
    const minCount = counts.get(candidates[0]) ?? 0;
    const tied = candidates.filter((c) => (counts.get(c) ?? 0) === minCount);
    questionType = pickRandom(tied);
  } else {
    questionType = ctx.mode;
  }

  // 2. Pick Market (never reuse a market already used in this session or the avoided similar market)
  const usedMarketSet = new Set(ctx.usedMarkets.map((m) => m.toLowerCase()));
  if (similar?.avoidMarket) {
    usedMarketSet.add(similar.avoidMarket.toLowerCase());
  }
  let availableMarkets = MARKET_POOL.filter((m) => !usedMarketSet.has(m.market.toLowerCase()));
  if (availableMarkets.length === 0) {
    availableMarkets = MARKET_POOL.filter(
      (m) => m.market.toLowerCase() !== (similar?.avoidMarket ?? '').toLowerCase()
    );
    if (availableMarkets.length === 0) {
      availableMarkets = [...MARKET_POOL];
    }
  }

  const difficultyMarkets = availableMarkets.filter((m) => {
    if (!m.difficultyBias) return true;
    if (step === 1) return m.difficultyBias === 'easy';
    if (step === 2) return m.difficultyBias === 'easy' || m.difficultyBias === 'medium';
    if (step === 3) return m.difficultyBias === 'easy' || m.difficultyBias === 'medium';
    if (step === 4) return m.difficultyBias === 'medium' || m.difficultyBias === 'hard';
    return m.difficultyBias === 'hard';
  });
  const chosenMarket = pickRandom(difficultyMarkets.length > 0 ? difficultyMarkets : availableMarkets);

  const usedEventSet = new Set(ctx.usedConcreteEvents.map((e) => e.toLowerCase()));
  const isDemandTopic = ctx.topicArea.startsWith('demand_');
  const isSupplyTopic = ctx.topicArea.startsWith('supply_');

  const pickCategoryAndConcreteEvent = (
    topics: TopicDef[],
    direction: 'increase' | 'decrease',
    restrictToTopic: boolean,
    extraExclude?: string
  ): { category: string; concreteEvent: string } => {
    let pool = topics;
    if (restrictToTopic) {
      pool = topics.filter((t) => t.topic === ctx.topicArea);
    }

    if (step === 1) {
      const easy = pool.filter((t) => t.easyFriendly);
      if (easy.length > 0) pool = easy;
    } else if (step === 2) {
      const mild = pool.filter((t) => t.easyFriendly || t.topic === 'supply_taxes_subsidies');
      if (mild.length > 0) pool = mild;
    } else if (step >= 4) {
      const harder = pool.filter((t) => !t.easyFriendly);
      if (harder.length > 0) pool = harder;
    }

    // Build all candidate (category, event) pairs not yet used in this session
    const unusedPairs: { category: string; concreteEvent: string }[] = [];
    for (const t of pool) {
      for (const ev of t.events[direction]) {
        if (
          !usedEventSet.has(ev.toLowerCase()) &&
          ev.toLowerCase() !== extraExclude?.toLowerCase()
        ) {
          unusedPairs.push({ category: t.label, concreteEvent: ev });
        }
      }
    }

    if (unusedPairs.length > 0) {
      return pickRandom(unusedPairs);
    }

    // Fallback: expand across all topics for that side before repeating any concrete event
    const broaderPairs: { category: string; concreteEvent: string }[] = [];
    for (const t of topics) {
      for (const ev of t.events[direction]) {
        if (
          !usedEventSet.has(ev.toLowerCase()) &&
          ev.toLowerCase() !== extraExclude?.toLowerCase()
        ) {
          broaderPairs.push({ category: t.label, concreteEvent: ev });
        }
      }
    }
    if (broaderPairs.length > 0) {
      return pickRandom(broaderPairs);
    }

    const fallbackTopic = pickRandom(pool);
    return {
      category: fallbackTopic.label,
      concreteEvent: pickRandom(fallbackTopic.events[direction]),
    };
  };

  // Helper to pick least-used combo from a list
  const pickBalancedCombo = <T extends string>(combos: T[]): T => {
    const counts = new Map<T, number>();
    for (const c of combos) counts.set(c, 0);
    for (const r of ctx.recentCombos) {
      if (counts.has(r as T)) {
        counts.set(r as T, (counts.get(r as T) ?? 0) + 1);
      }
    }
    const last = ctx.recentCombos[ctx.recentCombos.length - 1];
    const sorted = [...combos].sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0));
    const min = counts.get(sorted[0]) ?? 0;
    let best = sorted.filter((c) => (counts.get(c) ?? 0) === min);
    if (best.length > 1 && last) {
      const nonLast = best.filter((c) => c !== last);
      if (nonLast.length > 0) best = nonLast;
    }
    return pickRandom(best);
  };

  if (questionType === 'movement') {
    const validCombo =
      similar &&
      (similar.primaryDirection === 'price_up' || similar.primaryDirection === 'price_down')
        ? (`${similar.primaryCurve}:${similar.primaryDirection}` as keyof typeof MOVEMENT_EVENTS)
        : pickBalancedCombo([
            'demand:price_up',
            'demand:price_down',
            'supply:price_up',
            'supply:price_down',
          ]);
    const [curve, dir] = validCombo.split(':') as ['demand' | 'supply', 'price_up' | 'price_down'];
    const pool = MOVEMENT_EVENTS[validCombo];
    const unused = pool.filter((ev) => !usedEventSet.has(ev.toLowerCase()));
    const concreteEvent = pickRandom(unused.length > 0 ? unused : pool);

    const specBase: PlannerSpec = {
      questionType,
      difficulty: effectiveDifficulty,
      difficultyStep: stepInfo.step,
      difficultyStepLabel: stepInfo.label,
      difficultyStepDescription: stepInfo.description,
      market: chosenMarket.market,
      marketCategory: chosenMarket.category,
      primaryCurve: curve,
      primaryDirection: dir,
      primaryEventCategory: "change in the good's own price (other factors unchanged)",
      concreteEvent,
      isSimilarPractice: Boolean(similar),
      avoidScenarioText: similar?.avoidScenarioText,
    };
    return {
      ...specBase,
      answerKey: computeAnswerKey(specBase),
    };
  }

  if (questionType === 'single_shift') {
    let curve: 'demand' | 'supply';
    let dir: 'increase' | 'decrease';

    if (
      similar &&
      (similar.primaryDirection === 'increase' || similar.primaryDirection === 'decrease')
    ) {
      curve = similar.primaryCurve;
      dir = similar.primaryDirection;
    } else {
      let allowedCombos: (
        | 'demand:increase'
        | 'demand:decrease'
        | 'supply:increase'
        | 'supply:decrease'
      )[] = ['demand:increase', 'demand:decrease', 'supply:increase', 'supply:decrease'];
      if (isDemandTopic) {
        allowedCombos = ['demand:increase', 'demand:decrease'];
      } else if (isSupplyTopic) {
        allowedCombos = ['supply:increase', 'supply:decrease'];
      }
      const combo = pickBalancedCombo(allowedCombos);
      const split = combo.split(':') as ['demand' | 'supply', 'increase' | 'decrease'];
      curve = split[0];
      dir = split[1];
    }

    const restrict = curve === 'demand' ? isDemandTopic : isSupplyTopic;
    const picked =
      curve === 'demand'
        ? pickCategoryAndConcreteEvent(DEMAND_TOPICS, dir, restrict)
        : pickCategoryAndConcreteEvent(SUPPLY_TOPICS, dir, restrict);

    const specBase: PlannerSpec = {
      questionType,
      difficulty: effectiveDifficulty,
      difficultyStep: stepInfo.step,
      difficultyStepLabel: stepInfo.label,
      difficultyStepDescription: stepInfo.description,
      market: chosenMarket.market,
      marketCategory: chosenMarket.category,
      primaryCurve: curve,
      primaryDirection: dir,
      primaryEventCategory: picked.category,
      concreteEvent: picked.concreteEvent,
      isSimilarPractice: Boolean(similar),
      avoidScenarioText: similar?.avoidScenarioText,
    };
    return {
      ...specBase,
      answerKey: computeAnswerKey(specBase),
    };
  }

  // double_shift
  let dDir: 'increase' | 'decrease';
  let sDir: 'increase' | 'decrease';

  if (
    similar &&
    similar.questionType === 'double_shift' &&
    (similar.primaryDirection === 'increase' || similar.primaryDirection === 'decrease') &&
    similar.secondaryDirection
  ) {
    dDir =
      similar.primaryCurve === 'demand' ? similar.primaryDirection : similar.secondaryDirection;
    sDir =
      similar.secondaryCurve === 'supply' ? similar.secondaryDirection : similar.primaryDirection;
  } else {
    const doubleCombo = pickBalancedCombo([
      'demand:increase|supply:increase',
      'demand:decrease|supply:decrease',
      'demand:increase|supply:decrease',
      'demand:decrease|supply:increase',
    ]);
    const [dPart, sPart] = doubleCombo.split('|');
    dDir = dPart.split(':')[1] as 'increase' | 'decrease';
    sDir = sPart.split(':')[1] as 'increase' | 'decrease';
  }

  const demandPicked = pickCategoryAndConcreteEvent(DEMAND_TOPICS, dDir, isDemandTopic);
  const supplyPicked = pickCategoryAndConcreteEvent(
    SUPPLY_TOPICS,
    sDir,
    isSupplyTopic,
    demandPicked.concreteEvent
  );

  const specBase: PlannerSpec = {
    questionType: 'double_shift',
    difficulty: effectiveDifficulty,
    difficultyStep: stepInfo.step,
    difficultyStepLabel: stepInfo.label,
    difficultyStepDescription: stepInfo.description,
    market: chosenMarket.market,
    marketCategory: chosenMarket.category,
    primaryCurve: 'demand',
    primaryDirection: dDir,
    primaryEventCategory: demandPicked.category,
    concreteEvent: demandPicked.concreteEvent,
    secondaryCurve: 'supply',
    secondaryDirection: sDir,
    secondaryEventCategory: supplyPicked.category,
    secondaryConcreteEvent: supplyPicked.concreteEvent,
    isSimilarPractice: Boolean(similar),
    avoidScenarioText: similar?.avoidScenarioText,
  };
  return {
    ...specBase,
    answerKey: computeAnswerKey(specBase),
  };
}
