import type {
  AnswerKey,
  CodeGradeResult,
  CodeGradeStep,
  CurveShiftExpected,
  GraphState,
  PlannerSpec,
  PriceQtyEffect,
  QuestionData,
  StepStatus,
  WorkedSolution,
} from '../types.ts';
import { describeGraph, getCurveIntersection } from './graphUtils.ts';

function dirToShift(dir: 'increase' | 'decrease' | 'price_up' | 'price_down' | undefined): CurveShiftExpected {
  if (dir === 'increase') return 'right';
  if (dir === 'decrease') return 'left';
  return 'none';
}

export function computeAnswerKey(spec: PlannerSpec): AnswerKey {
  if (spec.questionType === 'movement') {
    const isDemand = spec.primaryCurve === 'demand';
    const isPriceUp = spec.primaryDirection === 'price_up';

    if (isDemand && isPriceUp) {
      return {
        questionType: 'movement',
        expectedDemandShift: 'none',
        expectedSupplyShift: 'none',
        expectedMovementCurve: 'D0',
        expectedE1Price: 'up',
        expectedE1Quantity: 'down',
        partBAnswerId: 'D',
        partBAnswerLabel: 'Quantity demanded decreases',
        partBAnswerFull: 'D. Quantity demanded decreases',
        shortKeyLabel: 'movement along D0 (price up) -> Part B D (Quantity demanded decreases)',
      };
    }
    if (isDemand && !isPriceUp) {
      return {
        questionType: 'movement',
        expectedDemandShift: 'none',
        expectedSupplyShift: 'none',
        expectedMovementCurve: 'D0',
        expectedE1Price: 'down',
        expectedE1Quantity: 'up',
        partBAnswerId: 'C',
        partBAnswerLabel: 'Quantity demanded increases',
        partBAnswerFull: 'C. Quantity demanded increases',
        shortKeyLabel: 'movement along D0 (price down) -> Part B C (Quantity demanded increases)',
      };
    }
    if (!isDemand && isPriceUp) {
      return {
        questionType: 'movement',
        expectedDemandShift: 'none',
        expectedSupplyShift: 'none',
        expectedMovementCurve: 'S0',
        expectedE1Price: 'up',
        expectedE1Quantity: 'up',
        partBAnswerId: 'A',
        partBAnswerLabel: 'Quantity supplied increases',
        partBAnswerFull: 'A. Quantity supplied increases',
        shortKeyLabel: 'movement along S0 (price up) -> Part B A (Quantity supplied increases)',
      };
    }
    return {
      questionType: 'movement',
      expectedDemandShift: 'none',
      expectedSupplyShift: 'none',
      expectedMovementCurve: 'S0',
      expectedE1Price: 'down',
      expectedE1Quantity: 'down',
      partBAnswerId: 'B',
      partBAnswerLabel: 'Quantity supplied decreases',
      partBAnswerFull: 'B. Quantity supplied decreases',
      shortKeyLabel: 'movement along S0 (price down) -> Part B B (Quantity supplied decreases)',
    };
  }

  if (spec.questionType === 'single_shift') {
    const isDemand = spec.primaryCurve === 'demand';
    const isIncrease = spec.primaryDirection === 'increase';

    if (isDemand && isIncrease) {
      return {
        questionType: 'single_shift',
        expectedDemandShift: 'right',
        expectedSupplyShift: 'none',
        expectedMovementCurve: null,
        expectedE1Price: 'up',
        expectedE1Quantity: 'up',
        partBAnswerId: 'A',
        partBAnswerLabel: 'Shortage',
        partBAnswerFull: 'A. Shortage',
        shortKeyLabel: 'demand right -> Part B Shortage',
      };
    }
    if (isDemand && !isIncrease) {
      return {
        questionType: 'single_shift',
        expectedDemandShift: 'left',
        expectedSupplyShift: 'none',
        expectedMovementCurve: null,
        expectedE1Price: 'down',
        expectedE1Quantity: 'down',
        partBAnswerId: 'B',
        partBAnswerLabel: 'Surplus',
        partBAnswerFull: 'B. Surplus',
        shortKeyLabel: 'demand left -> Part B Surplus',
      };
    }
    if (!isDemand && isIncrease) {
      return {
        questionType: 'single_shift',
        expectedDemandShift: 'none',
        expectedSupplyShift: 'right',
        expectedMovementCurve: null,
        expectedE1Price: 'down',
        expectedE1Quantity: 'up',
        partBAnswerId: 'B',
        partBAnswerLabel: 'Surplus',
        partBAnswerFull: 'B. Surplus',
        shortKeyLabel: 'supply right -> Part B Surplus',
      };
    }
    return {
      questionType: 'single_shift',
      expectedDemandShift: 'none',
      expectedSupplyShift: 'left',
      expectedMovementCurve: null,
      expectedE1Price: 'up',
      expectedE1Quantity: 'down',
      partBAnswerId: 'A',
      partBAnswerLabel: 'Shortage',
      partBAnswerFull: 'A. Shortage',
      shortKeyLabel: 'supply left -> Part B Shortage',
    };
  }

  // double_shift
  const dShift: CurveShiftExpected =
    spec.primaryCurve === 'demand'
      ? dirToShift(spec.primaryDirection)
      : dirToShift(spec.secondaryDirection);
  const sShift: CurveShiftExpected =
    spec.secondaryCurve === 'supply'
      ? dirToShift(spec.secondaryDirection)
      : dirToShift(spec.primaryDirection);

  if (dShift === 'right' && sShift === 'right') {
    return {
      questionType: 'double_shift',
      expectedDemandShift: 'right',
      expectedSupplyShift: 'right',
      expectedMovementCurve: null,
      expectedE1Price: 'indeterminate',
      expectedE1Quantity: 'up',
      partBAnswerId: 'C',
      partBAnswerLabel: 'Quantity increases; price is indeterminate.',
      partBAnswerFull: 'C. Quantity increases; price is indeterminate.',
      shortKeyLabel: 'D right + S right -> Part B C (Quantity increases; price indeterminate)',
    };
  }
  if (dShift === 'left' && sShift === 'left') {
    return {
      questionType: 'double_shift',
      expectedDemandShift: 'left',
      expectedSupplyShift: 'left',
      expectedMovementCurve: null,
      expectedE1Price: 'indeterminate',
      expectedE1Quantity: 'down',
      partBAnswerId: 'D',
      partBAnswerLabel: 'Quantity decreases; price is indeterminate.',
      partBAnswerFull: 'D. Quantity decreases; price is indeterminate.',
      shortKeyLabel: 'D left + S left -> Part B D (Quantity decreases; price indeterminate)',
    };
  }
  if (dShift === 'right' && sShift === 'left') {
    return {
      questionType: 'double_shift',
      expectedDemandShift: 'right',
      expectedSupplyShift: 'left',
      expectedMovementCurve: null,
      expectedE1Price: 'up',
      expectedE1Quantity: 'indeterminate',
      partBAnswerId: 'A',
      partBAnswerLabel: 'Price increases; quantity is indeterminate.',
      partBAnswerFull: 'A. Price increases; quantity is indeterminate.',
      shortKeyLabel: 'D right + S left -> Part B A (Price increases; quantity indeterminate)',
    };
  }
  return {
    questionType: 'double_shift',
    expectedDemandShift: 'left',
    expectedSupplyShift: 'right',
    expectedMovementCurve: null,
    expectedE1Price: 'down',
    expectedE1Quantity: 'indeterminate',
    partBAnswerId: 'B',
    partBAnswerLabel: 'Price decreases; quantity is indeterminate.',
    partBAnswerFull: 'B. Price decreases; quantity is indeterminate.',
    shortKeyLabel: 'D left + S right -> Part B B (Price decreases; quantity indeterminate)',
  };
}

