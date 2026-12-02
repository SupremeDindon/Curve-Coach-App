import React, { useEffect, useRef, useState } from 'react';
import { Bookmark } from 'lucide-react';
import type {
  AdaptiveNoteKind,
  AttemptRecord,
  Difficulty,
  DifficultyStep,
  GradeResponse,
  GraphState,
  HintResponse,
  PracticeMode,
  QuestionData,
  QuestionType,
  SavedLikedItem,
  SavedWrongConceptItem,
  SessionSummaryResponse,
  SimilarTarget,
  SuggestedPracticeItem,
  SummaryStruggledItem,
  TopicArea,
  WorkedSolution,
} from './types.ts';
import { INITIAL_GRAPH_STATE, describeGraph } from './lib/graphUtils.ts';
import { gradeAgainstAnswerKey } from './lib/answerKey.ts';
import { difficultyToStep, getStepInfo } from './lib/constants.ts';
import { StartScreen } from './components/StartScreen.tsx';
import { PracticeScreen } from './components/PracticeScreen.tsx';
import { SummaryScreen } from './components/SummaryScreen.tsx';
import { MyPracticeView } from './components/MyPracticeView.tsx';
import { ApiStatusBanner } from './components/ApiStatusBanner.tsx';

type ScreenView = 'start' | 'practice' | 'summary' | 'my_practice';

const LIKED_STORAGE_KEY = 'curve_coach_liked_v1';
const WRONG_STORAGE_KEY = 'curve_coach_wrong_v1';

