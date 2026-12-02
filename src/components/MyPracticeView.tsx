import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Bookmark, Heart, Trash2 } from 'lucide-react';
import type {
  QuestionData,
  SavedLikedItem,
  SavedWrongConceptItem,
} from '../types.ts';

interface MyPracticeViewProps {
  likedItems: SavedLikedItem[];
  wrongItems: SavedWrongConceptItem[];
  onReopenQuestion: (question: QuestionData) => void;
  onRemoveLiked: (id: string) => void;
  onRemoveWrong: (id: string) => void;
  onBack: () => void;
}

export function MyPracticeView({
  likedItems,
  wrongItems,
  onReopenQuestion,
  onRemoveLiked,
  onRemoveWrong,
  onBack,
}: MyPracticeViewProps) {
  const [activeTab, setActiveTab] = useState<'liked' | 'wrong'>('liked');

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My practice
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Reopen any saved question to practice it again with the answer hidden.
          </p>
        </div>

        {/* Segmented filter tabs */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('liked')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'liked'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Heart className="h-3.5 w-3.5 text-violet-700" />
            Liked practice
            <span className="font-mono text-slate-500 tabular-nums">
              ({likedItems.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wrong')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'wrong'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5 text-violet-700" />
            Wrong answers of important concepts
            <span className="font-mono text-slate-500 tabular-nums">
              ({wrongItems.length})
            </span>
          </button>
        </div>
      </div>

      {/* Liked practice list */}
      {activeTab === 'liked' && (
        <section className="mt-6 space-y-3" aria-label="Liked practice list">
          {likedItems.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-900">No liked questions yet</p>
              <p className="mt-1 text-sm text-slate-500">
                Tap the heart icon on any practice question to save it here for later review.
              </p>
            </div>
          ) : (
            likedItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-violet-700">
                      {item.question.questionTypeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{item.question.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.question.market}</span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">
                    {item.question.scenarioTitle}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                    {item.question.scenarioText}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRemoveLiked(item.id)}
                    aria-label="Remove from Liked practice"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-red-50 hover:border-red-200 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReopenQuestion(item.question)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-800 whitespace-nowrap"
                  >
                    Practice again
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Wrong answers of important concepts list */}
      {activeTab === 'wrong' && (
        <section
          className="mt-6 space-y-3"
          aria-label="Wrong answers of important concepts list"
        >
          {wrongItems.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-900">
                No saved review concepts yet
              </p>
              <p className="mt-1 text-sm text-slate-500">
                When you finish a session or view a worked solution for a tricky question, save
                it here to practice again with the answer hidden.
              </p>
            </div>
          ) : (
            wrongItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-violet-700">
                      {item.question.questionTypeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.question.market}</span>
                    <span aria-hidden="true">·</span>
                    <span>Answer hidden until attempted</span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">
                    {item.question.scenarioTitle}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                    {item.question.scenarioText}
                  </p>
                  {item.studentMistake && (
                    <p className="mt-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">Previous slip: </span>
                      {item.studentMistake}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRemoveWrong(item.id)}
                    aria-label="Remove from Wrong answers of important concepts"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-red-50 hover:border-red-200 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReopenQuestion(item.question)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-800 whitespace-nowrap"
                  >
                    Retry with answer hidden
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}
    </main>
  );
}
