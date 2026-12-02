import React from 'react';
import { AlertCircle, ArrowRight, Check, Loader2, RotateCcw } from 'lucide-react';
import type { Difficulty, PracticeMode, TopicArea } from '../types.ts';
import { DIFFICULTY_OPTIONS, MODE_OPTIONS, TOPIC_OPTIONS } from '../lib/constants.ts';

interface StartScreenProps {
  mode: PracticeMode;
  difficulty: Difficulty;
  topicArea: TopicArea;
  onSelectMode: (mode: PracticeMode) => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
  onSelectTopic: (topic: TopicArea) => void;
  onStart: () => void;
  isLoading: boolean;
  hasActiveSession: boolean;
  onResumeSession: () => void;
  busyMessage?: string | null;
  errorMessage?: string | null;
  onTryAgain?: (() => void) | null;
}

export function StartScreen({
  mode,
  difficulty,
  topicArea,
  onSelectMode,
  onSelectDifficulty,
  onSelectTopic,
  onStart,
  isLoading,
  hasActiveSession,
  onResumeSession,
  busyMessage = null,
  errorMessage = null,
  onTryAgain = null,
}: StartScreenProps) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
          Practice supply and demand by shifting curves and reading equilibrium.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Choose a practice mode below. Curve Coach is extra practice alongside your lectures and
          textbook—each scenario asks you to manipulate the graph and explain the market outcome.
        </p>
      </div>

      <section aria-labelledby="mode-heading" className="mt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="mode-heading" className="text-sm font-semibold text-slate-900">
            1. Choose a practice mode
          </h2>
          {hasActiveSession && (
            <button
              type="button"
              onClick={onResumeSession}
              className="text-xs font-medium text-violet-700 hover:text-violet-900 hover:underline whitespace-nowrap"
            >
              Return to current question
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {MODE_OPTIONS.map((option) => {
            const selected = mode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectMode(option.id)}
                className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 ${
                  selected
                    ? 'border-violet-600 bg-violet-50/50 ring-1 ring-violet-600'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-base font-semibold text-slate-900">
                      {option.title}
                    </span>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        selected
                          ? 'border-violet-600 bg-violet-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {option.description}
                  </p>
                </div>
                <p className="mt-4 text-xs font-medium text-slate-500">
                  Part B · {option.partBHint}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section
        aria-label="Optional practice settings"
        className="mt-8 rounded-xl border border-slate-200 bg-white p-5"
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="difficulty-select"
              className="block text-sm font-medium text-slate-800"
            >
              Difficulty <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <select
              id="difficulty-select"
              value={difficulty}
              onChange={(e) => onSelectDifficulty(e.target.value as Difficulty)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
            >
              {DIFFICULTY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="topic-select"
              className="block text-sm font-medium text-slate-800"
            >
              Topic area <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <select
              id="topic-select"
              value={topicArea}
              disabled={mode === 'movement'}
              onChange={(e) => onSelectTopic(e.target.value as TopicArea)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
            >
              {TOPIC_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {mode === 'movement' && (
              <p className="mt-1 text-xs text-slate-500">
                Movement questions always test a change in the good&apos;s own price.
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-500">
            Scenarios vary markets and events automatically so no question feels repetitive.
          </p>
          <button
            type="button"
            onClick={onStart}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isLoading ? 'Preparing scenario...' : 'Start'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {busyMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mt-4 flex items-center gap-2.5 rounded-[12px] border-[0.5px] border-[#CECBF6] bg-[#EEEDFE]/65 px-4 py-3 text-sm font-medium text-[#3C3489]"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#534AB7]" />
            <span>{busyMessage}</span>
          </div>
        )}

        {!busyMessage && errorMessage && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border-[0.5px] border-red-300/80 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
              <span>{errorMessage}</span>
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
      </section>
    </main>
  );
}
