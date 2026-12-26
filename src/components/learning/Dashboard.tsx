import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Download,
  FlaskConical,
  Layers,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {
  ALL_FLASHCARDS,
  ALL_LABS,
  CHAPTERS,
  PARTS,
  PRACTICAL_LABS_27,
  REVISION_TESTS,
} from '../../curriculum';
import {
  createInitialCardState,
  getCardMastery,
  isCardDue,
  useStudyStore,
} from '../../store';

export interface DashboardProps {
  onSelectChapter: (chapterNumber: number) => void;
  onOpenFlashcards: () => void;
  onOpenLab: (labId: string) => void;
  onOpenRevisionTest: (testId: string) => void;
  onOpenSandbox: () => void;
}

export function Dashboard({
  onSelectChapter,
  onOpenFlashcards,
  onOpenLab,
  onOpenRevisionTest,
  onOpenSandbox,
}: DashboardProps) {
  const {
    completedLessons,
    flashcards,
    completedLabs,
    revisionTestScores,
    exportProgressJson,
    importProgressJson,
    resetProgress,
  } = useStudyStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const dueCount = useMemo(() => {
    const now = Date.now();
    return ALL_FLASHCARDS.filter((c) => {
      const st = flashcards[c.id] ?? createInitialCardState(c.id);
      return isCardDue(st, now);
    }).length;
  }, [flashcards]);

  const masteredCards = useMemo(() => {
    return ALL_FLASHCARDS.filter((c) => {
      const st = flashcards[c.id];
      return st ? getCardMastery(st) === 'mastered' : false;
    }).length;
  }, [flashcards]);

  const totalLabModes = ALL_LABS.length * 3;
  const doneLabModes = useMemo(() => {
    return ALL_LABS.reduce((sum, lab) => sum + (completedLabs[lab.id]?.length ?? 0), 0);
  }, [completedLabs]);

  const practicalModesDone = useMemo(() => {
    return PRACTICAL_LABS_27.reduce(
      (sum, lab) => sum + (completedLabs[lab.id]?.length ?? 0),
      0,
    );
  }, [completedLabs]);

  // Weighted mastery % across lessons (40%), lab modes (30%), revision tests (20%), flashcards (10%)
  const masteryPct = useMemo(() => {
    const lessonRatio = completedLessons.length / Math.max(1, CHAPTERS.length);
    const labRatio = doneLabModes / Math.max(1, totalLabModes);
    const testRatio =
      REVISION_TESTS.reduce((sum, t) => sum + (revisionTestScores[t.id]?.bestPercent ?? 0) / 100, 0) /
      Math.max(1, REVISION_TESTS.length);
    const cardRatio = masteredCards / Math.max(1, ALL_FLASHCARDS.length);
    return Math.round(
      (lessonRatio * 0.4 + labRatio * 0.3 + testRatio * 0.2 + cardRatio * 0.1) * 100,
    );
  }, [completedLessons.length, doneLabModes, masteredCards, revisionTestScores, totalLabModes]);

  const nextChapter = useMemo(() => {
    return CHAPTERS.find((c) => !completedLessons.includes(c.number)) ?? CHAPTERS[0];
  }, [completedLessons]);

  const handleExport = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `everycircuit-bird-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMsg({ ok: true, text: 'Exported JSON progress backup.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importProgressJson(text);
      setBackupMsg({ ok: res.ok, text: res.message });
    } catch {
      setBackupMsg({ ok: false, text: 'Could not read selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleReset = () => {
    if (window.confirm('Reset all study progress, flashcard reviews, quiz scores, and lab completions?')) {
      resetProgress();
      setBackupMsg({ ok: true, text: 'Study progress reset to defaults.' });
    }
  };

  // SVG progress ring geometry
  const ringR = 54;
  const ringCirc = 2 * Math.PI * ringR;
  const ringOffset = ringCirc * (1 - masteryPct / 100);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* Hero Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Overall Mastery Ring */}
        <section className="flex flex-col items-center gap-5 rounded-2xl border border-line-subtle bg-surface-panel p-6 shadow-sm sm:flex-row lg:col-span-7">
          <div className="relative h-36 w-36 shrink-0">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={ringR}
                fill="none"
                strokeWidth="10"
                className="stroke-surface-elevated"
              />
              <circle
                cx="64"
                cy="64"
                r={ringR}
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="stroke-sky-500 transition-all duration-700 dark:stroke-cyan-400"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-3xl font-extrabold text-ink-primary">
                {masteryPct}%
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                Mastery
              </span>
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
              John Bird · 6th Edition
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-primary">
              EveryCircuit Learning Studio
            </h1>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Interactive MNA circuit simulation paired with all 27 chapters, 10 official practical labs, 8 revision tests, and SM-2 flashcards.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
              <button
                type="button"
                onClick={() => onSelectChapter(nextChapter.number)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Continue: Ch. {nextChapter.number}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenSandbox}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink-primary transition hover:bg-surface-hover"
              >
                <Play className="h-3.5 w-3.5 text-emerald-500" />
                Free Sandbox
              </button>
            </div>
          </div>
        </section>

        {/* Due Flashcards Quick Launch */}
        <section className="flex flex-col justify-between rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 via-surface-panel to-surface-panel p-6 shadow-sm dark:border-cyan-400/25 dark:from-cyan-500/10 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-cyan-300">
                <Layers className="h-4 w-4" />
                SM-2 Daily Review
              </span>
              <span className="rounded-full bg-surface-panel px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                {masteredCards}/{ALL_FLASHCARDS.length} mastered
              </span>
            </div>
            <div className="mt-4 flex items-baseline gap-2.5">
              <span className="font-mono text-4xl font-extrabold text-ink-primary">
                {dueCount}
              </span>
              <span className="text-sm font-medium text-ink-secondary">
                flashcards due today
              </span>
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              Active recall of laws, units, phasor relationships, and textbook definitions with automatic spacing.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenFlashcards}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white transition hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950"
          >
            Start Review Queue
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-line-subtle bg-surface-panel p-4">
          <div className="text-xs font-medium text-ink-muted">Chapters Completed</div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink-primary">
            {completedLessons.length}
            <span className="text-sm font-normal text-ink-muted"> / {CHAPTERS.length}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-line-subtle bg-surface-panel p-4">
          <div className="text-xs font-medium text-ink-muted">Interactive Lab Modes</div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink-primary">
            {doneLabModes}
            <span className="text-sm font-normal text-ink-muted"> / {totalLabModes}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-line-subtle bg-surface-panel p-4">
          <div className="text-xs font-medium text-ink-muted">Ch. 27 Practicals</div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink-primary">
            {practicalModesDone}
            <span className="text-sm font-normal text-ink-muted"> / {PRACTICAL_LABS_27.length * 3}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-line-subtle bg-surface-panel p-4">
          <div className="text-xs font-medium text-ink-muted">Revision Tests Taken</div>
          <div className="mt-1 font-mono text-2xl font-bold text-ink-primary">
            {Object.keys(revisionTestScores).length}
            <span className="text-sm font-normal text-ink-muted"> / {REVISION_TESTS.length}</span>
          </div>
        </div>
      </div>

      {/* Parts 1–5 Progress Breakdown */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
          Progress by Part (John Bird Syllabus)
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {PARTS.map((part) => {
            const chs = CHAPTERS.filter((c) => c.partNumber === part.number);
            const done = chs.filter((c) => completedLessons.includes(c.number)).length;
            const pct = chs.length > 0 ? Math.round((done / chs.length) * 100) : 0;
            const firstUnfinished = chs.find((c) => !completedLessons.includes(c.number)) ?? chs[0];
            return (
              <button
                key={part.number}
                type="button"
                onClick={() => firstUnfinished && onSelectChapter(firstUnfinished.number)}
                className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface-panel p-4 text-left transition hover:border-sky-500/40 dark:hover:border-cyan-400/40"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                      PART {part.number}
                    </span>
                    <span className="font-mono text-xs font-bold text-ink-secondary">
                      {done}/{chs.length}
                    </span>
                  </div>
                  <h3 className="mt-2 line-clamp-2 text-sm font-bold text-ink-primary">
                    {part.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[11px] text-ink-muted">
                    {part.subtitle}
                  </p>
                </div>
                <div className="mt-3">
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-elevated">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all dark:from-cyan-400 dark:to-emerald-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 text-right font-mono text-[10px] text-ink-muted">
                    {pct}%
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom Grid: Ch. 27 Practical Tracker + Revision Tests */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Chapter 27 Practical Labs Tracker */}
        <section className="rounded-2xl border border-line-subtle bg-surface-panel p-5 xl:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink-primary">
                <FlaskConical className="h-4 w-4 text-sky-600 dark:text-cyan-400" />
                Chapter 27 Practical Labs (10 × 3 Modes)
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Click any experiment to launch its split-screen Explore / Build / Troubleshoot workspace.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PRACTICAL_LABS_27.map((lab) => {
              const modes = completedLabs[lab.id] ?? [];
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => onOpenLab(lab.id)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-base/70 px-3 py-2.5 text-left transition hover:border-sky-500/40 dark:hover:border-cyan-400/40"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-bold text-sky-600 dark:text-cyan-400">
                      Exp {lab.practicalCode}
                    </div>
                    <div className="truncate text-xs font-semibold text-ink-primary">
                      {lab.title.replace(/^Lab\s+27\.\d+:\s*/i, '')}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {(['explore', 'build', 'troubleshoot'] as const).map((m) => (
                      <span
                        key={m}
                        title={`${m}: ${modes.includes(m) ? 'done' : 'pending'}`}
                        className={`flex h-5 w-5 items-center justify-center rounded font-mono text-[9px] font-bold uppercase ${
                          modes.includes(m)
                            ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-surface-elevated text-ink-muted'
                        }`}
                      >
                        {m[0]}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Revision Tests */}
        <section className="rounded-2xl border border-line-subtle bg-surface-panel p-5 xl:col-span-5">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-ink-primary">
            <ClipboardCheck className="h-4 w-4 text-amber-500" />
            Revision Test Badges
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Ch. 1–2 MCQ &amp; all 7 official John Bird Revision Tests.
          </p>

          <div className="mt-4 space-y-2">
            {REVISION_TESTS.map((test) => {
              const rec = revisionTestScores[test.id];
              return (
                <button
                  key={test.id}
                  type="button"
                  onClick={() => onOpenRevisionTest(test.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-base/70 px-3 py-2.5 text-left transition hover:border-amber-500/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-ink-primary">
                      {test.title}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      Part {test.partNumber} · {test.questions.length} Qs
                    </div>
                  </div>
                  {rec ? (
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                        rec.bestPercent >= 70
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {Math.round(rec.bestPercent)}%
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-md border border-line-subtle px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                      Start
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Backup / Restore Controls */}
      <section className="flex flex-col gap-3 rounded-2xl border border-line-subtle bg-surface-panel p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-primary">
            Progress Backup &amp; Sync
          </h3>
          <p className="text-xs text-ink-muted">
            All study state persists locally in your browser. Export JSON to back up or move devices.
          </p>
          {backupMsg && (
            <p
              className={`mt-1 text-xs font-medium ${
                backupMsg.ok
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {backupMsg.text}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-ink-primary hover:bg-surface-hover"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-ink-primary hover:bg-surface-hover"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportFile}
          />
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </section>
    </div>
  );
}