function loadStorage<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [screen, setScreen] = useState<ScreenView>('start');
  const [previousScreen, setPreviousScreen] = useState<ScreenView>('start');

  // Practice settings
  const [mode, setMode] = useState<PracticeMode>('mixed');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [topicArea, setTopicArea] = useState<TopicArea>('any');

  // Session randomization & adaptive difficulty state
  const [usedMarkets, setUsedMarkets] = useState<string[]>([]);
  const [usedConcreteEvents, setUsedConcreteEvents] = useState<string[]>([]);
  const [recentQuestionTypes, setRecentQuestionTypes] = useState<QuestionType[]>([]);
  const [recentCombos, setRecentCombos] = useState<string[]>([]);
  const [sessionRecords, setSessionRecords] = useState<AttemptRecord[]>([]);
  const [adaptiveStep, setAdaptiveStep] = useState<DifficultyStep>(() =>
    difficultyToStep('medium')
  );
  const [highestStepReached, setHighestStepReached] = useState<DifficultyStep>(() =>
    difficultyToStep('medium')
  );
  const [consecutiveSimilarMisses, setConsecutiveSimilarMisses] = useState(0);
  const [pendingSimilarTarget, setPendingSimilarTarget] = useState<SimilarTarget | null>(null);
  const [pendingAdaptiveNote, setPendingAdaptiveNote] = useState<AdaptiveNoteKind | null>(null);
  const [pendingAdaptiveLog, setPendingAdaptiveLog] = useState<string | null>(null);

  // Active question state
  const [currentQuestion, setCurrentQuestion] = useState<QuestionData | null>(null);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [questionSettled, setQuestionSettled] = useState(false);
  const [graphState, setGraphState] = useState<GraphState>(INITIAL_GRAPH_STATE);
  const [partBChoice, setPartBChoice] = useState<string | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintLimitNotice, setHintLimitNotice] = useState(false);
  const [attemptNumber, setAttemptNumber] = useState(0);
  const [previousDistinctMistakes, setPreviousDistinctMistakes] = useState<number | null>(null);
  const [grade, setGrade] = useState<GradeResponse | null>(null);
  const [revealedSolution, setRevealedSolution] = useState<WorkedSolution | null>(null);
  const [isEditingRetry, setIsEditingRetry] = useState(false);

  // Summary state
  const [summaryData, setSummaryData] = useState<SessionSummaryResponse | null>(null);

  // Saved lists
  const [likedItems, setLikedItems] = useState<SavedLikedItem[]>(() =>
    loadStorage<SavedLikedItem>(LIKED_STORAGE_KEY)
  );
  const [wrongItems, setWrongItems] = useState<SavedWrongConceptItem[]>(() =>
    loadStorage<SavedWrongConceptItem>(WRONG_STORAGE_KEY)
  );

  // Loading & error states
  const [isLoadingQuestion, setIsLoadingQuestion] = useState(false);
  const [isLoadingHint, setIsLoadingHint] = useState(false);
  const [isLoadingGrade, setIsLoadingGrade] = useState(false);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const retryActionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(likedItems));
    } catch {
      // ignore storage quota failures
    }
  }, [likedItems]);

  useEffect(() => {
    try {
      localStorage.setItem(WRONG_STORAGE_KEY, JSON.stringify(wrongItems));
    } catch {
      // ignore storage quota failures
    }
  }, [wrongItems]);

  const postJsonWithRetry = async <T,>(
    url: string,
    payload: Record<string, unknown>
  ): Promise<T> => {
    const requestTimeoutMs = 130000;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), requestTimeoutMs);
    const busyNoticeTimer = window.setTimeout(() => {
      setBusyMessage('Curve Coach is busy, trying again…');
    }, 3500);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      let data: { error?: string; retryable?: boolean } | null = null;
      try {
        data = (await res.json()) as { error?: string; retryable?: boolean };
      } catch {
        data = null;
      }

      if (res.ok && data !== null) {
        return data as T;
      }

      if (res.status === 403) {
        throw new Error(
          data?.error || 'Authentication failed. Please check Settings > Secrets.'
        );
      }

      throw new Error("Curve Coach couldn't reach the AI. Please try again.");
    } catch (err) {
      if (err instanceof Error && err.message.includes('Settings > Secrets')) {
        throw err;
      }
      throw new Error("Curve Coach couldn't reach the AI. Please try again.");
    } finally {
      window.clearTimeout(timeoutId);
      window.clearTimeout(busyNoticeTimer);
      setBusyMessage(null);
    }
  };

  const resetQuestionInteractions = () => {
    setQuestionSettled(false);
    setGraphState(INITIAL_GRAPH_STATE);
    setPartBChoice(null);
    setHints([]);
    setHintsUsed(0);
    setHintLimitNotice(false);
    setAttemptNumber(0);
    setPreviousDistinctMistakes(null);
    setGrade(null);
    setRevealedSolution(null);
    setIsEditingRetry(false);
    setBusyMessage(null);
    setErrorBanner(null);
    retryActionRef.current = null;
  };

  const formatSimilarConcept = (q: QuestionData): string => {
    const spec = q.plannerSpec;
    if (q.questionType === 'movement') {
      return `${spec.primaryCurve} ${spec.primaryDirection === 'price_up' ? 'price up' : 'price down'}`;
    }
    if (q.questionType === 'single_shift') {
      return `${spec.primaryCurve} ${spec.primaryDirection === 'increase' ? 'right' : 'left'}`;
    }
    const dDir = spec.primaryDirection === 'increase' ? 'right' : 'left';
    const sDir = spec.secondaryDirection === 'increase' ? 'right' : 'left';
    return `${spec.primaryCurve} ${dDir} & ${spec.secondaryCurve ?? 'supply'} ${sDir}`;
  };

  const settleQuestionOutcome = (outcome: 'solved_first_try' | 'solved_assisted' | 'missed') => {
    if (!currentQuestion || questionSettled) return;
    setQuestionSettled(true);

    const currentStep = currentQuestion.difficultyStep ?? adaptiveStep;

    if (outcome === 'solved_first_try') {
      const nextStep = Math.min(5, currentStep + 1) as DifficultyStep;
      setAdaptiveStep(nextStep);
      setHighestStepReached((prev) => (nextStep > prev ? nextStep : prev));
      setConsecutiveSimilarMisses(0);
      setPendingSimilarTarget(null);
      setPendingAdaptiveNote(nextStep > currentStep ? 'level_up' : null);
      setPendingAdaptiveLog(
        nextStep > currentStep
          ? `[adaptive] correct first try -> step ${nextStep} (${getStepInfo(nextStep).label})`
          : `[adaptive] correct first try -> stay at step ${nextStep} (max)`
      );
      return;
    }

    if (outcome === 'solved_assisted') {
      setAdaptiveStep(currentStep);
      setConsecutiveSimilarMisses(0);
      setPendingSimilarTarget(null);
      setPendingAdaptiveNote(null);
      setPendingAdaptiveLog(
        `[adaptive] correct with hints/retry -> stay at step ${currentStep} (${getStepInfo(currentStep).label})`
      );
      return;
    }

    const conceptLabel = formatSimilarConcept(currentQuestion);
    const similarTarget: SimilarTarget = {
      questionType: currentQuestion.questionType,
      primaryCurve: currentQuestion.plannerSpec.primaryCurve,
      primaryDirection: currentQuestion.plannerSpec.primaryDirection,
      secondaryCurve: currentQuestion.plannerSpec.secondaryCurve,
      secondaryDirection: currentQuestion.plannerSpec.secondaryDirection,
      avoidMarket: currentQuestion.market,
      avoidScenarioText: currentQuestion.scenarioText,
    };

    const nextMissStreak =
      currentQuestion.adaptiveNote === 'similar' ? consecutiveSimilarMisses + 1 : 0;

    if (nextMissStreak >= 2 && currentStep > 1) {
      const nextStep = (currentStep - 1) as DifficultyStep;
      setAdaptiveStep(nextStep);
      setConsecutiveSimilarMisses(0);
      setPendingSimilarTarget(similarTarget);
      setPendingAdaptiveNote('similar');
      setPendingAdaptiveLog(
        `[adaptive] 2 similar misses -> step down to step ${nextStep} (${getStepInfo(nextStep).label}), similar question (${conceptLabel})`
      );
    } else {
      setAdaptiveStep(currentStep);
      setConsecutiveSimilarMisses(nextMissStreak);
      setPendingSimilarTarget(similarTarget);
      setPendingAdaptiveNote('similar');
      setPendingAdaptiveLog(
        `[adaptive] missed -> similar question (${conceptLabel}), step ${currentStep} (${getStepInfo(currentStep).label})`
      );
    }
  };

  const fetchNewQuestion = async (
    targetMode: PracticeMode = mode,
    targetDifficulty: Difficulty = difficulty,
    targetTopic: TopicArea = topicArea,
    overrides?: {
      step?: DifficultyStep;
      similarTarget?: SimilarTarget | null;
      adaptiveNote?: AdaptiveNoteKind | null;
      adaptiveLog?: string | null;
    }
  ) => {
    const effectiveStep = overrides?.step ?? adaptiveStep;
    const effectiveSimilar =
      overrides && 'similarTarget' in overrides ? overrides.similarTarget : pendingSimilarTarget;
    const effectiveNote =
      overrides && 'adaptiveNote' in overrides ? overrides.adaptiveNote : pendingAdaptiveNote;
    const effectiveLog =
      overrides && 'adaptiveLog' in overrides ? overrides.adaptiveLog : pendingAdaptiveLog;

    setIsLoadingQuestion(true);
    setBusyMessage(null);
    setErrorBanner(null);
    retryActionRef.current = () =>
      fetchNewQuestion(targetMode, targetDifficulty, targetTopic, overrides);

    try {
      const q = await postJsonWithRetry<QuestionData>('/api/question', {
        mode: targetMode,
        difficulty: targetDifficulty,
        difficultyStep: effectiveStep,
        topicArea: targetTopic,
        usedMarkets,
        usedConcreteEvents,
        recentQuestionTypes,
        recentCombos,
        similarTarget: effectiveSimilar ?? null,
        adaptiveNote: effectiveNote ?? null,
        adaptiveLog: effectiveLog ?? null,
      });

      resetQuestionInteractions();
      setPendingSimilarTarget(null);
      setPendingAdaptiveNote(null);
      setPendingAdaptiveLog(null);
      setCurrentQuestion(q);
      setQuestionNumber((prev) => prev + 1);
      setHighestStepReached((prev) =>
        q.difficultyStep && q.difficultyStep > prev ? q.difficultyStep : prev
      );

      setUsedMarkets((prev) => [...prev, q.market]);
      const newlyUsedEvents: string[] = [];
      if (q.plannerSpec.concreteEvent) newlyUsedEvents.push(q.plannerSpec.concreteEvent);
      if (q.plannerSpec.secondaryConcreteEvent) {
        newlyUsedEvents.push(q.plannerSpec.secondaryConcreteEvent);
      }
      if (newlyUsedEvents.length > 0) {
        setUsedConcreteEvents((prev) => [...prev, ...newlyUsedEvents]);
      }
      setRecentQuestionTypes((prev) => [...prev, q.questionType]);

      const comboKey =
        q.plannerSpec.questionType === 'double_shift'
          ? `demand:${q.plannerSpec.primaryDirection}|supply:${q.plannerSpec.secondaryDirection}`
          : `${q.plannerSpec.primaryCurve}:${q.plannerSpec.primaryDirection}`;
      setRecentCombos((prev) => [...prev, comboKey]);

      setScreen('practice');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Curve Coach couldn't reach the AI. Please try again."
      );
    } finally {
      setBusyMessage(null);
      setIsLoadingQuestion(false);
    }
  };

  const upsertSessionRecord = (
    q: QuestionData,
    updater: (existing: AttemptRecord | undefined) => AttemptRecord
  ) => {
    setSessionRecords((prev) => {
      const idx = prev.findIndex((r) => r.questionId === q.id);
      const nextItem = updater(idx >= 0 ? prev[idx] : undefined);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = nextItem;
        return copy;
      }
      return [...prev, nextItem];
    });
  };

  const handleRequestHint = async () => {
    if (!currentQuestion || isLoadingHint) return;
    if (hintsUsed >= 2) {
      setErrorBanner(null);
      setBusyMessage(null);
      setHintLimitNotice(true);
      return;
    }

    const nextHintNumber = hintsUsed + 1;
    setIsLoadingHint(true);
    setBusyMessage(null);
    setErrorBanner(null);
    retryActionRef.current = handleRequestHint;

    try {
      const graphDesc = describeGraph(graphState);
      const hintData = await postJsonWithRetry<HintResponse>('/api/hint', {
        question: currentQuestion,
        graphWords: graphDesc.detailedWords,
        partBChoice,
        hintNumber: nextHintNumber,
        previousHints: hints,
      });
      retryActionRef.current = null;
      const trimmedHint = hintData.hintText?.trim() ?? '';
      if (hintData.limitReached || !trimmedHint) {
        setHintLimitNotice(true);
      } else {
        setHints((prev) => [...prev, trimmedHint]);
        setHintsUsed(nextHintNumber);
        upsertSessionRecord(currentQuestion, (existing) => ({
          questionId: currentQuestion.id,
          question: currentQuestion,
          difficultyStep: existing?.difficultyStep ?? currentQuestion.difficultyStep,
          difficultyLabel: existing?.difficultyLabel ?? currentQuestion.difficultyLabel,
          firstAttemptCorrect: existing?.firstAttemptCorrect ?? null,
          solvedIndependently: existing?.solvedIndependently ?? false,
          solvedEventually: existing?.solvedEventually ?? false,
          usedHints: nextHintNumber,
          revealedSolution: existing?.revealedSolution ?? false,
          attemptsCount: existing?.attemptsCount ?? 0,
          lastDistinctMistakes: existing?.lastDistinctMistakes ?? null,
          lastStudentMistakeSummary: existing?.lastStudentMistakeSummary ?? '',
          misconceptions: existing?.misconceptions ?? [],
          workedSolution: existing?.workedSolution,
        }));
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Curve Coach couldn't reach the AI. Please try again."
      );
    } finally {
      setBusyMessage(null);
      setIsLoadingHint(false);
    }
  };

  const handleSubmit = async () => {
    if (!currentQuestion || isLoadingGrade) return;
    const graphDesc = describeGraph(graphState);

    // Quick local completeness check before hitting API if clearly empty
    if (!partBChoice || !graphDesc.hasGraphAction) {
      const missing: string[] = [];
      if (!graphDesc.hasGraphAction) {
        missing.push('Part A: Drag a curve or the E1 dot on the graph to show your answer.');
      }
      if (!partBChoice) {
        missing.push('Part B: Choose one of the multiple-choice options.');
      }
      setIsEditingRetry(false);
      setGrade({
        verdict: 'incomplete',
        missingParts: missing,
        steps: [],
        misconceptions: [],
        distinctMistakeCount: 0,
        tutorFeedback: 'Please complete both Part A (the graph) and Part B before submitting.',
        retryAllowed: true,
        shouldRevealSolution: false,
      });
      return;
    }

    const nextAttempt = attemptNumber + 1;
    const { codeGrade } = gradeAgainstAnswerKey(
      currentQuestion,
      graphState,
      graphDesc.detailedWords,
      partBChoice,
      nextAttempt,
      previousDistinctMistakes
    );

    setIsLoadingGrade(true);
    setBusyMessage(null);
    setErrorBanner(null);
    retryActionRef.current = handleSubmit;

    try {
      const result = await postJsonWithRetry<GradeResponse>('/api/grade', {
        question: currentQuestion,
        graphWords: graphDesc.detailedWords,
        graphState,
        partBChoice,
        attemptNumber: nextAttempt,
        previousDistinctMistakes,
      });

      const authoritativeResult: GradeResponse = {
        ...result,
        verdict: codeGrade.verdict,
        distinctMistakeCount: codeGrade.distinctMistakeCount,
        retryAllowed: codeGrade.retryAllowed,
        shouldRevealSolution: codeGrade.shouldRevealSolution,
        steps: codeGrade.steps.map((cs, idx) => {
          const matched =
            result.steps?.find(
              (ms) => ms.stepName.trim().toLowerCase() === cs.stepName.trim().toLowerCase()
            ) ?? result.steps?.[idx];
          return {
            stepName: cs.stepName,
            status: cs.status,
            studentAction: cs.studentAction,
            feedback: matched?.feedback?.trim() || cs.defaultFeedback,
          };
        }),
        workedSolution: codeGrade.shouldRevealSolution ? result.workedSolution : undefined,
      };

      retryActionRef.current = null;
      setIsEditingRetry(false);
      setGrade(authoritativeResult);

      if (authoritativeResult.verdict !== 'incomplete') {
        setAttemptNumber(nextAttempt);
        setPreviousDistinctMistakes(authoritativeResult.distinctMistakeCount);
        if (authoritativeResult.shouldRevealSolution && authoritativeResult.workedSolution) {
          setRevealedSolution(authoritativeResult.workedSolution);
        }

        const isCorrectNow = authoritativeResult.verdict === 'correct';
        const mistakeSummary = authoritativeResult.steps
          .filter((s) => s.status === 'incorrect')
          .map((s) => `${s.stepName}: ${s.studentAction}`)
          .join('; ');

        upsertSessionRecord(currentQuestion, (existing) => {
          const isFirstComplete = (existing?.attemptsCount ?? 0) === 0;
          const hadHints = (existing?.usedHints ?? hintsUsed) > 0;
          const alreadyRevealed = existing?.revealedSolution ?? false;

          return {
            questionId: currentQuestion.id,
            question: currentQuestion,
            difficultyStep: existing?.difficultyStep ?? currentQuestion.difficultyStep,
            difficultyLabel: existing?.difficultyLabel ?? currentQuestion.difficultyLabel,
            firstAttemptCorrect: isFirstComplete
              ? isCorrectNow
              : existing?.firstAttemptCorrect ?? false,
            solvedIndependently:
              existing?.solvedIndependently ||
              (isFirstComplete && isCorrectNow && !hadHints && !alreadyRevealed),
            solvedEventually: existing?.solvedEventually || isCorrectNow,
            usedHints: existing?.usedHints ?? hintsUsed,
            revealedSolution:
              alreadyRevealed || (authoritativeResult.shouldRevealSolution && !isCorrectNow),
            attemptsCount: (existing?.attemptsCount ?? 0) + 1,
            lastDistinctMistakes: authoritativeResult.distinctMistakeCount,
            lastStudentMistakeSummary: isCorrectNow
              ? existing?.lastStudentMistakeSummary ?? ''
              : mistakeSummary || authoritativeResult.tutorFeedback,
            misconceptions: Array.from(
              new Set([
                ...(existing?.misconceptions ?? []),
                ...authoritativeResult.misconceptions,
              ])
            ),
            workedSolution: authoritativeResult.workedSolution ?? existing?.workedSolution,
          };
        });

        if (isCorrectNow) {
          const cleanFirstTry =
            nextAttempt === 1 && hintsUsed === 0 && revealedSolution === null;
          settleQuestionOutcome(cleanFirstTry ? 'solved_first_try' : 'solved_assisted');
        } else if (!authoritativeResult.retryAllowed) {
          settleQuestionOutcome('missed');
        }
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Curve Coach couldn't reach the AI. Please try again."
      );
    } finally {
      setBusyMessage(null);
      setIsLoadingGrade(false);
    }
  };

  const handleRevealAnswer = async () => {
    if (!currentQuestion || isLoadingGrade) return;
    setIsLoadingGrade(true);
    setBusyMessage(null);
    setErrorBanner(null);
    retryActionRef.current = handleRevealAnswer;

    try {
      const solution = await postJsonWithRetry<WorkedSolution>('/api/answer', {
        question: currentQuestion,
      });

      retryActionRef.current = null;
      setRevealedSolution(solution);
      setIsEditingRetry(false);

      upsertSessionRecord(currentQuestion, (existing) => ({
        questionId: currentQuestion.id,
        question: currentQuestion,
        difficultyStep: existing?.difficultyStep ?? currentQuestion.difficultyStep,
        difficultyLabel: existing?.difficultyLabel ?? currentQuestion.difficultyLabel,
        firstAttemptCorrect: existing?.firstAttemptCorrect ?? false,
        solvedIndependently: false,
        solvedEventually: existing?.solvedEventually ?? false,
        usedHints: existing?.usedHints ?? hintsUsed,
        revealedSolution: true,
        attemptsCount: existing?.attemptsCount ?? attemptNumber,
        lastDistinctMistakes: existing?.lastDistinctMistakes ?? previousDistinctMistakes,
        lastStudentMistakeSummary:
          existing?.lastStudentMistakeSummary || 'Viewed worked solution',
        misconceptions: existing?.misconceptions ?? [],
        workedSolution: solution,
      }));
      settleQuestionOutcome('missed');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Curve Coach couldn't reach the AI. Please try again."
      );
    } finally {
      setBusyMessage(null);
      setIsLoadingGrade(false);
    }
  };

  const handleRetry = () => {
    setIsEditingRetry(true);
    setErrorBanner(null);
  };

  const handleToggleLike = () => {
    if (!currentQuestion) return;
    setLikedItems((prev) => {
      const exists = prev.some((item) => item.question.id === currentQuestion.id);
      if (exists) {
        return prev.filter((item) => item.question.id !== currentQuestion.id);
      }
      return [
        {
          id: currentQuestion.id,
          savedAt: new Date().toISOString(),
          question: currentQuestion,
        },
        ...prev,
      ];
    });
  };

  const handleSaveWrongConceptFromPractice = () => {
    if (!currentQuestion || !revealedSolution) return;
    const record = sessionRecords.find((r) => r.questionId === currentQuestion.id);
    const mistake =
      record?.lastStudentMistakeSummary ||
      grade?.steps
        .filter((s) => s.status === 'incorrect')
        .map((s) => `${s.stepName}: ${s.studentAction}`)
        .join('; ') ||
      'Requested worked solution';

    setWrongItems((prev) => {
      if (prev.some((w) => w.question.id === currentQuestion.id)) return prev;
      return [
        {
          id: currentQuestion.id,
          savedAt: new Date().toISOString(),
          question: currentQuestion,
          studentMistake: mistake,
          correctSolution: revealedSolution,
          ruleReminder: revealedSolution.ruleToRemember,
        },
        ...prev,
      ];
    });
  };

  const handleSaveWrongConceptFromSummary = (item: SummaryStruggledItem) => {
    const rec = sessionRecords.find((r) => r.questionId === item.questionId);
    if (!rec) return;
    setWrongItems((prev) => {
      if (prev.some((w) => w.question.id === rec.question.id)) return prev;
      return [
        {
          id: rec.question.id,
          savedAt: new Date().toISOString(),
          question: rec.question,
          studentMistake: item.studentMistake,
          correctSolution: item.correctSolution,
          ruleReminder: item.ruleReminder,
        },
        ...prev,
      ];
    });
  };

  const handleFinishSession = async () => {
    setIsLoadingSummary(true);
    setBusyMessage(null);
    setErrorBanner(null);
    retryActionRef.current = handleFinishSession;

    try {
      const data = await postJsonWithRetry<SessionSummaryResponse>('/api/summary', {
        records: sessionRecords,
      });
      retryActionRef.current = null;
      setSummaryData(data);
      setScreen('summary');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Curve Coach couldn't reach the AI. Please try again."
      );
    } finally {
      setBusyMessage(null);
      setIsLoadingSummary(false);
    }
  };

  const handleReopenSavedQuestion = (q: QuestionData) => {
    resetQuestionInteractions();
    setCurrentQuestion(q);
    setQuestionNumber((prev) => (prev === 0 ? 1 : prev));
    setScreen('practice');
  };

  const handleStartSuggested = (sug: SuggestedPracticeItem) => {
    const sugStep = difficultyToStep(sug.difficulty);
    setMode(sug.mode);
    setDifficulty(sug.difficulty);
    setTopicArea(sug.topicArea);
    setAdaptiveStep(sugStep);
    setHighestStepReached((prev) => (sugStep > prev ? sugStep : prev));
    setConsecutiveSimilarMisses(0);
    setPendingSimilarTarget(null);
    setPendingAdaptiveNote(null);
    setPendingAdaptiveLog(null);
    fetchNewQuestion(sug.mode, sug.difficulty, sug.topicArea, {
      step: sugStep,
      similarTarget: null,
      adaptiveNote: null,
      adaptiveLog: `[adaptive] suggested practice -> step ${sugStep} (${getStepInfo(sugStep).label})`,
    });
  };

  const handleResetToNewSession = () => {
    const resetStep = difficultyToStep(difficulty);
    setUsedMarkets([]);
    setUsedConcreteEvents([]);
    setRecentQuestionTypes([]);
    setRecentCombos([]);
    setSessionRecords([]);
    setAdaptiveStep(resetStep);
    setHighestStepReached(resetStep);
    setConsecutiveSimilarMisses(0);
    setPendingSimilarTarget(null);
    setPendingAdaptiveNote(null);
    setPendingAdaptiveLog(null);
    setCurrentQuestion(null);
    setQuestionNumber(0);
    setSummaryData(null);
    resetQuestionInteractions();
    setScreen('start');
  };

  const isCurrentLiked =
    currentQuestion !== null &&
    likedItems.some((item) => item.question.id === currentQuestion.id);

  const isCurrentSavedWrong =
    currentQuestion !== null &&
    wrongItems.some((item) => item.question.id === currentQuestion.id);

  const currentRecord = currentQuestion
    ? sessionRecords.find((r) => r.questionId === currentQuestion.id)
    : undefined;
  const canSaveCurrentWrong =
    revealedSolution !== null &&
    !(currentRecord?.solvedIndependently ?? false);

  const totalSavedCount = likedItems.length + wrongItems.length;
  const displayQuestionNumber = Math.max(1, questionNumber);
  const completedQuestionsCount = sessionRecords.filter(
    (r) => r.attemptsCount > 0 || r.revealedSolution
  ).length;
  const progressPercent = Math.min(100, Math.round((completedQuestionsCount / 8) * 100));
  const highestSummaryStep = sessionRecords.reduce<DifficultyStep>((max, rec) => {
    const step = rec.difficultyStep ?? rec.question.difficultyStep ?? 1;
    return step > max ? step : max;
  }, highestStepReached);
  const highestSummaryInfo = getStepInfo(highestSummaryStep);

  return (
    <div className="min-h-screen bg-[#fafafc] text-slate-900">
      {/* Top Bar */}
      {screen === 'practice' ? (
        <header className="border-b-[0.5px] border-slate-300/80 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            {/* Left: 24px purple square (#534AB7) with white "C" + Curve Coach */}
            <button
              type="button"
              onClick={() => setScreen('start')}
              className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-[#534AB7] transition-colors"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#534AB7] text-xs font-bold text-white">
                C
              </span>
              <span>Curve Coach</span>
            </button>

            {/* Centre: Question N + 120px progress bar (#7F77DD) */}
            <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-2.5">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap tabular-nums">
                Question {displayQuestionNumber}
              </span>
              <div
                className="h-1.5 w-[120px] overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-valuenow={completedQuestionsCount}
                aria-valuemin={0}
                aria-valuemax={8}
                aria-label="Session progress"
              >
                <div
                  className="h-full rounded-full bg-[#7F77DD] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Right: My practice (count) */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setPreviousScreen('practice');
                  setScreen('my_practice');
                }}
                className="inline-flex items-center gap-1.5 rounded-[8px] border-[0.5px] border-slate-300/80 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>My practice</span>
                {totalSavedCount > 0 && (
                  <span className="font-mono tabular-nums opacity-80">
                    ({totalSavedCount})
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>
      ) : (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
            {/* Zone 1: Brand wordmark */}
            <button
              type="button"
              onClick={() => setScreen('start')}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-violet-700 transition-colors"
            >
              Curve Coach
            </button>

            {/* Zone 2: Clean single-line nav links */}
            <nav
              aria-label="Primary navigation"
              className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <button
                type="button"
                onClick={() => setScreen('start')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                  screen === 'start' ? 'text-violet-700 font-semibold' : ''
                }`}
              >
                Setup
              </button>
              {currentQuestion && (
                <button
                  type="button"
                  onClick={() => setScreen('practice')}
                  className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900"
                >
                  Practice
                </button>
              )}
              {sessionRecords.length > 0 && (
                <button
                  type="button"
                  onClick={handleFinishSession}
                  disabled={isLoadingSummary}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 ${
                    screen === 'summary' ? 'text-violet-700 font-semibold' : ''
                  }`}
                >
                  {isLoadingSummary ? 'Summarizing...' : 'Summary'}
                </button>
              )}
            </nav>

            {/* Zone 3: Primary header action — My practice */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (screen !== 'my_practice') {
                    setPreviousScreen(screen);
                    setScreen('my_practice');
                  } else {
                    setScreen(previousScreen);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  screen === 'my_practice'
                    ? 'border-violet-700 bg-violet-700 text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>My practice</span>
                {totalSavedCount > 0 && (
                  <span className="font-mono tabular-nums opacity-80">
                    ({totalSavedCount})
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Global busy / retryable error banner (shown on summary/my_practice; start and practice show it inline) */}
      {screen !== 'practice' && screen !== 'start' && (
        <ApiStatusBanner
          busyMessage={busyMessage}
          errorMessage={errorBanner}
          onTryAgain={retryActionRef.current}
        />
      )}

      {/* Screen router */}
      {screen === 'start' && (
        <StartScreen
          mode={mode}
          difficulty={difficulty}
          topicArea={topicArea}
          onSelectMode={(m) => {
            setMode(m);
            if (m === 'movement') setTopicArea('any');
            if (m !== mode) {
              setPendingSimilarTarget(null);
              setPendingAdaptiveNote(null);
              setPendingAdaptiveLog(null);
            }
          }}
          onSelectDifficulty={(d) => {
            const nextStep = difficultyToStep(d);
            setDifficulty(d);
            setAdaptiveStep(nextStep);
            setHighestStepReached((prev) =>
              currentQuestion ? (nextStep > prev ? nextStep : prev) : nextStep
            );
            setConsecutiveSimilarMisses(0);
            setPendingSimilarTarget(null);
            setPendingAdaptiveNote(null);
            setPendingAdaptiveLog(null);
          }}
          onSelectTopic={(t) => {
            setTopicArea(t);
            if (t !== topicArea) {
              setPendingSimilarTarget(null);
              setPendingAdaptiveNote(null);
              setPendingAdaptiveLog(null);
            }
          }}
          onStart={() => fetchNewQuestion(mode, difficulty, topicArea)}
          isLoading={isLoadingQuestion}
          hasActiveSession={currentQuestion !== null}
          onResumeSession={() => setScreen('practice')}
          busyMessage={busyMessage}
          errorMessage={errorBanner}
          onTryAgain={retryActionRef.current}
        />
      )}

      {screen === 'practice' && currentQuestion && (
        <PracticeScreen
          question={currentQuestion}
          graphState={graphState}
          onGraphChange={(next) => {
            setGraphState(next);
            if (grade?.verdict === 'incomplete') setGrade(null);
          }}
          onResetGraph={() => setGraphState(INITIAL_GRAPH_STATE)}
          partBChoice={partBChoice}
          onSelectPartB={(optId) => {
            setPartBChoice(optId);
            if (grade?.verdict === 'incomplete') setGrade(null);
          }}
          hints={hints}
          hintsUsed={hintsUsed}
          hintLimitNotice={hintLimitNotice}
          onRequestHint={handleRequestHint}
          onSubmit={handleSubmit}
          onRevealAnswer={handleRevealAnswer}
          isLiked={isCurrentLiked}
          onToggleLike={handleToggleLike}
          grade={grade}
          revealedSolution={revealedSolution}
          isEditingRetry={isEditingRetry}
          onRetry={handleRetry}
          onNewQuestion={() => fetchNewQuestion(mode, difficulty, topicArea)}
          onChangeMode={() => setScreen('start')}
          onFinishSession={handleFinishSession}
          onSaveWrongConcept={handleSaveWrongConceptFromPractice}
          isSavedWrongConcept={isCurrentSavedWrong}
          canSaveWrongConcept={canSaveCurrentWrong}
          isLoadingHint={isLoadingHint}
          isLoadingGrade={isLoadingGrade || isLoadingSummary}
          isLoadingQuestion={isLoadingQuestion}
          busyMessage={busyMessage}
          errorBanner={errorBanner}
          onTryAgain={retryActionRef.current}
        />
      )}

      {screen === 'summary' && summaryData && (
        <SummaryScreen
          summary={summaryData}
          highestStep={highestSummaryInfo.step}
          highestStepLabel={highestSummaryInfo.label}
          onSaveStruggledItem={handleSaveWrongConceptFromSummary}
          savedWrongIds={new Set(wrongItems.map((w) => w.question.id))}
          onStartSuggested={handleStartSuggested}
          onBackToStart={handleResetToNewSession}
          onContinuePractice={() => {
            if (currentQuestion) {
              setScreen('practice');
            } else {
              fetchNewQuestion(mode, difficulty, topicArea);
            }
          }}
          isLoading={isLoadingQuestion}
        />
      )}

      {screen === 'my_practice' && (
        <MyPracticeView
          likedItems={likedItems}
          wrongItems={wrongItems}
          onReopenQuestion={handleReopenSavedQuestion}
          onRemoveLiked={(id) =>
            setLikedItems((prev) => prev.filter((item) => item.id !== id))
          }
          onRemoveWrong={(id) =>
            setWrongItems((prev) => prev.filter((item) => item.id !== id))
          }
          onBack={() => setScreen(previousScreen === 'my_practice' ? 'start' : previousScreen)}
        />
      )}
    </div>
  );
}