export function formatAnswerKeyLog(key: AnswerKey): string {
  return `[key] ${key.shortKeyLabel}`;
}

export function describeAnswerKeyForPrompt(key: AnswerKey): string {
  if (key.questionType === 'movement') {
    return `Question type: Movement along a curve. Demand shift: none. Supply shift: none. Movement curve: ${key.expectedMovementCurve}. E1 price: ${key.expectedE1Price}, quantity: ${key.expectedE1Quantity}. Part B answer: ${key.partBAnswerFull}.`;
  }
  if (key.questionType === 'single_shift') {
    return `Question type: One curve shift. Demand shift: ${key.expectedDemandShift}. Supply shift: ${key.expectedSupplyShift}. Equilibrium E1 price: ${key.expectedE1Price}, quantity: ${key.expectedE1Quantity}. Part B at original equilibrium price: ${key.partBAnswerFull}.`;
  }
  return `Question type: Both curves shift. Demand shift: ${key.expectedDemandShift}. Supply shift: ${key.expectedSupplyShift}. Equilibrium price: ${key.expectedE1Price}, quantity: ${key.expectedE1Quantity}. Part B answer: ${key.partBAnswerFull}.`;
}

export function buildFallbackWorkedSolution(
  question: QuestionData,
  key: AnswerKey
): WorkedSolution {
  if (key.questionType === 'movement') {
    const curveName = key.expectedMovementCurve === 'D0' ? 'demand curve D0' : 'supply curve S0';
    const qtyWord = key.expectedMovementCurve === 'D0' ? 'quantity demanded' : 'quantity supplied';
    const priceDir = key.expectedE1Price === 'up' ? 'rises' : 'falls';
    const qtyDir = key.expectedE1Quantity === 'up' ? 'increases' : 'decreases';
    return {
      summary: `A change in the good's own price causes a movement along ${curveName} without shifting D0 or S0.`,
      steps: [
        'Neither demand (D0) nor supply (S0) shifts because only the good’s own price changed.',
        `Because price ${priceDir}, the point E1 moves along ${curveName} (${qtyWord} ${qtyDir}).`,
        `Part B is ${key.partBAnswerFull}.`,
      ],
      partBAnswer: key.partBAnswerFull,
      ruleToRemember:
        "A change in a good's own price causes a movement along the curve, not a shift.",
    };
  }

  if (key.questionType === 'single_shift') {
    const shiftedCurve = key.expectedDemandShift !== 'none' ? 'Demand' : 'Supply';
    const shiftDir =
      key.expectedDemandShift !== 'none' ? key.expectedDemandShift : key.expectedSupplyShift;
    const otherCurve = shiftedCurve === 'Demand' ? 'S0' : 'D0';
    const pDir = key.expectedE1Price === 'up' ? 'increases' : 'decreases';
    const qDir = key.expectedE1Quantity === 'up' ? 'increases' : 'decreases';
    return {
      summary: `The event in ${question.market} shifts ${shiftedCurve.toLowerCase()} to the ${shiftDir}, leading to a ${key.partBAnswerLabel.toLowerCase()} at the original price and a new equilibrium E1.`,
      steps: [
        `${shiftedCurve} shifts ${shiftDir} (${shiftedCurve === 'Demand' ? 'D0 to D1' : 'S0 to S1'}), while ${otherCurve} stays unchanged.`,
        `At the original equilibrium price P0, there is a ${key.partBAnswerLabel.toLowerCase()}.`,
        `As price adjusts to the new equilibrium E1, equilibrium price ${pDir} and equilibrium quantity ${qDir}.`,
      ],
      partBAnswer: key.partBAnswerFull,
      ruleToRemember:
        'First identify which non-price factor shifts D or S, then check whether Qd or Qs is larger at the original price P0.',
    };
  }

  const certainVar = key.expectedE1Price === 'indeterminate' ? 'quantity' : 'price';
  const certainDir =
    key.expectedE1Price === 'indeterminate'
      ? key.expectedE1Quantity === 'up'
        ? 'increases'
        : 'decreases'
      : key.expectedE1Price === 'up'
        ? 'increases'
        : 'decreases';
  const indeterminateVar = key.expectedE1Price === 'indeterminate' ? 'price' : 'quantity';

  return {
    summary: `Demand shifts ${key.expectedDemandShift} and supply shifts ${key.expectedSupplyShift}, so equilibrium ${certainVar} ${certainDir} while ${indeterminateVar} is indeterminate.`,
    steps: [
      `Demand shifts ${key.expectedDemandShift} (D0 to D1).`,
      `Supply shifts ${key.expectedSupplyShift} (S0 to S1).`,
      `Both shifts push equilibrium ${certainVar} in the same direction (${certainDir}), while their effects on ${indeterminateVar} pull in opposite directions, making ${indeterminateVar} indeterminate without knowing the shift sizes.`,
    ],
    partBAnswer: key.partBAnswerFull,
    ruleToRemember:
      'When both curves shift, one variable moves in a guaranteed direction while the other is indeterminate unless relative shift sizes are known.',
  };
}

