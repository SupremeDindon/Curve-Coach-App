import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { CURVE_COACH_SYSTEM_PROMPT } from './systemPrompt.ts';
import type {
  AdaptiveNoteKind,
  AttemptRecord,
  GradeResponse,
  GraphState,
  HintResponse,
  PartBOption,
  PlannerSpec,
  QuestionData,
  QuestionType,
  SessionSummaryResponse,
  SummaryTypeScore,
  TopicArea,
  WorkedSolution,
} from '../src/types.ts';
import {
  buildFallbackWorkedSolution,
  computeAnswerKey,
  describeAnswerKeyForPrompt,
  gradeAgainstAnswerKey,
} from '../src/lib/answerKey.ts';

const MAIN_MODEL = 'gemini-4-hydrogen';
const BACKUP_MODEL = 'gemini-3.1-flash-lite';

type RequestKind = 'scenario' | 'hint' | 'grading' | 'answer' | 'summary';

function logModelUsed(kind: RequestKind, useBackup?: boolean): void {
  if (useBackup) {
    console.log(`[model] ${kind} -> backup: ${BACKUP_MODEL}`);
  } else {
    console.log(`[model] ${kind} -> ${MAIN_MODEL}`);
  }
}

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const GEMINI_TIMEOUT_MS = 22000;
const MAIN_RETRY_DELAYS_MS = [1000, 1800, 2600];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function collectErrorText(err: unknown): string {
  const parts: string[] = [];
  if (err instanceof Error) {
    parts.push(err.name, err.message);
  } else if (typeof err === 'string') {
    parts.push(err);
  }
  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    for (const key of ['status', 'statusCode', 'code', 'statusText']) {
      if (obj[key] !== undefined) parts.push(String(obj[key]));
    }
    if (obj.error && typeof obj.error === 'object') {
      const nested = obj.error as Record<string, unknown>;
      for (const key of ['code', 'status', 'message']) {
        if (nested[key] !== undefined) parts.push(String(nested[key]));
      }
    }
    if (obj.cause) {
      parts.push(collectErrorText(obj.cause));
    }
    try {
      parts.push(JSON.stringify(err));
    } catch {
      // ignore circular structures
    }
  }
  return parts.join(' ');
}

export function extractErrorStatus(err: unknown): number | string | null {
  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    if (typeof obj.status === 'number' || typeof obj.status === 'string') return obj.status;
    if (typeof obj.statusCode === 'number' || typeof obj.statusCode === 'string') return obj.statusCode;
    if (obj.error && typeof obj.error === 'object') {
      const nested = obj.error as Record<string, unknown>;
      if (typeof nested.code === 'number' || typeof nested.code === 'string') return nested.code;
      if (typeof nested.status === 'string') return nested.status;
    }
  }
  const text = collectErrorText(err);
  if (/\b503\b/.test(text)) return 503;
  if (/\b429\b/.test(text)) return 429;
  if (/\b504\b/.test(text)) return 504;
  return null;
}

export function isBusyError(err: unknown): boolean {
  if (err instanceof SyntaxError) return true;

  if (err && typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const numericCodes = [
      obj.status,
      obj.statusCode,
      obj.code,
      (obj.error as Record<string, unknown> | undefined)?.code,
      (obj.error as Record<string, unknown> | undefined)?.status,
    ];
    for (const val of numericCodes) {
      if (
        val === 503 ||
        val === 429 ||
        val === 504 ||
        val === 502 ||
        val === 500 ||
        val === '503' ||
        val === '429' ||
        val === '504' ||
        val === '502' ||
        val === '500'
      ) {
        return true;
      }
    }
  }

  const lower = collectErrorText(err).toLowerCase();
  if (!lower) return false;

  // Never treat missing key or invalid key / auth errors as busy
  if (
    lower.includes('gemini_api_key') ||
    lower.includes('api_key_invalid') ||
    lower.includes('permission_denied') ||
    /\b403\b/.test(lower)
  ) {
    return false;
  }

  return (
    lower.includes('503') ||
    lower.includes('429') ||
    lower.includes('504') ||
    lower.includes('502') ||
    lower.includes('unavailable') ||
    lower.includes('resource_exhausted') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('too many requests') ||
    lower.includes('rate limit') ||
    lower.includes('temporarily') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('etimedout') ||
    lower.includes('deadline_exceeded') ||
    lower.includes('econnreset') ||
    lower.includes('econnrefused') ||
    lower.includes('eai_again') ||
    lower.includes('fetch failed') ||
    lower.includes('socket hang up') ||
    lower.includes('other side closed') ||
    lower.includes('und_err_') ||
    lower.includes('aborterror') ||
    lower.includes('empty_model_response') ||
    lower.includes('empty_hint_response') ||
    lower.includes('"status":"internal"') ||
    lower.includes('internal error')
  );
}

