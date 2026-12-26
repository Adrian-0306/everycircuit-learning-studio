import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import { getPresetCircuit, PRESET_LIST } from '../../curriculum';
import type { QuizQuestion } from '../../curriculum/types';
import { formatEngineeringValue } from '../../engine/componentCatalog';
import type { CircuitDocument, SimulationSnapshot } from '../../engine/types';
import {
  evaluateLabGoals,
  gradeNumericAnswer,
  type LabVerificationResult,
  type NumericGradeResult,
} from '../../store';
import { SimulatorWorkspace } from '../simulator';
import { MathText } from './MathText';

export interface QuizRunnerProps {
  title: string;
  subtitle?: string;
  questions: QuizQuestion[];
  timeLimitMinutes?: number;
  onComplete?: (percent: number, correctCount: number, totalCount: number) => void;
  embedded?: boolean;
  onBack?: () => void;
}

interface QuestionOutcome {
  answered: boolean;
  correct: boolean;
  selectedOption?: number;
  numericInput?: string;
  numericResult?: NumericGradeResult;
}

export function QuizRunner({
  title,
  subtitle,
  questions,
  timeLimitMinutes,
  onComplete,
  embedded = false,
  onBack,
}: QuizRunnerProps) {
  const [activeList, setActiveList] = useState<QuizQuestion[]>(questions);
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, QuestionOutcome>>({});
  const [numericDraft, setNumericDraft] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [showCircuitSim, setShowCircuitSim] = useState(false);
  const [circuitVerdict, setCircuitVerdict] = useState<LabVerificationResult | null>(null);
  const [finished, setFinished] = useState(false);
  const [simKeySeed, setSimKeySeed] = useState(0);
  const recentSnapshotsRef = useRef<SimulationSnapshot[]>([]);

  const question = activeList[index];
  const currentOutcome = question ? outcomes[question.id] : undefined;

  const circuitStarter: CircuitDocument | undefined = useMemo(() => {
    if (!question || question.type !== 'circuit') return undefined;
    if (question.starterCircuit) return question.starterCircuit;
    if (question.presetId) {
      try {
        return getPresetCircuit(question.presetId);
      } catch {
        return undefined;
      }
    }
    return undefined;
  }, [question]);

  const recordOutcome = useCallback(
    (qId: string, outcome: QuestionOutcome) => {
      setOutcomes((prev) => ({ ...prev, [qId]: outcome }));
    },
    [],
  );

  const handleSelectMcq = (optionIdx: number) => {
    if (!question || question.type !== 'mcq' || currentOutcome?.answered) return;
    recordOutcome(question.id, {
      answered: true,
      correct: optionIdx === question.correctIndex,
      selectedOption: optionIdx,
    });
  };

  const handleSubmitNumeric = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question || question.type !== 'numeric' || currentOutcome?.answered) return;
    const result = gradeNumericAnswer(
      numericDraft,
      question.correctValue,
      question.tolerancePercent,
    );
    if (!result.valid) {
      // Allow user to fix malformed input without locking out
      recordOutcome(question.id, {
        answered: false,
        correct: false,
        numericInput: numericDraft,
        numericResult: result,
      });
      return;
    }
    recordOutcome(question.id, {
      answered: true,
      correct: result.correct,
      numericInput: numericDraft,
      numericResult: result,
    });
  };

  const handleCircuitSnapshot = useCallback(
    (snapshot: SimulationSnapshot, circuit: CircuitDocument) => {
      if (!question || question.type !== 'circuit') return;
      const buf = recentSnapshotsRef.current;
      buf.push(snapshot);
      if (buf.length > 60) buf.shift();
      const verdict = evaluateLabGoals(question.goals, circuit, snapshot, buf);
      setCircuitVerdict(verdict);
      if (verdict.passed) {
        setOutcomes((prev) => {
          if (prev[question.id]?.answered && prev[question.id]?.correct) return prev;
          return {
            ...prev,
            [question.id]: { answered: true, correct: true },
          };
        });
      }
    },
    [question],
  );

  const handleMarkCircuitRevealed = () => {
    if (!question || question.type !== 'circuit' || currentOutcome?.answered) return;
    recordOutcome(question.id, { answered: true, correct: false });
  };

  const handleNext = () => {
    setShowHint(false);
    setShowCircuitSim(false);
    setCircuitVerdict(null);
    recentSnapshotsRef.current = [];
    setNumericDraft('');
    if (index + 1 >= activeList.length) {
      const correctCount = activeList.filter((q) => outcomes[q.id]?.correct).length;
      const pct = activeList.length > 0 ? (correctCount / activeList.length) * 100 : 0;
      setFinished(true);
      onComplete?.(pct, correctCount, activeList.length);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const handleRetryAll = () => {
    setActiveList(questions);
    setIndex(0);
    setOutcomes({});
    setNumericDraft('');
    setShowHint(false);
    setShowCircuitSim(false);
    setCircuitVerdict(null);
    recentSnapshotsRef.current = [];
    setSimKeySeed((s) => s + 1);
    setFinished(false);
  };

  const handleRetryMissed = () => {
    const missed = activeList.filter((q) => !outcomes[q.id]?.correct);
    if (missed.length === 0) {
      handleRetryAll();
      return;
    }
    setActiveList(missed);
    setIndex(0);
    setOutcomes({});
    setNumericDraft('');
    setShowHint(false);
    setShowCircuitSim(false);
    setCircuitVerdict(null);
    recentSnapshotsRef.current = [];
    setSimKeySeed((s) => s + 1);
    setFinished(false);
  };

  const answeredCount = activeList.filter((q) => outcomes[q.id]?.answered).length;
  const correctCount = activeList.filter((q) => outcomes[q.id]?.correct).length;
  const missedCount = activeList.length - correctCount;
  const scorePct = activeList.length > 0 ? Math.round((correctCount / activeList.length) * 100) : 0;

  if (finished) {
    return (
      <div className={embedded ? 'space-y-4' : 'mx-auto max-w-4xl space-y-5 p-4 sm:p-6'}>
        <div className="rounded-2xl border border-line-subtle bg-surface-panel p-8 text-center shadow-sm">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
              scorePct >= 70
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
            }`}
          >
            <Trophy className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-ink-primary">{title}</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            You answered <span className="font-bold text-ink-primary">{correctCount}</span> of{' '}
            <span className="font-bold text-ink-primary">{activeList.length}</span> correctly.
          </p>
          <div
            className={`mt-4 inline-flex items-center rounded-2xl px-6 py-2 font-mono text-4xl font-extrabold ${
              scorePct >= 70
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
            }`}
          >
            {scorePct}%
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {missedCount > 0 && (
              <button
                type="button"
                onClick={handleRetryMissed}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400"
              >
                <RotateCcw className="h-4 w-4" />
                Retry {missedCount} Missed
              </button>
            )}
            <button
              type="button"
              onClick={handleRetryAll}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950"
            >
              <RotateCcw className="h-4 w-4" />
              Retake Full Quiz
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-xl border border-line-subtle bg-surface-elevated px-4 py-2.5 text-sm font-semibold text-ink-primary hover:bg-surface-hover"
              >
                Back to Tests
              </button>
            )}
          </div>
        </div>

        {/* Question breakdown */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
            Worked Review
          </h3>
          {activeList.map((q, idx) => {
            const out = outcomes[q.id];
            return (
              <div
                key={q.id}
                className="rounded-xl border border-line-subtle bg-surface-panel p-4"
              >
                <div className="flex items-start gap-2.5">
                  {out?.correct ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-sm font-semibold text-ink-primary">
                      <span className="mr-1.5 font-mono text-xs text-ink-muted">Q{idx + 1}.</span>
                      <MathText text={q.prompt} />
                    </div>
                    <div className="text-xs leading-relaxed text-ink-secondary">
                      <MathText text={q.explanation} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="rounded-2xl border border-line-subtle bg-surface-panel p-8 text-center text-sm text-ink-muted">
        No questions available.
      </div>
    );
  }

  const pctProgress = ((index + (currentOutcome?.answered ? 1 : 0)) / activeList.length) * 100;

  return (
    <div className={embedded ? 'space-y-4' : 'mx-auto max-w-5xl space-y-5 p-4 sm:p-6'}>
      {/* Header */}
      <div className="rounded-2xl border border-line-subtle bg-surface-panel p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="rounded-lg border border-line-subtle bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
                >
                  ← Back
                </button>
              )}
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
                Question {index + 1} of {activeList.length}
              </span>
              {timeLimitMinutes && (
                <span className="rounded-md bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-ink-muted">
                  ~{timeLimitMinutes} min
                </span>
              )}
            </div>
            <h2 className="mt-1 text-lg font-bold text-ink-primary">{title}</h2>
            {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-700 dark:text-emerald-300">
              {correctCount}/{answeredCount} correct
            </span>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-elevated">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all dark:from-cyan-400 dark:to-emerald-400"
            style={{ width: `${pctProgress}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm sm:p-6">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-ink-secondary">
            {question.type === 'mcq'
              ? 'Multiple Choice'
              : question.type === 'numeric'
                ? 'Engineering Numeric'
                : 'Interactive Circuit'}
          </span>
          <span className="rounded-md bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] text-sky-700 dark:bg-cyan-500/10 dark:text-cyan-300">
            Ch. {question.chapterNumber}
          </span>
          {question.difficulty && (
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                question.difficulty === 'easy'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : question.difficulty === 'medium'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {question.difficulty}
            </span>
          )}
        </div>

        <div className="text-base font-semibold leading-relaxed text-ink-primary sm:text-lg">
          <MathText text={question.prompt} block />
        </div>

        {/* MCQ Options */}
        {question.type === 'mcq' && (
          <div className="mt-5 grid grid-cols-1 gap-2.5">
            {question.options.map((opt, oi) => {
              const isSelected = currentOutcome?.selectedOption === oi;
              const isRight = oi === question.correctIndex;
              const answered = currentOutcome?.answered;
              let cls =
                'border-line-subtle bg-surface-base/70 text-ink-primary hover:border-sky-500/50 hover:bg-surface-hover';
              if (answered) {
                if (isRight) {
                  cls =
                    'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200';
                } else if (isSelected && !isRight) {
                  cls =
                    'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200';
                } else {
                  cls = 'border-line-subtle bg-surface-base/40 text-ink-muted opacity-75';
                }
              }
              return (
                <button
                  key={oi}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectMcq(oi)}
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${cls}`}
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[11px] font-bold">
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <MathText text={opt} />
                  </div>
                  {answered && isRight && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                  {answered && isSelected && !isRight && <XCircle className="h-4 w-4 shrink-0 text-rose-500" />}
                </button>
              );
            })}
          </div>
        )}

        {/* Numeric Answer Input */}
        {question.type === 'numeric' && (
          <form onSubmit={handleSubmitNumeric} className="mt-5 space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={numericDraft}
                  disabled={currentOutcome?.answered}
                  onChange={(e) => setNumericDraft(e.target.value)}
                  placeholder={`e.g. 4.7k${question.unit}, 220u${question.unit}, 15.7 m${question.unit}`}
                  className="w-full rounded-xl border border-line-subtle bg-surface-elevated px-4 py-3 font-mono text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:opacity-70"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded bg-surface-panel px-2 py-0.5 font-mono text-xs font-semibold text-ink-muted">
                  {question.unit}
                </span>
              </div>
              {!currentOutcome?.answered && (
                <button
                  type="submit"
                  className="rounded-xl bg-sky-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950"
                >
                  Check Answer
                </button>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              Supports SI prefixes (<code className="font-mono">p, n, u/µ, m, k, M, G</code>), scientific notation, and fractions. Tolerance: ±{question.tolerancePercent}%.
            </p>
            {currentOutcome?.numericResult && !currentOutcome.answered && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {currentOutcome.numericResult.feedback}
              </div>
            )}
            {currentOutcome?.answered && currentOutcome.numericResult && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs ${
                  currentOutcome.correct
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                }`}
              >
                <div className="font-semibold">{currentOutcome.numericResult.feedback}</div>
                <div className="mt-1 font-mono opacity-90">
                  Parsed: {currentOutcome.numericResult.parsedValue !== null
                    ? formatEngineeringValue(currentOutcome.numericResult.parsedValue, question.unit, 4)
                    : 'N/A'}{' '}
                  · Expected: {formatEngineeringValue(question.correctValue, question.unit, 4)}
                </div>
              </div>
            )}
          </form>
        )}

        {/* Interactive Circuit Reading Question */}
        {question.type === 'circuit' && (
          <div className="mt-5 space-y-3">
            {/* Goal Checklist */}
            <div className="space-y-1.5 rounded-xl border border-line-subtle bg-surface-base/70 p-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Live Verification Goals
              </div>
              {question.goals.map((g) => {
                const res = circuitVerdict?.results.find((r) => r.goalId === g.id);
                const passed = res?.passed ?? false;
                return (
                  <div
                    key={g.id}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                      passed
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'text-ink-secondary'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <CircleDot className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      )}
                      <span>{g.description}</span>
                    </div>
                    {res && (
                      <span className="shrink-0 font-mono text-[11px]">
                        {res.measured} <span className="opacity-60">/ {res.expected}</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {circuitStarter && (
                <button
                  type="button"
                  onClick={() => setShowCircuitSim((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  {showCircuitSim ? 'Hide Schematic Workspace' : 'Open Interactive Schematic'}
                </button>
              )}
              {!currentOutcome?.answered && (
                <button
                  type="button"
                  onClick={handleMarkCircuitRevealed}
                  className="rounded-xl border border-line-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
                >
                  Skip &amp; Reveal Solution
                </button>
              )}
            </div>

            {showCircuitSim && circuitStarter && (
              <div className="h-[460px] overflow-hidden rounded-xl border border-line-strong bg-canvas-bg">
                <SimulatorWorkspace
                  mode="embedded"
                  compact
                  initialCircuit={circuitStarter}
                  circuitKey={`quiz_${question.id}_${simKeySeed}`}
                  onSnapshot={handleCircuitSnapshot}
                  availablePresets={PRESET_LIST}
                />
              </div>
            )}
          </div>
        )}

        {/* Hint toggle */}
        {'hint' in question && question.hint && !currentOutcome?.answered && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:underline dark:text-cyan-400"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHint ? 'Hide Hint' : 'Show Hint'}
            </button>
            {showHint && (
              <div className="mt-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-ink-primary dark:border-cyan-400/30 dark:bg-cyan-500/10">
                <MathText text={question.hint} />
              </div>
            )}
          </div>
        )}

        {/* Worked Solution after answer */}
        {currentOutcome?.answered && (
          <div
            className={`mt-5 rounded-xl border p-4 ${
              currentOutcome.correct
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-amber-500/40 bg-amber-500/10'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-primary">
              {currentOutcome.correct ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-amber-500" />
              )}
              {currentOutcome.correct ? 'Correct — Step-by-Step Solution' : 'Worked Solution'}
            </div>
            <div className="mt-2 text-sm leading-relaxed text-ink-primary">
              <MathText text={question.explanation} block />
            </div>
          </div>
        )}

        {/* Next button */}
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={!currentOutcome?.answered}
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-cyan-500 dark:text-slate-950"
          >
            {index + 1 >= activeList.length ? 'Finish & View Score' : 'Next Question'}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