interface ParsedGraphFlags {
  demandShift: CurveShiftExpected;
  supplyShift: CurveShiftExpected;
  movedFromE0: boolean;
  onCurve: 'D0' | 'S0' | 'D1' | 'S1' | 'intersection' | 'E0' | 'none';
  dpSign: 'up' | 'down' | 'same';
  dqSign: 'up' | 'down' | 'same';
  e1Relative: string;
  hasGraphAction: boolean;
}

function parseGraphFlags(
  graphState: GraphState | undefined | null,
  graphWords: string
): ParsedGraphFlags {
  if (graphState) {
    const desc = describeGraph(graphState);
    const dq = graphState.e1.q - 50;
    const dp = graphState.e1.p - 50;
    let movedFromE0 = graphState.e1Moved && Math.hypot(dq, dp) >= 2.8;
    let onCurve = desc.onCurve;

    if ((desc.demandShift !== 'none' || desc.supplyShift !== 'none') && graphState.e1Moved) {
      const effD = desc.demandShift === 'none' ? 0 : graphState.shiftD;
      const effS = desc.supplyShift === 'none' ? 0 : graphState.shiftS;
      const inter = getCurveIntersection(effD, effS);
      if (Math.hypot(graphState.e1.q - inter.q, graphState.e1.p - inter.p) < 5.2 && Math.hypot(dq, dp) >= 1.5) {
        movedFromE0 = true;
        onCurve = 'intersection';
      }
    }

    return {
      demandShift: desc.demandShift,
      supplyShift: desc.supplyShift,
      movedFromE0,
      onCurve,
      dpSign: dp > 1.2 ? 'up' : dp < -1.2 ? 'down' : 'same',
      dqSign: dq > 1.2 ? 'up' : dq < -1.2 ? 'down' : 'same',
      e1Relative: desc.e1Relative,
      hasGraphAction: desc.hasGraphAction,
    };
  }

  const lower = (graphWords || '').toLowerCase();
  const demandShift: CurveShiftExpected = lower.includes('demand shifted right')
    ? 'right'
    : lower.includes('demand shifted left')
      ? 'left'
      : 'none';
  const supplyShift: CurveShiftExpected = lower.includes('supply shifted right')
    ? 'right'
    : lower.includes('supply shifted left')
      ? 'left'
      : 'none';
  const movedFromE0 = !lower.includes('e1 is at e0');
  let onCurve: ParsedGraphFlags['onCurve'] = movedFromE0 ? 'none' : 'E0';
  if (lower.includes('placed at the intersection')) onCurve = 'intersection';
  else if (lower.includes('placed along d0')) onCurve = 'D0';
  else if (lower.includes('placed along s0')) onCurve = 'S0';
  else if (lower.includes('placed along d1')) onCurve = 'D1';
  else if (lower.includes('placed along s1')) onCurve = 'S1';

  const dpSign: ParsedGraphFlags['dpSign'] = lower.includes('higher price')
    ? 'up'
    : lower.includes('lower price')
      ? 'down'
      : 'same';
  const dqSign: ParsedGraphFlags['dqSign'] = lower.includes('higher quantity')
    ? 'up'
    : lower.includes('lower quantity')
      ? 'down'
      : 'same';

  return {
    demandShift,
    supplyShift,
    movedFromE0,
    onCurve,
    dpSign,
    dqSign,
    e1Relative: graphWords || 'E1 position',
    hasGraphAction: demandShift !== 'none' || supplyShift !== 'none' || movedFromE0,
  };
}