async function withTimeout<T>(fn: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('REQUEST_TIMEOUT')), GEMINI_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function callWithModelFallback<T>(
  kind: RequestKind,
  fn: (model: string) => Promise<T>,
  forceBackup = false
): Promise<T> {
  if (!forceBackup) {
    const maxAttempts = 1 + MAIN_RETRY_DELAYS_MS.length; // 1 initial + 3 retries
    let lastBusyErr: unknown = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await withTimeout(() => fn(MAIN_MODEL));
        logModelUsed(kind, false);
        return result;
      } catch (err) {
        if (!isBusyError(err)) {
          console.error(
            `[${kind}] attempt ${attempt} ${MAIN_MODEL} error:`,
            err instanceof Error ? err.message : err
          );
          throw err;
        }
        lastBusyErr = err;
        const statusTag = extractErrorStatus(err);
        console.warn(
          `[${kind}] attempt ${attempt} ${MAIN_MODEL} busy${statusTag ? ` (${statusTag})` : ''}`
        );
        if (attempt < maxAttempts) {
          await sleep(MAIN_RETRY_DELAYS_MS[attempt - 1]);
        }
      }
    }

    try {
      const backupResult = await withTimeout(() => fn(BACKUP_MODEL));
      logModelUsed(kind, true);
      return backupResult;
    } catch (backupErr) {
      console.error(
        `[${kind}] backup ${BACKUP_MODEL} failed:`,
        backupErr instanceof Error ? backupErr.message : backupErr
      );
      throw backupErr ?? lastBusyErr;
    }
  }

  try {
    const backupResult = await withTimeout(() => fn(BACKUP_MODEL));
    logModelUsed(kind, true);
    return backupResult;
  } catch (backupErr) {
    console.error(
      `[${kind}] backup ${BACKUP_MODEL} failed:`,
      backupErr instanceof Error ? backupErr.message : backupErr
    );
    throw backupErr;
  }
}

function parseModelJson<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('EMPTY_MODEL_RESPONSE');
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw err;
  }
}

function getQuestionTypeLabel(qType: QuestionType): string {
  if (qType === 'movement') return 'Movement along a curve';
  if (qType === 'single_shift') return 'One curve shift';
  return 'Both curves shift';
}

function getFixedPartA(qType: QuestionType): string {
  if (qType === 'movement') {
    return 'Leave both curves where they are. Move E1 along the correct curve to show the change, then answer Part B.';
  }
  if (qType === 'single_shift') {
    return 'Shift the curve that this event affects in the right direction, then move E1 to the new equilibrium.';
  }
  return 'Shift both curves in the right directions, then move E1 to the new equilibrium.';
}

