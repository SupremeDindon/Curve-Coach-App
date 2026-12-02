import React from 'react';
import {
  AlertCircle,
  Check,
  Heart,
  Lightbulb,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import type {
  GradeResponse,
  GraphState,
  QuestionData,
  WorkedSolution,
} from '../types.ts';
import { describeGraph } from '../lib/graphUtils.ts';
import { computeAnswerKey } from '../lib/answerKey.ts';
import { SupplyDemandGraph } from './SupplyDemandGraph.tsx';
import { FeedbackPanel } from './FeedbackPanel.tsx';

interface PracticeScreenProps {
  question: QuestionData;
  graphState: GraphState;
  onGraphChange: (next: GraphState) => void;
  onResetGraph: () => void;
  partBChoice: string | null;
  onSelectPartB: (optionId: string) => void;
  hints: string[];
  hintsUsed: number;
  hintLimitNotice: boolean;
  onRequestHint: () => void;
  onSubmit: () => void;
  onRevealAnswer: () => void;
  isLiked: boolean;
  onToggleLike: () => void;
  grade: GradeResponse | null;
  revealedSolution: WorkedSolution | null;
  isEditingRetry: boolean;
  onRetry: () => void;
  onNewQuestion: () => void;
  onChangeMode: () => void;
  onFinishSession: () => void;
  onSaveWrongConcept: () => void;
  isSavedWrongConcept: boolean;
  canSaveWrongConcept: boolean;
  isLoadingHint: boolean;
  isLoadingGrade: boolean;
  isLoadingQuestion: boolean;
  busyMessage: string | null;
  errorBanner: string | null;
  onTryAgain: (() => void) | null;
}

export function PracticeScreen({
  question,
  graphState,
  onGraphChange,
  onResetGraph,
  partBChoice,
  onSelectPartB,
  hints,
  hintsUsed,
  hintLimitNotice,
  onRequestHint,
  onSubmit,
  onRevealAnswer,
  isLiked,
  onToggleLike,
  grade,
  revealedSolution,
  isEditingRetry,
  onRetry,
  onNewQuestion,
  onChangeMode,
  onFinishSession,
  onSaveWrongConcept,
  isSavedWrongConcept,
  canSaveWrongConcept,
  isLoadingHint,
  isLoadingGrade,
  isLoadingQuestion,
  busyMessage,
  errorBanner,
  onTryAgain,
}: PracticeScreenProps) {
  const isSubmittedLocked =
    !isEditingRetry &&
    ((grade !== null && grade.verdict !== 'incomplete') || revealedSolution !== null);

  const showSolutionOnGraph =
    !isEditingRetry && revealedSolution !== null && grade?.verdict !== 'correct';
  const solutionAnswerKey = showSolutionOnGraph
    ? question.answerKey ?? computeAnswerKey(question.plannerSpec)
    : null;

  const isBusy = isLoadingHint || isLoadingGrade || isLoadingQuestion;

  const difficultyLabel =
    question.difficultyLabel ||
    question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1);

  const graphDesc = describeGraph(graphState);
  const partAAnswered = graphDesc.hasGraphAction;

  // Step correctness badges when graded (and not currently editing a retry)
  const hasCompleteGrade = !isEditingRetry && grade !== null && grade.verdict !== 'incomplete';
  const partBStep = hasCompleteGrade
    ? grade.steps.find((s) => /part\s*b/i.test(s.stepName)) ??
      grade.steps[grade.steps.length - 1]
    : undefined;
  const partASteps = hasCompleteGrade
    ? grade.steps.filter((s) => s !== partBStep)
    : [];
  const isPartACorrect =
    hasCompleteGrade &&
    partASteps.length > 0 &&
    partASteps.every((s) => s.status === 'correct');
  const isPartBCorrect =
    hasCompleteGrade && partBStep !== undefined && partBStep.status === 'correct';

  const hintsRemaining = Math.max(0, 2 - hintsUsed);
  const hintButtonLabel = isLoadingHint
    ? 'Thinking…'
    : hintsUsed >= 2
      ? 'No hints left'
      : `Hint (${hintsRemaining} left)`;

  return (
    <div className="flex min-h-[calc(100vh-57px)] flex-col justify-between">
      <main className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
        {/* Two-column layout on desktop (16px gaps); stacked scenario-first then graph on mobile */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          {/* Left column: Scenario card, status/errors, hints, feedback */}
          <section className="order-1 lg:col-span-6 space-y-4">
            <div className="rounded-[12px] border-[0.5px] border-slate-300/80 bg-white p-5 sm:p-6">
              {/* Top row: Rounded pills + Heart */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-[#EEEDFE] px-3 py-1 text-[13px] font-medium text-[#3C3489]">
                    {question.questionTypeLabel}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[13px] font-medium text-slate-600">
                    {difficultyLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onToggleLike}
                  aria-label={isLiked ? 'Remove from Liked practice' : 'Save to Liked practice'}
                  aria-pressed={isLiked}
                  title={isLiked ? 'Saved in Liked practice' : 'Save to Liked practice'}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border-[0.5px] transition-colors ${
                    isLiked
                      ? 'border-[#CECBF6] bg-[#EEEDFE] text-[#534AB7]'
                      : 'border-slate-300/80 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                >
                  <Heart
                    className="h-4 w-4"
                    fill={isLiked ? 'currentColor' : 'none'}
                  />
                </button>
              </div>

              {/* Optional one-line adaptive difficulty note for this question only */}
              {question.adaptiveNote === 'level_up' && (
                <p className="mt-3 truncate text-[13px] font-medium text-emerald-700">
                  Level up: a bit harder
                </p>
              )}
              {question.adaptiveNote === 'similar' && (
                <p className="mt-3 truncate text-[13px] font-medium text-[#534AB7]">
                  Similar question to practise the same idea
                </p>
              )}

              {/* Scenario title: 28px medium weight */}
              <h1
                className={`${
                  question.adaptiveNote ? 'mt-1.5' : 'mt-3.5'
                } text-[28px] font-medium leading-[1.2] tracking-tight text-slate-900`}
              >
                {question.scenarioTitle}
              </h1>

              {/* Scenario body: 16px normal weight, line-height 1.6 */}
              <p className="mt-3.5 text-[16px] font-normal leading-[1.6] text-slate-800">
                {question.scenarioText}
              </p>

              {/* Assumptions line: 13px small grey */}
              <p className="mt-2.5 text-[13px] leading-relaxed text-slate-500">
                {question.assumptions}
              </p>

              {/* Step A */}
              <div className="mt-5 border-t-[0.5px] border-slate-200 pt-4">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-colors ${
                      isPartACorrect
                        ? 'bg-emerald-600 text-white'
                        : !partAAnswered
                          ? 'bg-[#534AB7] text-white'
                          : 'bg-[#EEEDFE] text-[#3C3489]'
                    }`}
                    aria-hidden="true"
                  >
                    {isPartACorrect ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    ) : (
                      'A'
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-slate-500">
                      Part A · Graph
                    </p>
                    <p className="mt-1 text-[16px] font-normal leading-[1.6] text-slate-800">
                      {question.partAPrompt}
                    </p>
                  </div>
                </div>
              </div>

              {/* Step B */}
              <div className="mt-4 border-t-[0.5px] border-slate-200 pt-4">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold transition-colors ${
                      isPartBCorrect
                        ? 'bg-emerald-600 text-white'
                        : partAAnswered
                          ? 'bg-[#534AB7] text-white'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                    aria-hidden="true"
                  >
                    {isPartBCorrect ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    ) : (
                      'B'
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-slate-500">
                      Part B · Multiple choice
                    </p>
                    <p className="mt-1 text-[16px] font-normal leading-[1.6] text-slate-800">
                      {question.partBQuestion}
                    </p>
                  </div>
                </div>

                {/* 2-column grid of rounded cards (8px radius) */}
                <div
                  className="mt-3.5 grid grid-cols-2 gap-2.5"
                  role="radiogroup"
                  aria-label={question.partBQuestion}
                >
                  {question.partBOptions.map((opt) => {
                    const selected = partBChoice === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={isSubmittedLocked || isBusy}
                        onClick={() => onSelectPartB(opt.id)}
                        className={`flex w-full items-start gap-2.5 rounded-[8px] px-3 py-2.5 text-left text-[16px] font-normal transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#534AB7] disabled:cursor-not-allowed ${
                          selected
                            ? 'border-[1.5px] border-[#534AB7] bg-[#EEEDFE]/70 text-[#3C3489]'
                            : 'border-[0.5px] border-slate-300/80 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] text-[13px] font-semibold ${
                            selected
                              ? 'bg-[#534AB7] text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {opt.id}
                        </span>
                        <span className="leading-[1.4]">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Friendly busy / retry error banner (12px radius) */}
            {busyMessage && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2.5 rounded-[12px] border-[0.5px] border-[#CECBF6] bg-[#EEEDFE]/65 px-4 py-3 text-sm font-medium text-[#3C3489]"
              >
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#534AB7]" />
                <span>{busyMessage}</span>
              </div>
            )}

            {!busyMessage && errorBanner && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border-[0.5px] border-red-300/80 bg-red-50 px-4 py-3 text-sm text-red-900"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
                  <span>{errorBanner}</span>
                </div>
                {onTryAgain && (
                  <button
                    type="button"
                    onClick={onTryAgain}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100/60 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Try again
                  </button>
                )}
              </div>
            )}

            {/* Hints displayed as light purple cards (12px radius) with 3px purple left border */}
            {(hints.length > 0 || hintLimitNotice) && (
              <div className="space-y-3">
                {hints.map((h, i) => (
                  <div
                    key={i}
                    className="rounded-[12px] border-[0.5px] border-[#CECBF6] border-l-[3px] border-l-[#534AB7] bg-[#EEEDFE]/65 px-4 py-3 text-sm leading-relaxed text-slate-800"
                  >
                    <span className="font-semibold text-[#3C3489]">
                      Hint {Math.min(i + 1, 2)}:{' '}
                    </span>
                    {h}
                  </div>
                ))}
                {hintLimitNotice && (
                  <div className="rounded-[12px] border-[0.5px] border-[#CECBF6] border-l-[3px] border-l-[#534AB7] bg-[#EEEDFE]/65 px-4 py-3 text-sm text-[#3C3489]">
                    You&apos;ve used both hints for this question. Submit your answer or press Answer.
                  </div>
                )}
              </div>
            )}

            {/* Step-by-step Feedback & Post-Submit Actions */}
            <FeedbackPanel
              grade={isEditingRetry ? null : grade}
              revealedSolution={revealedSolution}
              onRetry={onRetry}
              onRevealAnswer={onRevealAnswer}
              onNewQuestion={onNewQuestion}
              onChangeMode={onChangeMode}
              onFinishSession={onFinishSession}
              onSaveWrongConcept={onSaveWrongConcept}
              isSavedWrongConcept={isSavedWrongConcept}
              canSaveWrongConcept={canSaveWrongConcept}
              isLoadingAction={isBusy}
            />
          </section>

          {/* Right column: Part A Graph (sticky top: 16px on desktop, normal flow on mobile) */}
          <section className="order-2 lg:col-span-6 lg:sticky lg:top-4">
            <SupplyDemandGraph
              value={graphState}
              onChange={onGraphChange}
              onReset={onResetGraph}
              disabled={isSubmittedLocked || isBusy}
              solutionKey={solutionAnswerKey}
            />
          </section>
        </div>
      </main>

      {/* Single bottom action bar: full width under both columns, sticky on mobile (<768px) */}
      <div className="sticky bottom-0 z-20 border-t-[0.5px] border-slate-300/80 bg-slate-100/95 backdrop-blur-sm md:static">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Far left: Hint + Finish session */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {!isSubmittedLocked && (
              <button
                type="button"
                onClick={onRequestHint}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
              >
                <Lightbulb className="h-4 w-4 text-[#534AB7]" />
                <span>{hintButtonLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onFinishSession}
              disabled={isBusy}
              className="inline-flex items-center rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              Finish session
            </button>
          </div>

          {/* Right: Show answer + Submit */}
          {!isSubmittedLocked && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onRevealAnswer}
                disabled={isBusy}
                className="inline-flex items-center rounded-[8px] border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
              >
                Show answer
              </button>

              <button
                type="button"
                onClick={onSubmit}
                disabled={isBusy}
                className="inline-flex items-center rounded-[8px] bg-[#534AB7] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#433a9e] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
              >
                {isLoadingGrade ? 'Checking…' : 'Submit'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
