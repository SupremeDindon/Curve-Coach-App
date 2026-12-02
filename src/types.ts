export type PracticeMode = 'movement' | 'single_shift' | 'double_shift' | 'mixed';

export type QuestionType = 'movement' | 'single_shift' | 'double_shift';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type DifficultyStep = 1 | 2 | 3 | 4 | 5;

export type AdaptiveNoteKind = 'level_up' | 'similar';

export interface SimilarTarget {
  questionType: QuestionType;
  primaryCurve: 'demand' | 'supply';
  primaryDirection: 'increase' | 'decrease' | 'price_up' | 'price_down';
  secondaryCurve?: 'demand' | 'supply';
  secondaryDirection?: 'increase' | 'decrease';
  avoidMarket: string;
  avoidScenarioText: string;
}

export type TopicArea =
  | 'any'
  | 'demand_income'
  | 'demand_related_goods'
  | 'demand_tastes'
  | 'demand_expectations'
  | 'demand_buyers'
  | 'supply_input_costs'
  | 'supply_technology'
  | 'supply_expectations'
  | 'supply_sellers'
  | 'supply_taxes_subsidies';

export interface PlannerSpec {
  questionType: QuestionType;
  difficulty: Difficulty;
  difficultyStep: DifficultyStep;
  difficultyStepLabel: string;
  difficultyStepDescription: string;
  market: string;
  marketCategory: string;
  primaryCurve: 'demand' | 'supply';
  primaryDirection: 'increase' | 'decrease' | 'price_up' | 'price_down';
  primaryEventCategory: string;
  concreteEvent?: string;
  secondaryCurve?: 'demand' | 'supply';
  secondaryDirection?: 'increase' | 'decrease';
  secondaryEventCategory?: string;
  secondaryConcreteEvent?: string;
  isSimilarPractice?: boolean;
  avoidScenarioText?: string;
  answerKey?: AnswerKey;
}

export interface PartBOption {
  id: 'A' | 'B' | 'C' | 'D';
  label: string;
}

export type CurveShiftExpected = 'none' | 'left' | 'right';
export type PriceQtyEffect = 'up' | 'down' | 'indeterminate' | 'unchanged';

export interface AnswerKey {
  questionType: QuestionType;
  expectedDemandShift: CurveShiftExpected;
  expectedSupplyShift: CurveShiftExpected;
  expectedMovementCurve: 'D0' | 'S0' | null;
  expectedE1Price: PriceQtyEffect;
  expectedE1Quantity: PriceQtyEffect;
  partBAnswerId: 'A' | 'B' | 'C' | 'D';
  partBAnswerLabel: string;
  partBAnswerFull: string;
  shortKeyLabel: string;
}

export interface QuestionData {
  id: string;
  questionType: QuestionType;
  questionTypeLabel: string;
  difficulty: Difficulty;
  difficultyStep: DifficultyStep;
  difficultyLabel: string;
  adaptiveNote?: AdaptiveNoteKind;
  topicArea: TopicArea;
  market: string;
  scenarioTitle: string;
  scenarioText: string;
  assumptions: string;
  partAPrompt: string;
  partBQuestion: string;
  partBOptions: PartBOption[];
  plannerSpec: PlannerSpec;
  answerKey?: AnswerKey;
}

export interface GraphState {
  shiftD: number; // -28 to +28 (horizontal shift in normalized 0..100 units)
  shiftS: number; // -28 to +28 (horizontal shift in normalized 0..100 units)
  e1: {
    q: number; // 0..100
    p: number; // 0..100
  };
  e1Moved: boolean;
}

export interface GraphDescription {
  summaryWords: string;
  detailedWords: string;
  demandShift: 'none' | 'left' | 'right';
  supplyShift: 'none' | 'left' | 'right';
  e1Relative: string;
  onCurve: 'D0' | 'S0' | 'D1' | 'S1' | 'intersection' | 'E0' | 'none';
  hasGraphAction: boolean;
}

export type StepStatus = 'correct' | 'incorrect' | 'follows_from_same_mistake';

export interface StepFeedback {
  stepName: string;
  status: StepStatus;
  studentAction: string;
  feedback: string;
}

export interface WorkedSolution {
  summary: string;
  steps: string[];
  partBAnswer: string;
  ruleToRemember: string;
}

export interface GradeResponse {
  verdict: 'correct' | 'partly_correct' | 'incorrect' | 'incomplete';
  missingParts?: string[];
  steps: StepFeedback[];
  misconceptions: string[];
  distinctMistakeCount: number;
  tutorFeedback: string;
  retryAllowed: boolean;
  shouldRevealSolution: boolean;
  workedSolution?: WorkedSolution;
}

export interface CodeGradeStep {
  stepName: string;
  status: StepStatus;
  studentAction: string;
  defaultFeedback: string;
}

export interface CodeGradeResult {
  isIncomplete: boolean;
  missingParts: string[];
  verdict: GradeResponse['verdict'];
  steps: CodeGradeStep[];
  distinctMistakeCount: number;
  retryAllowed: boolean;
  shouldRevealSolution: boolean;
  suggestedMisconceptions: string[];
}

export interface HintResponse {
  hintText: string;
  stepTargeted: string;
  limitReached: boolean;
}

export interface AttemptRecord {
  questionId: string;
  question: QuestionData;
  difficultyStep?: DifficultyStep;
  difficultyLabel?: string;
  firstAttemptCorrect: boolean | null;
  solvedIndependently: boolean;
  solvedEventually: boolean;
  usedHints: number;
  revealedSolution: boolean;
  attemptsCount: number;
  lastDistinctMistakes: number | null;
  lastStudentMistakeSummary: string;
  misconceptions: string[];
  workedSolution?: WorkedSolution;
}

export interface SavedLikedItem {
  id: string;
  savedAt: string;
  question: QuestionData;
}

export interface SavedWrongConceptItem {
  id: string;
  savedAt: string;
  question: QuestionData;
  studentMistake: string;
  correctSolution: WorkedSolution;
  ruleReminder: string;
}

export interface SummaryTypeScore {
  questionType: QuestionType;
  label: string;
  solvedIndependently: number;
  attempted: number;
}

export interface SummaryStruggledItem {
  questionId: string;
  market: string;
  questionTypeLabel: string;
  scenarioText: string;
  studentMistake: string;
  correctSolution: WorkedSolution;
  ruleReminder: string;
}

export interface SuggestedPracticeItem {
  title: string;
  reason: string;
  mode: PracticeMode;
  topicArea: TopicArea;
  difficulty: Difficulty;
}

export interface SessionSummaryResponse {
  scoresByType: SummaryTypeScore[];
  whatWentWell: string[];
  mostFrequentMisconception: string | null;
  reviewPriorities: string[];
  struggledSolutions: SummaryStruggledItem[];
  practicedScenarios: { market: string; questionTypeLabel: string; outcome: string }[];
  suggestedPractice: SuggestedPracticeItem[];
  encouragementNote: string;
}