function getFixedPartB(qType: QuestionType): { question: string; options: PartBOption[] } {
  if (qType === 'movement') {
    return {
      question: 'Which statement accurately describes the immediate response?',
      options: [
        { id: 'A', label: 'Quantity supplied increases' },
        { id: 'B', label: 'Quantity supplied decreases' },
        { id: 'C', label: 'Quantity demanded increases' },
        { id: 'D', label: 'Quantity demanded decreases' },
      ],
    };
  }
  if (qType === 'single_shift') {
    return {
      question:
        'What happens in this market at the ORIGINAL equilibrium price, after the shift but before the price adjusts?',
      options: [
        { id: 'A', label: 'Shortage' },
        { id: 'B', label: 'Surplus' },
      ],
    };
  }
  return {
    question: 'What happens to equilibrium price and quantity overall?',
    options: [
      { id: 'A', label: 'Price increases; quantity is indeterminate.' },
      { id: 'B', label: 'Price decreases; quantity is indeterminate.' },
      { id: 'C', label: 'Quantity increases; price is indeterminate.' },
      { id: 'D', label: 'Quantity decreases; price is indeterminate.' },
    ],
  };
}

export async function generateQuestion(
  spec: PlannerSpec,
  topicArea: TopicArea,
  useBackup = false,
  adaptiveNote?: AdaptiveNoteKind
): Promise<QuestionData> {
  const ai = getAIClient();
  const answerKey = computeAnswerKey(spec);
  const questionTypeLabel = getQuestionTypeLabel(spec.questionType);
  const partAPrompt = getFixedPartA(spec.questionType);
  const partB = getFixedPartB(spec.questionType);
  const stepLine = `Difficulty step: Step ${spec.difficultyStep} of 5 (${spec.difficultyStepLabel}) — ${spec.difficultyStepDescription}`;
  const keyConstraintLine = `Authoritative answer key to match (the scenario text MUST unambiguously match this curve and direction without introducing extra effects): ${describeAnswerKeyForPrompt(answerKey)}`;
  const similarLine =
    spec.isSimilarPractice && spec.avoidScenarioText
      ? `\nFollow-up similar practice rule: Write a fresh scenario on the same economic concept using the new market "${spec.market}" and completely different event wording and context. Never reuse or closely paraphrase this previous scenario: "${spec.avoidScenarioText}".`
      : '';

  let directive = '';
  if (spec.questionType === 'movement') {
    const side = spec.primaryCurve === 'demand' ? 'buyers (demand)' : 'sellers (supply)';
    const dirText =
      spec.primaryDirection === 'price_up'
        ? "an increase in the good's own price"
        : "a decrease in the good's own price";
    directive = `Generate a "Movement along a curve" scenario for the market "${spec.market}" (${spec.marketCategory}).
${stepLine}
${keyConstraintLine}
Concrete event to use: ${spec.concreteEvent || dirText}.
Focus the question explicitly on ${side}.
Do NOT reveal the answer or which curve/direction is correct in the scenario text.${similarLine}`;
  } else if (spec.questionType === 'single_shift') {
    const dirText = spec.primaryDirection === 'increase' ? 'shift right (increase)' : 'shift left (decrease)';
    directive = `Generate a "One curve shift" scenario for the market "${spec.market}" (${spec.marketCategory}).
${stepLine}
${keyConstraintLine}
Event category: "${spec.primaryEventCategory}" (${spec.primaryCurve} must ${dirText}).
Concrete event to use (tailor naturally to "${spec.market}" without swapping to a different event): ${spec.concreteEvent}.
If the category involves income, explicitly state whether the good is a normal good or an inferior good.
If the category involves related goods, explicitly state whether the other good is a substitute or a complement.
Assume downward-sloping demand, upward-sloping supply, and all other factors unchanged.
Do NOT reveal which curve shifts or which direction it shifts.${similarLine}`;
  } else {
    const dDir = spec.primaryDirection === 'increase' ? 'shift right (increase)' : 'shift left (decrease)';
    const sDir = spec.secondaryDirection === 'increase' ? 'shift right (increase)' : 'shift left (decrease)';
    directive = `Generate a "Both curves shift" scenario for the market "${spec.market}" (${spec.marketCategory}).
${stepLine}
${keyConstraintLine}
Describe TWO separate, clearly stated events without specifying their relative sizes, tailored naturally to "${spec.market}":
1. Demand-side event (${spec.primaryEventCategory}, causing demand to ${dDir}): ${spec.concreteEvent}.
2. Supply-side event (${spec.secondaryEventCategory}, causing supply to ${sDir}): ${spec.secondaryConcreteEvent}.
If income is involved, state whether the good is normal or inferior. If related goods are involved, state whether they are substitutes or complements.
Assume downward-sloping demand, upward-sloping supply, and other factors unchanged.
Do NOT hint at shift directions or relative sizes.${similarLine}`;
  }

  const parsed = await callWithModelFallback(
    'scenario',
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: directive,
        config: {
          systemInstruction: CURVE_COACH_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scenarioTitle: {
                type: Type.STRING,
                description: 'Short 3-6 word market headline, e.g. "Market for electric scooters".',
              },
              scenarioText: {
                type: Type.STRING,
                description:
                  'Clear 2-3 sentence scenario naming the good/service, the exact event(s), and who/what is affected, without giving away the answer.',
              },
              assumptions: {
                type: Type.STRING,
                description:
                  'Explicit assumptions stated to the learner (e.g. "Assume downward-sloping demand, upward-sloping supply, and other factors unchanged." plus normal/inferior or substitute/complement if relevant).',
              },
            },
            required: ['scenarioTitle', 'scenarioText', 'assumptions'],
          },
        },
      });

      return parseModelJson<{
        scenarioTitle: string;
        scenarioText: string;
        assumptions: string;
      }>(response.text);
    },
    useBackup
  );

  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    questionType: spec.questionType,
    questionTypeLabel,
    difficulty: spec.difficulty,
    difficultyStep: spec.difficultyStep,
    difficultyLabel: spec.difficultyStepLabel,
    ...(adaptiveNote ? { adaptiveNote } : {}),
    topicArea,
    market: spec.market,
    scenarioTitle: parsed.scenarioTitle || `Market for ${spec.market}`,
    scenarioText: parsed.scenarioText,
    assumptions:
      parsed.assumptions ||
      'Assume downward-sloping demand, upward-sloping supply, and all other factors unchanged.',
    partAPrompt,
    partBQuestion: partB.question,
    partBOptions: partB.options,
    plannerSpec: spec,
    answerKey,
  };
}

