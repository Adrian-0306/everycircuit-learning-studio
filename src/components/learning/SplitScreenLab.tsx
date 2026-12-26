import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CircleDot,
  Compass,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Wrench,
  Hammer,
  Trophy,
} from 'lucide-react';
import { PRESET_LIST } from '../../curriculum';
import type { LabChallenge, LabMode } from '../../curriculum/types';
import type { CircuitDocument, SimulationSnapshot } from '../../engine/types';
import {
  evaluateLabGoals,
  useStudyStore,
  type LabVerificationResult,
} from '../../store';
import { SimulatorWorkspace } from '../simulator';
import { MathText } from './MathText';

export interface SplitScreenLabProps {
  lab: LabChallenge;
  initialMode?: LabMode;
  onBack: () => void;
  onOpenChapter?: (chapterNumber: number) => void;
}

const MODE_META: Array<{
  mode: LabMode;
  label: string;
  icon: typeof Compass;
}> = [
  { mode: 'explore', label: 'Explore', icon: Compass },
  { mode: 'build', label: 'Build', icon: Hammer },
  { mode: 'troubleshoot', label: 'Troubleshoot', icon: Wrench },
];

export function SplitScreenLab({
  lab,
  initialMode = 'explore',
  onBack,
  onOpenChapter,
}: SplitScreenLabProps) {
  const { completedLabs, markLabModeComplete } = useStudyStore();
  const [activeMode, setActiveMode] = useState<LabMode>(initialMode);
  const [loadSeed, setLoadSeed] = useState(0);
  const [useSolution, setUseSolution] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [verdict, setVerdict] = useState<LabVerificationResult | null>(null);
  const [justCompleted, setJustCompleted] = useState(false);

  const recentSnapshotsRef = useRef<SimulationSnapshot[]>([]);
  const completedModes = completedLabs[lab.id] ?? [];
  const modeConfig = lab.modes[activeMode];

  // Reset transient state when lab or mode changes
  useEffect(() => {
    setUseSolution(false);
    setHintsShown(0);
    setVerdict(null);
    setJustCompleted(false);
    recentSnapshotsRef.current = [];
    setLoadSeed((s) => s + 1);
  }, [lab.id, activeMode]);

  const handleResetStarter = () => {
    setUseSolution(false);
    setVerdict(null);
    setJustCompleted(false);
    recentSnapshotsRef.current = [];
    setLoadSeed((s) => s + 1);
  };

  const handleLoadSolution = () => {
    setUseSolution(true);
    recentSnapshotsRef.current = [];
    setLoadSeed((s) => s + 1);
  };

  const handleSnapshot = useCallback(
    (snapshot: SimulationSnapshot, circuit: CircuitDocument) => {
      const buf = recentSnapshotsRef.current;
      buf.push(snapshot);
      if (buf.length > 80) buf.shift();

      if (modeConfig.goals.length === 0) {
        setVerdict(null);
        return;
      }

      const result = evaluateLabGoals(modeConfig.goals, circuit, snapshot, buf);
      setVerdict(result);

      if (result.passed && !completedModes.includes(activeMode)) {
        markLabModeComplete(lab.id, activeMode);
        setJustCompleted(true);
      }
    },
    [activeMode, completedModes, lab.id, markLabModeComplete, modeConfig.goals],
  );

  const activeCircuit = useSolution
    ? modeConfig.solutionCircuit
    : modeConfig.starterCircuit;

  const isModeDone = completedModes.includes(activeMode);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] min-h-[600px] flex-col overflow-hidden lg:flex-row">
      {/* Left Mission Panel */}
      <aside className="flex max-h-[45vh] w-full shrink-0 flex-col border-b border-line-subtle bg-surface-panel lg:max-h-none lg:w-[420px] lg:border-b-0 lg:border-r xl:w-[450px]">
        {/* Lab Header */}
        <div className="shrink-0 border-b border-line-subtle bg-surface-elevated/50 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle bg-surface-panel px-2.5 py-1 text-xs font-semibold text-ink-secondary transition hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <div className="flex items-center gap-1.5">
              {lab.practicalCode && (
                <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-violet-700 dark:text-violet-300">
                  Exp {lab.practicalCode}
                </span>
              )}
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                  lab.difficulty === 'beginner'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : lab.difficulty === 'intermediate'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {lab.difficulty}
              </span>
              {onOpenChapter && (
                <button
                  type="button"
                  onClick={() => onOpenChapter(lab.chapterNumber)}
                  className="rounded-md border border-line-subtle bg-surface-panel px-2 py-0.5 font-mono text-[11px] text-ink-secondary hover:text-ink-primary"
                >
                  Ch. {lab.chapterNumber}
                </button>
              )}
            </div>
          </div>

          <h1 className="mt-2.5 text-base font-bold leading-snug text-ink-primary">
            {lab.title}
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted">{lab.subtitle}</p>

          {/* Explore / Build / Troubleshoot tabs */}
          <div className="mt-3 flex items-center gap-1 rounded-xl bg-surface-base p-1">
            {MODE_META.map(({ mode, label, icon: Icon }) => {
              const active = activeMode === mode;
              const done = completedModes.includes(mode);
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setActiveMode(mode)}
                  className={`flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-semibold transition sm:text-xs ${
                    active
                      ? 'bg-sky-600 text-white shadow-sm dark:bg-cyan-500 dark:text-slate-950'
                      : 'text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                  {done && (
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? 'text-white dark:text-slate-950' : 'text-emerald-500'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Mission Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Completion Banner */}
          {(justCompleted || (verdict?.passed && modeConfig.goals.length > 0)) && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs text-emerald-800 dark:text-emerald-200">
              <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div>
                <div className="font-bold">
                  {activeMode.charAt(0).toUpperCase() + activeMode.slice(1)} Mode Verified!
                </div>
                <p className="mt-0.5 opacity-90">
                  All live MNA simulation goals passed and progress has been saved.
                </p>
              </div>
            </div>
          )}

          {/* Mode Objective */}
          <div className="rounded-xl border border-line-subtle bg-surface-base/60 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
                {modeConfig.title}
              </span>
              {isModeDone && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Completed
                </span>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-primary">
              <MathText text={modeConfig.objective} />
            </p>
          </div>

          {/* Live MNA Goal Checklist */}
          <div className="rounded-xl border border-line-subtle bg-surface-base/60 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Live MNA Verification
              </span>
              {verdict && (
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                    verdict.passed
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {verdict.passedCount}/{verdict.totalCount} PASS
                </span>
              )}
            </div>

            {modeConfig.goals.length === 0 ? (
              <div className="space-y-2 text-xs text-ink-secondary">
                <p>Free exploration mode — interact with components, switches, and probes.</p>
                {!isModeDone && (
                  <button
                    type="button"
                    onClick={() => markLabModeComplete(lab.id, 'explore')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Mark Explore Complete
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {modeConfig.goals.map((goal) => {
                  const res = verdict?.results.find((r) => r.goalId === goal.id);
                  const passed = res?.passed ?? false;
                  return (
                    <div
                      key={goal.id}
                      className={`rounded-lg border px-2.5 py-2 text-xs transition ${
                        passed
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                          : 'border-amber-500/25 bg-amber-500/5 text-ink-secondary'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {passed ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        ) : (
                          <CircleDot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-medium leading-snug text-ink-primary">
                            {goal.description}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                            <span
                              className={
                                passed
                                  ? 'font-bold text-emerald-700 dark:text-emerald-300'
                                  : 'font-semibold text-amber-700 dark:text-amber-300'
                              }
                            >
                              Live: {res?.measured ?? 'Running...'}
                            </span>
                            <span className="text-ink-muted">
                              Target: {res?.expected ?? '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step-by-step Instructions */}
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Instructions
            </h2>
            <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-secondary">
              {modeConfig.instructions.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-surface-elevated font-mono text-[10px] font-bold text-ink-primary">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <MathText text={step} />
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Theory Recap */}
          <details className="rounded-xl border border-line-subtle bg-surface-base/50" open>
            <summary className="cursor-pointer select-none px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted hover:text-ink-primary">
              Textbook Theory Recap
            </summary>
            <div className="border-t border-line-subtle/70 px-3.5 py-3 text-xs leading-relaxed text-ink-secondary">
              <MathText text={lab.theoryRecap} block />
            </div>
          </details>

          {/* Progressive Hints */}
          {modeConfig.hints.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  Hints ({hintsShown}/{modeConfig.hints.length})
                </span>
                {hintsShown < modeConfig.hints.length && (
                  <button
                    type="button"
                    onClick={() => setHintsShown((h) => h + 1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-500/25 dark:text-amber-300"
                  >
                    <Lightbulb className="h-3 w-3" />
                    Reveal Hint
                  </button>
                )}
              </div>
              {modeConfig.hints.slice(0, hintsShown).map((hint, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-ink-primary"
                >
                  <span className="mr-1.5 font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    Hint {idx + 1}:
                  </span>
                  <MathText text={hint} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="shrink-0 border-t border-line-subtle bg-surface-elevated/60 p-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleResetStarter}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-line-subtle bg-surface-panel px-3 py-2 text-xs font-semibold text-ink-primary transition hover:bg-surface-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Starter
            </button>
            <button
              type="button"
              onClick={handleLoadSolution}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-500/25 dark:border-cyan-400/40 dark:bg-cyan-500/15 dark:text-cyan-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load Solution
            </button>
          </div>
        </div>
      </aside>

      {/* Right Interactive Simulator */}
      <main className="min-h-[380px] flex-1 overflow-hidden bg-canvas-bg">
        <SimulatorWorkspace
          mode="embedded"
          initialCircuit={activeCircuit}
          circuitKey={`${lab.id}_${activeMode}_${useSolution ? 'sol' : 'start'}_${loadSeed}`}
          onSnapshot={handleSnapshot}
          availablePresets={PRESET_LIST}
        />
      </main>
    </div>
  );
}
