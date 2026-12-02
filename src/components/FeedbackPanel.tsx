import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CornerDownRight,
  Eye,
  Flag,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { GradeResponse, WorkedSolution } from '../types.ts';

interface FeedbackPanelProps {
  grade: GradeResponse | null;
  revealedSolution: WorkedSolution | null;
  onRetry: () => void;
  onRevealAnswer: () => void;
  onNewQuestion: () => void;
  onChangeMode: () => void;
  onFinishSession: () => void;
  onSaveWrongConcept?: () => void;
  isSavedWrongConcept?: boolean;
  isLoadingAction: boolean;
  canSaveWrongConcept: boolean;
}

export function FeedbackPanel({
  grade,
  revealedSolution,
  onRetry,
  onRevealAnswer,
  onNewQuestion,
  onChangeMode,
  onFinishSession,
  onSaveWrongConcept,
  isSavedWrongConcept = false,
  isLoadingAction,
  canSaveWrongConcept,
}: FeedbackPanelProps) {
  if (!grade && !revealedSolution) return null;

  const isCorrect = grade?.verdict === 'correct';
  const isIncomplete = grade?.verdict === 'incomplete';

  return (
    <div className="space-y-4">
      {/* Incomplete answer prompt */}
      {grade && isIncomplete && (
        <div className="rounded-[12px] border-[0.5px] border-amber-300/80 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Finish both parts before grading</p>
              <p className="mt-1 text-amber-900">{grade.tutorFeedback}</p>
              {grade.missingParts && grade.missingParts.length > 0 && (
                <ul className="mt-2 list-disc pl-5 text-xs text-amber-900">
                  {grade.missingParts.map((part, i) => (
                    <li key={i}>{part}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Graded step-by-step feedback */}
      {grade && !isIncomplete && (
        <div className="overflow-hidden rounded-[12px] border-[0.5px] border-slate-300/80 bg-white">
          <div
            className={`flex items-center justify-between gap-3 border-b-[0.5px] px-4 py-3 ${
              isCorrect
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-red-200 bg-red-50 text-red-950'
            }`}
          >
            <div className="flex items-center gap-2">
              {isCorrect ? (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white">
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                </span>
              )}
              <span className="text-sm font-semibold">
                {grade.verdict === 'correct'
                  ? 'Correct'
                  : grade.verdict === 'partly_correct'
                    ? 'Partly correct'
                    : 'Needs another look'}
              </span>
            </div>
            <span className="font-mono text-xs font-medium tabular-nums">
              {grade.distinctMistakeCount === 0
                ? '0 mistakes'
                : grade.distinctMistakeCount === 1
                  ? '1 mistake to fix'
                  : `${grade.distinctMistakeCount} mistakes to fix`}
            </span>
          </div>

          {/* One row per step */}
          <div className="divide-y divide-slate-100">
            {grade.steps.map((step, index) => {
              const isStepCorrect = step.status === 'correct';
              const isFollows = step.status === 'follows_from_same_mistake';

              const rowStyle = isStepCorrect
                ? 'bg-white text-slate-900'
                : isFollows
                  ? 'bg-slate-100/80 text-slate-600'
                  : 'bg-red-50/80 text-red-950';

              return (
                <div key={index} className={`px-4 py-3 text-sm ${rowStyle}`}>
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isStepCorrect
                          ? 'bg-emerald-100 text-emerald-700'
                          : isFollows
                            ? 'bg-slate-200 text-slate-600'
                            : 'bg-red-100 text-red-700'
                      }`}
                      aria-label={
                        isStepCorrect
                          ? 'Correct'
                          : isFollows
                            ? 'Follows from the same mistake'
                            : 'Incorrect'
                      }
                    >
                      {isStepCorrect ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      ) : isFollows ? (
                        <CornerDownRight className="h-3 w-3" strokeWidth={2.5} />
                      ) : (
                        <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-semibold">{step.stepName}</span>
                        <span className="text-xs font-medium opacity-80">
                          {isStepCorrect
                            ? 'Correct'
                            : isFollows
                              ? 'Follows from the same mistake'
                              : 'Incorrect'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs opacity-80">
                        Your answer: {step.studentAction}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed">{step.feedback}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tutor note, misconception(s), and mistake count at the bottom */}
          <div className="border-t-[0.5px] border-slate-200 bg-slate-50 px-4 py-3.5 text-sm">
            <p className="leading-relaxed text-slate-800">{grade.tutorFeedback}</p>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t-[0.5px] border-slate-200/80 pt-3 text-xs">
              <div className="text-slate-700">
                <span className="font-semibold text-slate-900">Misconception: </span>
                {grade.misconceptions.length > 0
                  ? grade.misconceptions.join(' · ')
                  : 'None flagged'}
              </div>
              <div className="font-mono font-semibold text-slate-800 tabular-nums">
                Distinct mistakes: {grade.distinctMistakeCount}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Worked Solution (only when earned or requested) */}
      {revealedSolution && (
        <div className="rounded-[12px] border-[0.5px] border-[#CECBF6] bg-[#EEEDFE]/45 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#3C3489]">Worked solution</h4>
            {canSaveWrongConcept && onSaveWrongConcept && (
              <button
                type="button"
                onClick={onSaveWrongConcept}
                disabled={isSavedWrongConcept}
                className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  isSavedWrongConcept
                    ? 'border-[#CECBF6] bg-[#EEEDFE] text-[#3C3489]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {isSavedWrongConcept ? (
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
            )}
          </div>

          <p className="mt-2 text-sm leading-relaxed text-slate-800">
            {revealedSolution.summary}
          </p>

          <ol className="mt-3 space-y-1.5 text-sm text-slate-700 list-decimal pl-5">
            {revealedSolution.steps.map((s, idx) => (
              <li key={idx} className="leading-relaxed">
                {s}
              </li>
            ))}
          </ol>

          <div className="mt-3 rounded-[8px] border-[0.5px] border-[#CECBF6] bg-white px-3.5 py-2.5 text-xs text-slate-700 space-y-1">
            <p>
              <span className="font-semibold text-slate-900">Part B: </span>
              {revealedSolution.partBAnswer}
            </p>
            <p>
              <span className="font-semibold text-slate-900">Rule to remember: </span>
              {revealedSolution.ruleToRemember}
            </p>
          </div>
        </div>
      )}

      {/* Action buttons after feedback */}
      {(!isIncomplete || revealedSolution) && (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {grade?.retryAllowed && !revealedSolution && (
            <>
              <button
                type="button"
                onClick={onRetry}
                disabled={isLoadingAction}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#534AB7] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#433a9e] disabled:opacity-50 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Retry
              </button>
              <button
                type="button"
                onClick={onRevealAnswer}
                disabled={isLoadingAction}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
              >
                <Eye className="h-4 w-4" />
                Answer
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onNewQuestion}
            disabled={isLoadingAction}
            className={`inline-flex items-center gap-1.5 rounded-[8px] px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
              isCorrect || revealedSolution
                ? 'bg-[#534AB7] text-white hover:bg-[#433a9e]'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            New question
            <ArrowRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onChangeMode}
            disabled={isLoadingAction}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Change mode
          </button>

          <button
            type="button"
            onClick={onFinishSession}
            disabled={isLoadingAction}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
          >
            <Flag className="h-4 w-4" />
            Finish session
          </button>
        </div>
      )}
    </div>
  );
}