export async function generateHint(
  question: QuestionData,
  graphWords: string,
  partBChoice: string | null,
  hintNumber: number,
  previousHints: string[],
  useBackup = false
): Promise<HintResponse> {
  if (hintNumber > 2) {
    return {
      hintText:
        'You have reached the 2-hint limit for this scenario. You can submit your current answer to check it, or click Answer to view the full worked solution.',
      stepTargeted: 'limit',
      limitReached: true,
    };
  }

  const ai = getAIClient();
  const prompt = `The learner requested Hint ${hintNumber} of 2 for this scenario.

Question Type: ${question.questionTypeLabel}
Difficulty: ${question.difficulty}
Market: ${question.market}
Scenario: ${question.scenarioText}
Assumptions: ${question.assumptions}
Part B Question: ${question.partBQuestion}
Options: ${(question.partBOptions ?? []).map((o) => `${o.id}. ${o.label}`).join(' | ')}

Current student graph state: ${graphWords}
Current student Part B selection: ${partBChoice ?? 'None selected yet'}
Previous hints given in this question: ${previousHints.length > 0 ? previousHints.join(' || ') : 'None'}

Follow the Hints rules in your system instructions strictly:
- Give a hint for the NEXT unfinished step only (in order: which curve the first event affects, its direction, then the second event for two shifts, then Part B). Do NOT give a hint about Part B until Part A is meaningfully answered on the graph.
- Hint 1: point to the factor that matters for the next step and ask one question about it. Do NOT name which curve or which direction.
- Hint 2: give the general rule for that same step in one sentence, then ask the learner to apply it. Do NOT state the direction for this scenario or the correct Part B option.
- Keep the hint to 2 or 3 sentences.`;

  return callWithModelFallback(
    'hint',
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: CURVE_COACH_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hintText: {
                type: Type.STRING,
                description: '2-3 sentence gradual hint following Hint 1 or Hint 2 rules without revealing the answer.',
              },
              stepTargeted: {
                type: Type.STRING,
                description: 'Short label for the step targeted by this hint.',
              },
            },
            required: ['hintText', 'stepTargeted'],
          },
        },
      });

      const parsed = parseModelJson<{
        hintText?: string;
        stepTargeted?: string;
      }>(response.text);

      const hintText = (parsed.hintText ?? '').trim();
      if (!hintText) {
        throw new Error('EMPTY_HINT_RESPONSE');
      }

      return {
        hintText,
        stepTargeted: (parsed.stepTargeted ?? 'Next step').trim(),
        limitReached: false,
      };
    },
    useBackup
  );
}

