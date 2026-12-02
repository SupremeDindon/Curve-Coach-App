import React from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Compass,
  RotateCcw,
} from 'lucide-react';
import type {
  DifficultyStep,
  SessionSummaryResponse,
  SuggestedPracticeItem,
  SummaryStruggledItem,
} from '../types.ts';
import { getStepInfo } from '../lib/constants.ts';

interface SummaryScreenProps {
  summary: SessionSummaryResponse;
  highestStep?: DifficultyStep;
  highestStepLabel?: string;
  onSaveStruggledItem: (item: SummaryStruggledItem) => void;
  savedWrongIds: Set<string>;
  onStartSuggested: (suggestion: SuggestedPracticeItem) => void;
  onBackToStart: () => void;
  onContinuePractice: () => void;
  isLoading: boolean;
}

export function SummaryScreen({
  summary,
  highestStep,
  highestStepLabel,
  onSaveStruggledItem,
  savedWrongIds,
  onStartSuggested,
  onBackToStart,
  onContinuePractice,
  isLoading,
}: SummaryScreenProps) {
  const resolvedStepInfo = getStepInfo(highestStep);
  const levelLabel = highestStepLabel || resolvedStepInfo.label;
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Session Summary
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 max-w-2xl">
            {summary.encouragementNote ||
              'Here is how your independent solves, hints, and curve reasoning looked in this session.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onContinuePractice}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
          >
            Continue practicing
          </button>
          <button
            type="button"
            onClick={onBackToStart}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-800 whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            New session
          </button>
        </div>
      </div>

      {/* Score by question type */}
      <section aria-labelledby="scores-heading">
        <h2 id="scores-heading" className="text-sm font-semibold text-slate-900">
          Score by question type (solved independently)
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {summary.scoresByType.map((item) => (
            <div
              key={item.questionType}
              className="rounded-xl border border-slate-200 bg-white p-5"
            >
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {item.solvedIndependently}{' '}
                <span className="text-base font-normal text-slate-400">
                  / {item.attempted}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {item.attempted === 0
                  ? 'Not attempted yet'
                  : item.solvedIndependently === item.attempted
                    ? 'All solved without hints'
                    : 'Includes retries or hints'}
              </p>
            </div>
          ))}

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">Level reached</p>
            <p className="mt-2 text-2xl font-bold text-[#534AB7]">
              {levelLabel}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Step {resolvedStepInfo.step} of 5
            </p>
          </div>
        </div>
      </section>

      {/* What went well & What to review */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            What went well
          </h2>
          {summary.whatWentWell.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700 list-disc pl-5">
              {summary.whatWentWell.map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              Complete a few scenarios to highlight concepts you handle smoothly.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Compass className="h-4 w-4 text-violet-700" />
            What to review
          </h2>
          {summary.mostFrequentMisconception && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-sm text-red-950">
              <span className="font-semibold">Most frequent pattern: </span>
              {summary.mostFrequentMisconception}
            </div>
          )}
          {summary.reviewPriorities.length > 0 ? (
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700 list-disc pl-5">
              {summary.reviewPriorities.map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              No recurring issues observed in this session.
            </p>
          )}
        </div>
      </section>

      {/* Solutions to questions struggled with */}
      {summary.struggledSolutions.length > 0 && (
        <section aria-labelledby="struggled-heading" className="space-y-4">
          <h2 id="struggled-heading" className="text-base font-semibold text-slate-900">
            Solutions to review
          </h2>

          <div className="space-y-4">
            {summary.struggledSolutions.map((item) => {
              const isSaved = savedWrongIds.has(item.questionId);
              return (
                <div
                  key={item.questionId}
                  className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        <span className="font-semibold text-violet-700">
                          {item.questionTypeLabel}
                        </span>{' '}
                        <span aria-hidden="true">·</span> {item.market}
                      </p>
                      <p className="mt-1.5 text-sm font-medium text-slate-900 leading-relaxed">
                        {item.scenarioText}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSaveStruggledItem(item)}
                      disabled={isSaved}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        isSaved
                          ? 'border-violet-200 bg-violet-50 text-violet-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5" />
                          Saved to Wrong answers
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5" />
                          Save to Wrong answers
                        </>
                      )}
                    </button>
                  </div>

                  {item.studentMistake && (
                    <p className="mt-3 rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs text-red-900">
                      <span className="font-semibold">What slipped: </span>
                      {item.studentMistake}
                    </p>
                  )}

                  <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
                    <p className="font-medium text-slate-900">{item.correctSolution.summary}</p>
                    <ol className="list-decimal space-y-1 pl-5">
                      {item.correctSolution.steps.map((step, sIdx) => (
                        <li key={sIdx} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                    <p className="text-xs text-slate-700 pt-1">
                      <span className="font-semibold text-slate-900">Part B: </span>
                      {item.correctSolution.partBAnswer}
                    </p>
                    <p className="rounded-lg border border-violet-200/80 bg-violet-50/40 px-3 py-2 text-xs text-slate-800">
                      <span className="font-semibold text-violet-950">Rule to remember: </span>
                      {item.ruleReminder}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Practiced scenarios & Suggested practice */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {summary.practicedScenarios.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Scenarios practiced</h2>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {summary.practicedScenarios.map((sc, idx) => (
                <li key={idx} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{sc.market}</p>
                    <p className="text-xs text-slate-500">{sc.questionTypeLabel}</p>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-slate-600">
                    {sc.outcome}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {summary.suggestedPractice.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">Suggested next practice</h2>
            <div className="mt-3 space-y-3">
              {summary.suggestedPractice.map((sug, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{sug.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      {sug.reason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartSuggested(sug)}
                    disabled={isLoading}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-800 disabled:opacity-50 whitespace-nowrap"
                  >
                    Try
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
