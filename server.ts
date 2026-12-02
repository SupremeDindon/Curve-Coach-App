import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { planNextScenario } from './server/scenarioPlanner.ts';
import {
  generateHint,
  generateQuestion,
  generateSessionSummary,
  getWorkedSolution,
  gradeAnswer,
  isBusyError,
} from './server/gemini.ts';
import type {
  AdaptiveNoteKind,
  AttemptRecord,
  Difficulty,
  DifficultyStep,
  GraphState,
  PracticeMode,
  QuestionData,
  QuestionType,
  SimilarTarget,
  TopicArea,
} from './src/types.ts';
import { computeAnswerKey, formatAnswerKeyLog } from './src/lib/answerKey.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

function formatApiError(err: unknown): { status: number; error: string; retryable: boolean } {
  const message = err instanceof Error ? err.message : String(err);
  const lower = message.toLowerCase();
  const numericStatus =
    err && typeof err === 'object' && 'status' in err
      ? (err as { status?: unknown }).status
      : undefined;

  if (message.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      retryable: false,
    };
  }
  if (
    numericStatus === 403 ||
    message.includes('403') ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      error: 'Gemini API authentication failed. Please verify the API key in Settings > Secrets.',
      retryable: false,
    };
  }
  if (
    message.includes('REQUEST_TIMEOUT') ||
    lower.includes('timeout') ||
    lower.includes('etimedout') ||
    message.includes('DEADLINE_EXCEEDED') ||
    numericStatus === 504 ||
    message.includes('504')
  ) {
    return {
      status: 504,
      error: "Curve Coach couldn't reach the AI. Please try again.",
      retryable: true,
    };
  }
  if (isBusyError(err)) {
    return {
      status: 503,
      error: "Curve Coach couldn't reach the AI. Please try again.",
      retryable: true,
    };
  }

  return {
    status: 500,
    error: "Curve Coach couldn't reach the AI. Please try again.",
    retryable: false,
  };
}

app.post('/api/question', async (req, res) => {
  try {
    const body = req.body as {
      mode?: PracticeMode;
      difficulty?: Difficulty;
      difficultyStep?: DifficultyStep;
      topicArea?: TopicArea;
      usedMarkets?: string[];
      usedConcreteEvents?: string[];
      recentQuestionTypes?: QuestionType[];
      recentCombos?: string[];
      similarTarget?: SimilarTarget | null;
      adaptiveNote?: AdaptiveNoteKind | null;
      adaptiveLog?: string | null;
      useBackup?: boolean;
    };

    const mode: PracticeMode = body.mode || 'mixed';
    const difficulty: Difficulty = body.difficulty || 'medium';
    const topicArea: TopicArea = body.topicArea || 'any';

    const spec = planNextScenario({
      mode,
      difficulty,
      difficultyStep: body.difficultyStep,
      topicArea,
      usedMarkets: body.usedMarkets ?? [],
      usedConcreteEvents: body.usedConcreteEvents ?? [],
      recentQuestionTypes: body.recentQuestionTypes ?? [],
      recentCombos: body.recentCombos ?? [],
      similarTarget: body.similarTarget ?? null,
    });

    if (body.adaptiveLog) {
      console.log(body.adaptiveLog);
    } else {
      console.log(`[adaptive] start -> step ${spec.difficultyStep} (${spec.difficultyStepLabel})`);
    }
    console.log(formatAnswerKeyLog(computeAnswerKey(spec)));

    const question = await generateQuestion(
      spec,
      topicArea,
      Boolean(body.useBackup),
      body.adaptiveNote ?? undefined
    );
    res.json(question);
  } catch (err) {
    console.error('[scenario] error:', err instanceof Error ? err.stack || err.message : err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.error, retryable: formatted.retryable });
  }
});

app.post('/api/hint', async (req, res) => {
  try {
    const body = (req.body ?? {}) as {
      question?: QuestionData;
      graphWords?: string;
      partBChoice?: string | null;
      hintNumber?: number;
      previousHints?: string[];
      useBackup?: boolean;
    };

    if (!body.question || !body.question.scenarioText) {
      throw new Error('INVALID_HINT_REQUEST: missing question payload');
    }

    const hint = await generateHint(
      body.question,
      body.graphWords ?? 'Demand curve D0 is unchanged; Supply curve S0 is unchanged; E1 is at E0 (unchanged).',
      body.partBChoice ?? null,
      typeof body.hintNumber === 'number' ? body.hintNumber : 1,
      Array.isArray(body.previousHints) ? body.previousHints : [],
      Boolean(body.useBackup)
    );
    res.json(hint);
  } catch (err) {
    console.error('[hint] error:', err instanceof Error ? err.stack || err.message : err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.error, retryable: formatted.retryable });
  }
});

app.post('/api/grade', async (req, res) => {
  try {
    const body = req.body as {
      question: QuestionData;
      graphWords: string;
      graphState?: GraphState | null;
      partBChoice: string | null;
      attemptNumber: number;
      previousDistinctMistakes: number | null;
      useBackup?: boolean;
    };

    const result = await gradeAnswer(
      body.question,
      body.graphWords,
      body.partBChoice ?? null,
      body.attemptNumber ?? 1,
      body.previousDistinctMistakes ?? null,
      Boolean(body.useBackup),
      body.graphState ?? null
    );
    res.json(result);
  } catch (err) {
    console.error('[grading] error:', err instanceof Error ? err.stack || err.message : err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.error, retryable: formatted.retryable });
  }
});

app.post('/api/answer', async (req, res) => {
  try {
    const body = req.body as { question: QuestionData; useBackup?: boolean };
    const solution = await getWorkedSolution(body.question, Boolean(body.useBackup));
    res.json(solution);
  } catch (err) {
    console.error('[answer] error:', err instanceof Error ? err.stack || err.message : err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.error, retryable: formatted.retryable });
  }
});

app.post('/api/summary', async (req, res) => {
  try {
    const body = req.body as { records: AttemptRecord[]; useBackup?: boolean };
    const summary = await generateSessionSummary(body.records ?? [], Boolean(body.useBackup));
    res.json(summary);
  } catch (err) {
    console.error('[summary] error:', err instanceof Error ? err.stack || err.message : err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.error, retryable: formatted.retryable });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Curve Coach server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Curve Coach server:', err);
  process.exit(1);
});
