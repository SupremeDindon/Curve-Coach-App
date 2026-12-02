import type { Difficulty, DifficultyStep, PracticeMode, TopicArea } from '../types.ts';

export const MODE_OPTIONS: {
  id: PracticeMode;
  title: string;
  description: string;
  partBHint: string;
}[] = [
  {
    id: 'movement',
    title: 'Movement along a curve',
    description:
      "Analyze how a change in the good's own price moves buyers or sellers along D0 or S0 without shifting either curve.",
    partBHint: 'Identify change in quantity demanded or supplied',
  },
  {
    id: 'single_shift',
    title: 'One curve shift',
    description:
      'Determine whether an external market event shifts demand or supply, locate E1, and spot the temporary shortage or surplus.',
    partBHint: 'Shortage or surplus at the original price',
  },
  {
    id: 'double_shift',
    title: 'Both curves shift',
    description:
      'Evaluate two simultaneous events shifting demand and supply, and determine which outcome is certain vs. indeterminate.',
    partBHint: 'Equilibrium direction and indeterminacy',
  },
  {
    id: 'mixed',
    title: 'Mixed practice',
    description:
      'Rotate across movements, single shifts, and double shifts so consecutive questions always test a fresh skill.',
    partBHint: 'Rotates across all question types',
  },
];

export const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export interface DifficultyStepInfo {
  step: DifficultyStep;
  label: string;
  baseDifficulty: Difficulty;
  description: string;
}

export const DIFFICULTY_STEPS: Record<DifficultyStep, DifficultyStepInfo> = {
  1: {
    step: 1,
    label: 'Easy',
    baseDifficulty: 'easy',
    description:
      'Familiar everyday market and direct, obvious event wording where the affected curve or price change is straightforward to spot.',
  },
  2: {
    step: 2,
    label: 'Easy+',
    baseDifficulty: 'easy',
    description:
      'Familiar everyday market with slightly less obvious event wording (such as wages, taxes, or a clear buyer/seller clue) while keeping the reasoning direct.',
  },
  3: {
    step: 3,
    label: 'Medium',
    baseDifficulty: 'medium',
    description:
      'Standard first-year market where the learner must decide which curve is affected from natural event phrasing (tastes, number of sellers, expectations, or standard shifts).',
  },
  4: {
    step: 4,
    label: 'Medium+',
    baseDifficulty: 'medium',
    description:
      'Slightly harder reasoning with one extra step—such as a related good (substitute or complement), expectations, or an input cost of an input—with every assumption clearly stated.',
  },
  5: {
    step: 5,
    label: 'Hard',
    baseDifficulty: 'hard',
    description:
      'Less familiar market or multi-step reasoning (inferior goods, upstream input/complement chains, or subtle expectations wording) while still stating every assumption needed to answer.',
  },
};

export function difficultyToStep(difficulty: Difficulty): DifficultyStep {
  if (difficulty === 'easy') return 1;
  if (difficulty === 'hard') return 5;
  return 3;
}

export function stepToDifficulty(step: DifficultyStep): Difficulty {
  return DIFFICULTY_STEPS[step].baseDifficulty;
}

export function getStepInfo(step: number | undefined): DifficultyStepInfo {
  const clamped = Math.max(1, Math.min(5, Math.round(step ?? 3))) as DifficultyStep;
  return DIFFICULTY_STEPS[clamped];
}

export const TOPIC_OPTIONS: { value: TopicArea; label: string }[] = [
  { value: 'any', label: 'All topic areas (varied)' },
  { value: 'demand_income', label: 'Demand: Income (normal & inferior goods)' },
  { value: 'demand_related_goods', label: 'Demand: Related goods (substitutes & complements)' },
  { value: 'demand_tastes', label: 'Demand: Tastes & preferences' },
  { value: 'demand_expectations', label: 'Demand: Buyer expectations' },
  { value: 'demand_buyers', label: 'Demand: Number of buyers' },
  { value: 'supply_input_costs', label: 'Supply: Input costs' },
  { value: 'supply_technology', label: 'Supply: Technology' },
  { value: 'supply_expectations', label: 'Supply: Seller expectations' },
  { value: 'supply_sellers', label: 'Supply: Number of sellers' },
  { value: 'supply_taxes_subsidies', label: 'Supply: Taxes & subsidies' },
];

export const TOPIC_LABELS: Record<TopicArea, string> = TOPIC_OPTIONS.reduce(
  (acc, item) => {
    acc[item.value] = item.label;
    return acc;
  },
  {} as Record<TopicArea, string>
);