export async function gradeAnswer(
  question: QuestionData,
  graphWords: string,
  partBChoice: string | null,
  attemptNumber: number,
  previousDistinctMistakes: number | null,
  useBackup = false,
  graphState?: GraphState | null
): Promise<GradeResponse> {
  const { answerKey, codeGrade } = gradeAgainstAnswerKey(
    question,
    graphState,
    graphWords,
    partBChoice,
    attemptNumber,
    previousDistinctMistakes
  );

  if (codeGrade.isIncomplete) {
    return {
      verdict: 'incomplete',
      missingParts: codeGrade.missingParts,
      steps: [],
      misconceptions: [],
      distinctMistakeCount: 0,
      tutorFeedback: 'Please complete both Part A (the graph) and Part B before submitting.',
      retryAllowed: true,
      shouldRevealSolution: false,
    };
  }

  const ai = getAIClient();
  const options = question.partBOptions ?? [];
  const chosenOptionObj = options.find((o) => o.id === partBChoice);
  const chosenLabel = chosenOptionObj
    ? `${chosenOptionObj.id}. ${chosenOptionObj.label}`
    : 'No option selected';

  const codeVerdictBlock = codeGrade.steps
    .map(
      (s, i) =>
        `  ${i + 1}. stepName: "${s.stepName}" | status: "${s.status}" | studentAction: "${s.studentAction}"`
    )
    .join('\n');

  const prompt = `Write grading explanations for this Curve Coach attempt using the authoritative answer key and code-computed verdicts below.

Question Type: ${question.questionTypeLabel} (${question.questionType})
Difficulty: ${question.difficulty}
Market: ${question.market}
Scenario: ${question.scenarioText}
Assumptions: ${question.assumptions}
Part B Question: ${question.partBQuestion}
Part B Options: ${options.map((o) => `${o.id}. ${o.label}`).join(' | ')}

Authoritative Answer Key:
${describeAnswerKeyForPrompt(answerKey)}

Learner's Submission (Attempt #${attemptNumber}):
- Part A (Interactive Graph converted to words): ${graphWords}
- Part B Selection: ${chosenLabel}
- Previous attempt distinct mistake count: ${previousDistinctMistakes === null ? 'None (first attempt)' : previousDistinctMistakes}

Authoritative Code Verdicts (DO NOT CHANGE):
- verdict: "${codeGrade.verdict}"
- distinctMistakeCount: ${codeGrade.distinctMistakeCount}
- retryAllowed: ${codeGrade.retryAllowed}
- shouldRevealSolution: ${codeGrade.shouldRevealSolution}
- steps:
${codeVerdictBlock}
- candidate misconceptions detected: ${codeGrade.suggestedMisconceptions.length > 0 ? codeGrade.suggestedMisconceptions.join(' | ') : 'None'}

Use this answer key and these verdicts; do not re-decide them. Only write the explanations, the misconception and the retry hint, following the existing rules.
Keep the exact stepName, status, and studentAction for each step in the same order.
${
  codeGrade.retryAllowed
    ? 'CRITICAL: retryAllowed is true and shouldRevealSolution is false. Do NOT reveal the correct curve, direction, equilibrium change, or Part B option in tutorFeedback or step feedback! Explain why their choice does not fit the event and give a short retry hint. Do NOT include workedSolution.'
    : `Include workedSolution matching the authoritative answer key (partBAnswer must be "${answerKey.partBAnswerFull}").`
}`;

  const modelResult = await callWithModelFallback(
    'grading',
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: CURVE_COACH_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verdict: {
                type: Type.STRING,
                description: 'Must match the authoritative code verdict.',
              },
              missingParts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stepName: { type: Type.STRING },
                    status: {
                      type: Type.STRING,
                      description: 'Must match the authoritative code status.',
                    },
                    studentAction: { type: Type.STRING },
                    feedback: { type: Type.STRING },
                  },
                  required: ['stepName', 'status', 'studentAction', 'feedback'],
                },
              },
              misconceptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              distinctMistakeCount: {
                type: Type.INTEGER,
              },
              tutorFeedback: {
                type: Type.STRING,
                description:
                  'Concise overall feedback + retry hint (never spoiling answer when retryAllowed is true).',
              },
              retryAllowed: {
                type: Type.BOOLEAN,
              },
              shouldRevealSolution: {
                type: Type.BOOLEAN,
              },
              workedSolution: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                  partBAnswer: { type: Type.STRING },
                  ruleToRemember: { type: Type.STRING },
                },
                required: ['summary', 'steps', 'partBAnswer', 'ruleToRemember'],
              },
            },
            required: [
              'verdict',
              'steps',
              'misconceptions',
              'distinctMistakeCount',
              'tutorFeedback',
              'retryAllowed',
              'shouldRevealSolution',
            ],
          },
        },
      });

      return parseModelJson<GradeResponse>(response.text);
    },
    useBackup
  );

  // Enforce code verdicts unconditionally: if the model disagrees, the code verdict wins.
  const modelSteps = Array.isArray(modelResult.steps) ? modelResult.steps : [];
  const mergedSteps = codeGrade.steps.map((codeStep, idx) => {
    const norm = (str: string) => str.trim().toLowerCase();
    const matched =
      modelSteps.find((ms) => norm(ms.stepName) === norm(codeStep.stepName)) ?? modelSteps[idx];
    return {
      stepName: codeStep.stepName,
      status: codeStep.status,
      studentAction: codeStep.studentAction,
      feedback: matched?.feedback?.trim() || codeStep.defaultFeedback,
    };
  });

  const misconceptions =
    codeGrade.distinctMistakeCount === 0
      ? []
      : Array.isArray(modelResult.misconceptions) && modelResult.misconceptions.length > 0
        ? modelResult.misconceptions
        : codeGrade.suggestedMisconceptions;

  const workedSolution = codeGrade.shouldRevealSolution
    ? modelResult.workedSolution?.summary?.trim()
      ? {
          ...modelResult.workedSolution,
          partBAnswer: answerKey.partBAnswerFull,
        }
      : buildFallbackWorkedSolution(question, answerKey)
    : undefined;

  return {
    verdict: codeGrade.verdict,
    steps: mergedSteps,
    misconceptions,
    distinctMistakeCount: codeGrade.distinctMistakeCount,
    tutorFeedback:
      modelResult.tutorFeedback?.trim() ||
      (codeGrade.verdict === 'correct'
        ? 'Correct! Every step matches the economic reasoning.'
        : 'Check the highlighted step(s) above and adjust your answer.'),
    retryAllowed: codeGrade.retryAllowed,
    shouldRevealSolution: codeGrade.shouldRevealSolution,
    ...(workedSolution ? { workedSolution } : {}),
  };
}