function getPartBOptionText(question: QuestionData, choiceId: string | null): string {
  if (!choiceId) return 'No option selected';
  const opt = (question.partBOptions ?? []).find((o) => o.id === choiceId);
  return opt ? `${opt.id}. ${opt.label}` : choiceId;
}

function impliedSingleShiftPartB(
  demandShift: CurveShiftExpected,
  supplyShift: CurveShiftExpected
): 'A' | 'B' | null {
  if (demandShift === 'right' && supplyShift === 'none') return 'A';
  if (demandShift === 'left' && supplyShift === 'none') return 'B';
  if (supplyShift === 'right' && demandShift === 'none') return 'B';
  if (supplyShift === 'left' && demandShift === 'none') return 'A';
  return null;
}

function impliedDoubleShiftPartB(
  demandShift: CurveShiftExpected,
  supplyShift: CurveShiftExpected
): 'A' | 'B' | 'C' | 'D' | null {
  if (demandShift === 'right' && supplyShift === 'right') return 'C';
  if (demandShift === 'left' && supplyShift === 'left') return 'D';
  if (demandShift === 'right' && supplyShift === 'left') return 'A';
  if (demandShift === 'left' && supplyShift === 'right') return 'B';
  return null;
}

function impliedMovementPartB(
  flags: ParsedGraphFlags
): 'A' | 'B' | 'C' | 'D' | null {
  if (flags.demandShift === 'right' && flags.supplyShift === 'none') return 'C';
  if (flags.demandShift === 'left' && flags.supplyShift === 'none') return 'D';
  if (flags.supplyShift === 'right' && flags.demandShift === 'none') return 'A';
  if (flags.supplyShift === 'left' && flags.demandShift === 'none') return 'B';
  if (flags.onCurve === 'D0') {
    if (flags.dpSign === 'up') return 'D';
    if (flags.dpSign === 'down') return 'C';
  }
  if (flags.onCurve === 'S0') {
    if (flags.dpSign === 'up') return 'A';
    if (flags.dpSign === 'down') return 'B';
  }
  return null;
}