export async function getWorkedSolution(
  question: QuestionData,
  useBackup = false
): Promise<WorkedSolution> {
  const ai = getAIClient();
  const answerKey = question.answerKey ?? computeAnswerKey(question.plannerSpec);
  const options = question.partBOptions ?? [];
  const prompt = `The learner clicked "Answer" to see the full worked solution immediately.

Question Type: ${question.questionTypeLabel} (${question.questionType})
Difficulty: ${question.difficulty}
Market: ${question.market}
Scenario: ${question.scenarioText}
Assumptions: ${question.assumptions}
Part B Question: ${question.partBQuestion}
Part B Options: ${options.map((o) => `${o.id}. ${o.label}`).join(' | ')}

Authoritative Answer Key (use these exact results; do not contradict them):
${describeAnswerKeyForPrompt(answerKey)}
Part B answer MUST be: "${answerKey.partBAnswerFull}"

Provide the complete, clearly structured step-by-step worked solution explaining the event, curve/point change on the D0/S0/E0 -> D1/S1/E1 graph, Part B answer, and a concise rule to remember.`;

  const solution = await callWithModelFallback(
    'answer',
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: CURVE_COACH_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
              partBAnswer: { type: Type.STRING },
              ruleToRemember: { type: Type.STRING },
            },
            required: ['summary', 'steps', 'partBAnswer', 'ruleToRemember'],
          },
        },
      });

      return parseModelJson<WorkedSolution>(response.text);
    },
    useBackup
  );

  return {
    ...solution,
    partBAnswer: answerKey.partBAnswerFull,
  };
}

export async function generateSessionSummary(
  records: AttemptRecord[],
  useBackup = false
): Promise<SessionSummaryResponse> {
  const types: QuestionType[] = ['movement', 'single_shift', 'double_shift'];
  const scoresByType: SummaryTypeScore[] = types.map((t) => {
    const ofType = records.filter((r) => r.question.questionType === t && r.attemptsCount > 0);
    const independent = ofType.filter((r) => r.solvedIndependently).length;
    return {
      questionType: t,
      label: getQuestionTypeLabel(t),
      solvedIndependently: independent,
      attempted: ofType.length,
    };
  });

  if (records.length === 0) {
    return {
      scoresByType,
      whatWentWell: [],
      mostFrequentMisconception: null,
      reviewPriorities: ['Complete at least one question to generate personalized review priorities.'],
      struggledSolutions: [],
      practicedScenarios: [],
      suggestedPractice: [
        {
          title: 'Start with a warm-up single shift',
          reason: 'Practice identifying which curve shifts and whether a shortage or surplus forms.',
          mode: 'single_shift',
          topicArea: 'any',
          difficulty: 'easy',
        },
      ],
      encouragementNote: 'Whenever you are ready, pick a mode and try a scenario.',
    };
  }

  const ai = getAIClient();
  const digest = records.map((r, idx) => ({
    index: idx + 1,
    questionId: r.questionId,
    questionType: r.question.questionType,
    questionTypeLabel: r.question.questionTypeLabel,
    difficulty: r.question.difficulty,
    market: r.question.market,
    scenarioText: r.question.scenarioText,
    assumptions: r.question.assumptions,
    partBQuestion: r.question.partBQuestion,
    partBOptions: r.question.partBOptions,
    answerKey: (r.question.answerKey ?? computeAnswerKey(r.question.plannerSpec)).shortKeyLabel,
    solvedIndependently: r.solvedIndependently,
    solvedEventually: r.solvedEventually,
    usedHints: r.usedHints,
    revealedSolution: r.revealedSolution,
    attemptsCount: r.attemptsCount,
    lastStudentMistakeSummary: r.lastStudentMistakeSummary,
    misconceptions: r.misconceptions,
    existingWorkedSolution: r.workedSolution ?? null,
  }));

  const prompt = `Generate the end-of-session summary for this Curve Coach session.

Computed scores by question type (independent solves / attempted):
${scoresByType.map((s) => `- ${s.label}: ${s.solvedIndependently} / ${s.attempted}`).join('\n')}

Session records:
${JSON.stringify(digest, null, 2)}

Follow the Session record and summary instructions strictly:
1. Identify concepts handled well (do not invent strengths if none, and do not repeat explanations of concepts they already handled cleanly).
2. Identify the most frequent misconception (if any) and 1-2 concrete review priorities. If there is too little evidence to identify a pattern, say so plainly. If no difficulties were observed, say so briefly without inventing weaknesses.
3. For struggledSolutions: include EVERY scenario where the learner answered incorrectly on an attempt, used hints, or revealed the solution (i.e. !solvedIndependently). For each one, provide their mistake summary, the full worked solution (summary, steps, partBAnswer, ruleToRemember), and a concise ruleReminder.
4. Provide a short list of practicedScenarios (market, questionTypeLabel, outcome string like "Solved independently", "Solved with 1 hint", "Solved on retry", "Solution viewed").
5. Provide 1-3 suggestedPractice items targeting the concepts struggled with (using valid mode: "movement" | "single_shift" | "double_shift" | "mixed", valid topicArea: "any" | "demand_income" | "demand_related_goods" | "demand_tastes" | "demand_expectations" | "demand_buyers" | "supply_input_costs" | "supply_technology" | "supply_expectations" | "supply_sellers" | "supply_taxes_subsidies", and valid difficulty: "easy" | "medium" | "hard").
6. Keep encouragementNote grounded and aligned with Curve Coach's purpose (extra practice alongside lectures and textbook, not a grade predictor).`;

  const parsed = await callWithModelFallback(
    'summary',
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: CURVE_COACH_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              whatWentWell: { type: Type.ARRAY, items: { type: Type.STRING } },
              mostFrequentMisconception: { type: Type.STRING, nullable: true },
              reviewPriorities: { type: Type.ARRAY, items: { type: Type.STRING } },
              struggledSolutions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    questionId: { type: Type.STRING },
                    market: { type: Type.STRING },
                    questionTypeLabel: { type: Type.STRING },
                    scenarioText: { type: Type.STRING },
                    studentMistake: { type: Type.STRING },
                    correctSolution: {
                      type: Type.OBJECT,
                      properties: {
                        summary: { type: Type.STRING },
                        steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                        partBAnswer: { type: Type.STRING },
                        ruleToRemember: { type: Type.STRING },
                      },
                      required: ['summary', 'steps', 'partBAnswer', 'ruleToRemember'],
                    },
                    ruleReminder: { type: Type.STRING },
                  },
                  required: [
                    'questionId',
                    'market',
                    'questionTypeLabel',
                    'scenarioText',
                    'studentMistake',
                    'correctSolution',
                    'ruleReminder',
                  ],
                },
              },
              practicedScenarios: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    market: { type: Type.STRING },
                    questionTypeLabel: { type: Type.STRING },
                    outcome: { type: Type.STRING },
                  },
                  required: ['market', 'questionTypeLabel', 'outcome'],
                },
              },
              suggestedPractice: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    mode: { type: Type.STRING },
                    topicArea: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                  },
                  required: ['title', 'reason', 'mode', 'topicArea', 'difficulty'],
                },
              },
              encouragementNote: { type: Type.STRING },
            },
            required: [
              'whatWentWell',
              'reviewPriorities',
              'struggledSolutions',
              'practicedScenarios',
              'suggestedPractice',
              'encouragementNote',
            ],
          },
        },
      });

      return parseModelJson<Omit<SessionSummaryResponse, 'scoresByType'>>(
        response.text
      );
    },
    useBackup
  );

  return {
    scoresByType,
    whatWentWell: parsed.whatWentWell ?? [],
    mostFrequentMisconception: parsed.mostFrequentMisconception || null,
    reviewPriorities: parsed.reviewPriorities ?? [],
    struggledSolutions: parsed.struggledSolutions ?? [],
    practicedScenarios: parsed.practicedScenarios ?? [],
    suggestedPractice: parsed.suggestedPractice ?? [],
    encouragementNote: parsed.encouragementNote ?? '',
  };
}