function shiftPhrase(curve: 'Demand' | 'Supply', shift: CurveShiftExpected): string {
  if (shift === 'none') return `${curve} unchanged`;
  return `${curve} shifted ${shift}`;
}

function finalizeOutcome(
  steps: CodeGradeStep[],
  attemptNumber: number,
  previousDistinctMistakes: number | null,
  suggestedMisconceptions: string[]
): CodeGradeResult {
  const distinctMistakeCount = steps.filter((s) => s.status === 'incorrect').length;
  const correctCount = steps.filter((s) => s.status === 'correct').length;

  let verdict: CodeGradeResult['verdict'];
  if (distinctMistakeCount === 0) {
    verdict = 'correct';
  } else if (correctCount > 0) {
    verdict = 'partly_correct';
  } else {
    verdict = 'incorrect';
  }

  let retryAllowed = false;
  let shouldRevealSolution = true;

  if (distinctMistakeCount > 0) {
    if (attemptNumber <= 1) {
      retryAllowed = true;
      shouldRevealSolution = false;
    } else if (
      previousDistinctMistakes !== null &&
      distinctMistakeCount < previousDistinctMistakes
    ) {
      retryAllowed = true;
      shouldRevealSolution = false;
    } else {
      retryAllowed = false;
      shouldRevealSolution = true;
    }
  }

  return {
    isIncomplete: false,
    missingParts: [],
    verdict,
    steps,
    distinctMistakeCount,
    retryAllowed,
    shouldRevealSolution,
    suggestedMisconceptions,
  };
}

export function gradeAgainstAnswerKey(
  question: QuestionData,
  graphState: GraphState | undefined | null,
  graphWords: string,
  partBChoice: string | null,
  attemptNumber: number,
  previousDistinctMistakes: number | null
): { answerKey: AnswerKey; codeGrade: CodeGradeResult } {
  const answerKey = question.answerKey ?? computeAnswerKey(question.plannerSpec);
  const flags = parseGraphFlags(graphState, graphWords);

  const missingParts: string[] = [];
  if (!flags.hasGraphAction) {
    missingParts.push('Part A: Drag a curve or the E1 dot on the graph to show your answer.');
  }
  if (!partBChoice) {
    missingParts.push('Part B: Choose one of the multiple-choice options.');
  }

  if (missingParts.length > 0) {
    return {
      answerKey,
      codeGrade: {
        isIncomplete: true,
        missingParts,
        verdict: 'incomplete',
        steps: [],
        distinctMistakeCount: 0,
        retryAllowed: true,
        shouldRevealSolution: false,
        suggestedMisconceptions: [],
      },
    };
  }

  const partBStudentAction = getPartBOptionText(question, partBChoice);
  const misconceptions: string[] = [];

  if (answerKey.questionType === 'movement') {
    const noShiftCorrect = flags.demandShift === 'none' && flags.supplyShift === 'none';
    const step1Status: StepStatus = noShiftCorrect ? 'correct' : 'incorrect';
    if (!noShiftCorrect) {
      misconceptions.push('Shifted a curve when the event was a movement along it.');
    }

    const e1Match =
      flags.movedFromE0 &&
      flags.onCurve === answerKey.expectedMovementCurve &&
      flags.dpSign === answerKey.expectedE1Price &&
      flags.dqSign === answerKey.expectedE1Quantity;

    let step2Status: StepStatus;
    if (e1Match) {
      step2Status = 'correct';
    } else if (!noShiftCorrect && flags.onCurve === 'intersection') {
      step2Status = 'follows_from_same_mistake';
    } else {
      step2Status = 'incorrect';
    }

    let step3Status: StepStatus;
    if (partBChoice === answerKey.partBAnswerId) {
      step3Status = 'correct';
    } else {
      const implied = impliedMovementPartB(flags);
      if ((step1Status !== 'correct' || step2Status !== 'correct') && implied === partBChoice) {
        step3Status = 'follows_from_same_mistake';
      } else {
        step3Status = 'incorrect';
      }
    }

    const steps: CodeGradeStep[] = [
      {
        stepName: 'Curves (no shift)',
        status: step1Status,
        studentAction: `${shiftPhrase('Demand', flags.demandShift)}; ${shiftPhrase('Supply', flags.supplyShift)}`,
        defaultFeedback: noShiftCorrect
          ? 'Both curves remain unshifted, which is right for an own-price change.'
          : 'A change in the good’s own price does not shift either curve.',
      },
      {
        stepName: 'Point E1 movement along the curve',
        status: step2Status,
        studentAction: `${flags.e1Relative} (${flags.onCurve})`,
        defaultFeedback:
          step2Status === 'correct'
            ? `Point E1 moves correctly along ${answerKey.expectedMovementCurve}.`
            : step2Status === 'follows_from_same_mistake'
              ? 'Point E1 follows the curve shift you drew.'
              : 'Recheck which curve and direction along the curve correspond to the price change.',
      },
      {
        stepName: 'Part B selection',
        status: step3Status,
        studentAction: partBStudentAction,
        defaultFeedback:
          step3Status === 'correct'
            ? 'Your Part B choice matches the movement along the curve.'
            : step3Status === 'follows_from_same_mistake'
              ? 'Your Part B choice matches the graph movement you drew, though that graph step needs fixing.'
              : 'Recheck whether buyers or sellers respond and whether quantity increases or decreases.',
      },
    ];

    return {
      answerKey,
      codeGrade: finalizeOutcome(steps, attemptNumber, previousDistinctMistakes, misconceptions),
    };
  }

  if (answerKey.questionType === 'single_shift') {
    const expectedCurve = answerKey.expectedDemandShift !== 'none' ? 'demand' : 'supply';
    const expectedDir =
      expectedCurve === 'demand' ? answerKey.expectedDemandShift : answerKey.expectedSupplyShift;
    const onlyDemand = flags.demandShift !== 'none' && flags.supplyShift === 'none';
    const onlySupply = flags.supplyShift !== 'none' && flags.demandShift === 'none';
    const bothShifted = flags.demandShift !== 'none' && flags.supplyShift !== 'none';
    const neitherShifted = flags.demandShift === 'none' && flags.supplyShift === 'none';

    const curveCorrect = expectedCurve === 'demand' ? onlyDemand : onlySupply;
    const step1Status: StepStatus = curveCorrect ? 'correct' : 'incorrect';

    const actualOnTarget = expectedCurve === 'demand' ? flags.demandShift : flags.supplyShift;
    let step2Status: StepStatus;
    if (curveCorrect) {
      step2Status = actualOnTarget === expectedDir ? 'correct' : 'incorrect';
      if (step2Status === 'incorrect') {
        misconceptions.push('Shifted the correct curve in the wrong direction.');
      }
    } else if (bothShifted) {
      step2Status = actualOnTarget === expectedDir ? 'correct' : 'incorrect';
    } else {
      step2Status = 'follows_from_same_mistake';
      if (neitherShifted) {
        misconceptions.push('Treated a shift as a movement along a curve.');
      } else {
        misconceptions.push('Shifted the wrong curve.');
      }
    }

    let step3Status: StepStatus;
    const placedAtIntersection = flags.movedFromE0 && flags.onCurve === 'intersection';
    const priceMatches =
      answerKey.expectedE1Price === 'up' ? flags.dpSign === 'up' : flags.dpSign === 'down';
    const qtyMatches =
      answerKey.expectedE1Quantity === 'up' ? flags.dqSign === 'up' : flags.dqSign === 'down';

    if (step1Status === 'correct' && step2Status === 'correct') {
      step3Status = placedAtIntersection && priceMatches && qtyMatches ? 'correct' : 'incorrect';
    } else if (
      placedAtIntersection ||
      (neitherShifted && flags.movedFromE0 && (flags.onCurve === 'D0' || flags.onCurve === 'S0'))
    ) {
      step3Status = 'follows_from_same_mistake';
    } else {
      step3Status = 'incorrect';
    }

    let step4Status: StepStatus;
    if (partBChoice === answerKey.partBAnswerId) {
      step4Status = 'correct';
    } else {
      const implied = impliedSingleShiftPartB(flags.demandShift, flags.supplyShift);
      if ((step1Status !== 'correct' || step2Status !== 'correct') && implied === partBChoice) {
        step4Status = 'follows_from_same_mistake';
      } else {
        step4Status = 'incorrect';
        misconceptions.push('Reversed surplus and shortage.');
      }
    }

    const steps: CodeGradeStep[] = [
      {
        stepName: 'Curve affected',
        status: step1Status,
        studentAction: `${shiftPhrase('Demand', flags.demandShift)}; ${shiftPhrase('Supply', flags.supplyShift)}`,
        defaultFeedback:
          step1Status === 'correct'
            ? `You selected the ${expectedCurve} curve.`
            : neitherShifted
              ? 'This event changes a non-price factor, so one curve shifts rather than moving along a curve.'
              : 'Recheck whether this event directly affects buyers’ willingness to buy or sellers’ ability/willingness to supply.',
      },
      {
        stepName: 'Shift direction',
        status: step2Status,
        studentAction:
          actualOnTarget === 'none'
            ? 'Target curve not shifted'
            : `${expectedCurve === 'demand' ? 'Demand' : 'Supply'} shifted ${actualOnTarget}`,
        defaultFeedback:
          step2Status === 'correct'
            ? 'You shifted the curve in the right direction.'
            : step2Status === 'follows_from_same_mistake'
              ? 'Shift direction depends on fixing which curve is affected.'
              : 'Check whether the event increases or decreases willingness at every price.',
      },
      {
        stepName: 'New equilibrium E1 position',
        status: step3Status,
        studentAction: flags.e1Relative,
        defaultFeedback:
          step3Status === 'correct'
            ? 'E1 is placed at the new curve intersection.'
            : step3Status === 'follows_from_same_mistake'
              ? 'Your E1 placement matches the curve(s) you drew.'
              : 'Drag E1 to the intersection of the new curves.',
      },
      {
        stepName: 'Part B selection',
        status: step4Status,
        studentAction: partBStudentAction,
        defaultFeedback:
          step4Status === 'correct'
            ? 'You correctly identified the market imbalance at P0.'
            : step4Status === 'follows_from_same_mistake'
              ? 'Your Part B choice matches the shift you drew on the graph.'
              : 'At the original price P0, compare quantity demanded and quantity supplied after the shift.',
      },
    ];

    return {
      answerKey,
      codeGrade: finalizeOutcome(steps, attemptNumber, previousDistinctMistakes, misconceptions),
    };
  }

  // double_shift
  const dCorrect = flags.demandShift === answerKey.expectedDemandShift;
  const sCorrect = flags.supplyShift === answerKey.expectedSupplyShift;
  const neitherShifted = flags.demandShift === 'none' && flags.supplyShift === 'none';

  const step1Status: StepStatus = dCorrect ? 'correct' : 'incorrect';
  const step2Status: StepStatus = sCorrect ? 'correct' : 'incorrect';

  if (neitherShifted) {
    misconceptions.push('Treated a shift as a movement along a curve.');
  } else {
    if (!dCorrect && flags.demandShift !== 'none') {
      misconceptions.push('Shifted the correct curve in the wrong direction.');
    }
    if (!sCorrect && flags.supplyShift !== 'none') {
      if (!misconceptions.includes('Shifted the correct curve in the wrong direction.')) {
        misconceptions.push('Shifted the correct curve in the wrong direction.');
      }
    }
  }

  let step3Status: StepStatus;
  const placedAtIntersection = flags.movedFromE0 && flags.onCurve === 'intersection';
  if (step1Status === 'correct' && step2Status === 'correct') {
    step3Status = placedAtIntersection ? 'correct' : 'incorrect';
  } else if (
    placedAtIntersection ||
    (neitherShifted && flags.movedFromE0 && (flags.onCurve === 'D0' || flags.onCurve === 'S0'))
  ) {
    step3Status = 'follows_from_same_mistake';
  } else {
    step3Status = 'incorrect';
  }

  let step4Status: StepStatus;
  if (partBChoice === answerKey.partBAnswerId) {
    step4Status = 'correct';
  } else {
    const implied = impliedDoubleShiftPartB(flags.demandShift, flags.supplyShift);
    if ((step1Status !== 'correct' || step2Status !== 'correct') && implied === partBChoice) {
      step4Status = 'follows_from_same_mistake';
    } else {
      step4Status = 'incorrect';
      if (step1Status === 'correct' && step2Status === 'correct') {
        misconceptions.push(
          'Treated an indeterminate price or quantity as determined, or as unchanged.'
        );
      }
    }
  }

  const steps: CodeGradeStep[] = [
    {
      stepName: 'Demand curve shift',
      status: step1Status,
      studentAction: shiftPhrase('Demand', flags.demandShift),
      defaultFeedback:
        step1Status === 'correct'
          ? 'Demand shifted in the right direction.'
          : 'Recheck how the demand-side event affects buyers’ willingness to buy.',
    },
    {
      stepName: 'Supply curve shift',
      status: step2Status,
      studentAction: shiftPhrase('Supply', flags.supplyShift),
      defaultFeedback:
        step2Status === 'correct'
          ? 'Supply shifted in the right direction.'
          : 'Recheck how the supply-side event affects sellers’ costs or willingness to supply.',
    },
    {
      stepName: 'New equilibrium E1 position',
      status: step3Status,
      studentAction: flags.e1Relative,
      defaultFeedback:
        step3Status === 'correct'
          ? 'E1 is placed at the intersection of D1 and S1.'
          : step3Status === 'follows_from_same_mistake'
            ? 'Your E1 placement matches the curves you drew.'
            : 'Drag E1 to the intersection of your shifted D1 and S1 curves.',
    },
    {
      stepName: 'Part B selection',
      status: step4Status,
      studentAction: partBStudentAction,
      defaultFeedback:
        step4Status === 'correct'
          ? 'You correctly identified the certain and indeterminate outcomes.'
          : step4Status === 'follows_from_same_mistake'
            ? 'Your Part B outcome matches the two shifts you drew on the graph.'
            : 'Compare whether each shift pushes price and quantity in the same direction or opposite directions.',
    },
  ];

  return {
    answerKey,
    codeGrade: finalizeOutcome(steps, attemptNumber, previousDistinctMistakes, misconceptions),
  };
}
