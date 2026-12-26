import { useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Cpu,
  FlaskConical,
  FolderOpen,
  LayoutDashboard,
  Layers,
  Moon,
  Sigma,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_FLASHCARDS,
  ALL_LABS,
  getChapterByNumber,
  getLabById,
  getPresetCircuit,
  getRevisionTestById,
  PRACTICAL_LABS_27,
  PRESET_LIST,
  REVISION_TESTS,
} from './curriculum';
import type { CircuitDocument } from './engine/types';
import {
  createInitialCardState,
  isCardDue,
  StudyProvider,
  useStudyStore,
} from './store';
import {
  ChapterView,
  CourseBrowser,
  Dashboard,
  FlashcardDeck,
  FormulaSheetsView,
  QuizRunner,
  SplitScreenLab,
} from './components/learning';
import { SimulatorWorkspace } from './components/simulator';

type TopTab =
  | 'dashboard'
  | 'course'
  | 'labs'
  | 'flashcards'
  | 'tests'
  | 'formulas'
  | 'sandbox';

function StudioShell() {
  const {
    theme,
    toggleTheme,
    flashcards,
    completedLabs,
    revisionTestScores,
    recordRevisionTestScore,
    customCircuits,
    saveCustomCircuit,
    deleteCustomCircuit,
  } = useStudyStore();

  const [activeTab, setActiveTab] = useState<TopTab>('dashboard');
  const [selectedChapterNum, setSelectedChapterNum] = useState<number | null>(null);
  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [sandboxCircuit, setSandboxCircuit] = useState<CircuitDocument>(
    () => PRESET_LIST[0]?.circuit,
  );
  const [sandboxKeySeed, setSandboxKeySeed] = useState(0);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);

  const dueCount = useMemo(() => {
    const now = Date.now();
    return ALL_FLASHCARDS.filter((c) => {
      const st = flashcards[c.id] ?? createInitialCardState(c.id);
      return isCardDue(st, now);
    }).length;
  }, [flashcards]);

  const navigateChapter = (chapterNumber: number) => {
    setSelectedChapterNum(chapterNumber);
    setSelectedLabId(null);
    setSelectedTestId(null);
    setActiveTab('course');
  };

  const navigateLab = (labId: string) => {
    setSelectedLabId(labId);
    setActiveTab('labs');
  };

  const navigateRevisionTest = (testId: string) => {
    setSelectedTestId(testId);
    setActiveTab('tests');
  };

  const navigatePresetInSandbox = (presetId: string) => {
    try {
      const circuit = getPresetCircuit(presetId);
      setSandboxCircuit(circuit);
      setSandboxKeySeed((s) => s + 1);
      setActiveTab('sandbox');
    } catch {
      setActiveTab('sandbox');
    }
  };

  const selectedChapter =
    selectedChapterNum !== null ? getChapterByNumber(selectedChapterNum) : undefined;
  const selectedLab = selectedLabId ? getLabById(selectedLabId) : undefined;
  const selectedTest = selectedTestId ? getRevisionTestById(selectedTestId) : undefined;

  const NAV_ITEMS: Array<{
    id: TopTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'course', label: 'Course', icon: BookOpen },
    { id: 'labs', label: 'Practical Labs', icon: FlaskConical },
    { id: 'flashcards', label: 'Flashcards', icon: Layers, badge: dueCount },
    { id: 'tests', label: 'Revision Tests', icon: ClipboardCheck },
    { id: 'formulas', label: 'Formula Sheets', icon: Sigma },
    { id: 'sandbox', label: 'Free Sandbox', icon: Cpu },
  ];

  const handleSaveCustom = (doc: CircuitDocument) => {
    const id = doc.id.startsWith('custom_') ? doc.id : `custom_${Date.now()}`;
    saveCustomCircuit({ ...doc, id });
    setShowSavedDrawer(true);
  };

  const otherLabs = useMemo(
    () => ALL_LABS.filter((l) => !l.isPracticalLab),
    [],
  );

  return (
    <div className="flex min-h-screen flex-col bg-surface-base text-ink-primary transition-colors">
      {/* Persistent Top Navigation Bar */}
      <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line-subtle bg-surface-panel/95 px-3 backdrop-blur sm:px-4">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('dashboard');
            setSelectedLabId(null);
          }}
          className="flex shrink-0 items-center gap-2.5 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-cyan-400 text-slate-950 shadow-sm">
            <Zap className="h-4 w-4 stroke-[2.5]" />
          </div>
          <div className="hidden leading-tight sm:block">
            <div className="text-sm font-extrabold tracking-tight text-ink-primary">
              EveryCircuit Studio
            </div>
            <div className="font-mono text-[10px] font-medium text-ink-muted">
              John Bird · 6th Ed.
            </div>
          </div>
        </button>

        {/* Nav Tabs */}
        <nav className="flex flex-1 items-center gap-1 overflow-x-auto py-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  if (id === 'labs') setSelectedLabId(null);
                  if (id === 'tests') setSelectedTestId(null);
                }}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-accent-soft text-sky-700 dark:text-cyan-300'
                    : 'text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="whitespace-nowrap">{label}</span>
                {typeof badge === 'number' && badge > 0 && (
                  <span className="ml-0.5 rounded-full bg-sky-600 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white dark:bg-cyan-400 dark:text-slate-950">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Theme Toggle */}
        <div className="flex shrink-0 items-center gap-2">
          {activeTab === 'sandbox' && (
            <button
              type="button"
              onClick={() => setShowSavedDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line-subtle bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
              title="Saved Custom Circuits"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Saved</span>
              <span className="rounded bg-surface-panel px-1 font-mono text-[10px]">
                {customCircuits.length}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Reading Mode' : 'Switch to Dark Studio Mode'}
            title={theme === 'dark' ? 'Light Reading Mode' : 'Dark Studio Mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line-subtle bg-surface-elevated text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1">
        {activeTab === 'dashboard' && (
          <Dashboard
            onSelectChapter={navigateChapter}
            onOpenFlashcards={() => setActiveTab('flashcards')}
            onOpenLab={navigateLab}
            onOpenRevisionTest={navigateRevisionTest}
            onOpenSandbox={() => setActiveTab('sandbox')}
          />
        )}

        {activeTab === 'course' &&
          (selectedChapter ? (
            <ChapterView
              key={selectedChapter.number}
              chapter={selectedChapter}
              onSelectChapter={navigateChapter}
              onOpenLab={navigateLab}
              onOpenPresetInSandbox={navigatePresetInSandbox}
              onBackToCourse={() => setSelectedChapterNum(null)}
            />
          ) : (
            <CourseBrowser
              selectedChapterNumber={selectedChapterNum}
              onSelectChapter={navigateChapter}
              onSelectRevisionTest={navigateRevisionTest}
              onOpenLab={navigateLab}
            />
          ))}

        {activeTab === 'labs' &&
          (selectedLab ? (
            <SplitScreenLab
              key={selectedLab.id}
              lab={selectedLab}
              onBack={() => setSelectedLabId(null)}
              onOpenChapter={navigateChapter}
            />
          ) : (
            <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
              <div className="rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
                  <FlaskConical className="h-4 w-4" />
                  John Bird Ch. 27 · Official Laboratory Bench
                </div>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-primary">
                  Practical Labs (27.1 – 27.10)
                </h1>
                <p className="mt-1 text-sm text-ink-secondary">
                  Every experiment features three live MNA-verified modes: <strong>Explore</strong>, <strong>Build</strong>, and <strong>Troubleshoot</strong>.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {PRACTICAL_LABS_27.map((lab) => {
                  const doneModes = completedLabs[lab.id] ?? [];
                  return (
                    <button
                      key={lab.id}
                      type="button"
                      onClick={() => setSelectedLabId(lab.id)}
                      className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface-panel p-5 text-left shadow-sm transition hover:border-sky-500/50 dark:hover:border-cyan-400/50"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-violet-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-violet-700 dark:text-violet-300">
                            Lab {lab.practicalCode}
                          </span>
                          <div className="flex items-center gap-1.5">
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
                            <span className="font-mono text-[11px] text-ink-muted">
                              {lab.estimatedMinutes}m
                            </span>
                          </div>
                        </div>
                        <h2 className="mt-2.5 text-base font-bold text-ink-primary">
                          {lab.title}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                          {lab.subtitle}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line-subtle/70 pt-3">
                        <div className="flex flex-wrap gap-1.5">
                          {(['explore', 'build', 'troubleshoot'] as const).map((m) => (
                            <span
                              key={m}
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold capitalize ${
                                doneModes.includes(m)
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-surface-elevated text-ink-muted'
                              }`}
                            >
                              {doneModes.includes(m) ? '✓ ' : ''}
                              {m}
                            </span>
                          ))}
                        </div>
                        <span className="font-mono text-xs font-semibold text-sky-600 dark:text-cyan-400">
                          {doneModes.length}/3 →
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Chapter Companion Labs */}
              <div className="pt-2">
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-ink-muted">
                  Chapter Companion Labs ({otherLabs.length})
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {otherLabs.map((lab) => {
                    const doneModes = completedLabs[lab.id] ?? [];
                    return (
                      <button
                        key={lab.id}
                        type="button"
                        onClick={() => setSelectedLabId(lab.id)}
                        className="rounded-xl border border-line-subtle bg-surface-panel p-4 text-left transition hover:border-sky-500/40 dark:hover:border-cyan-400/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-sky-600 dark:text-cyan-400">
                            Ch. {lab.chapterNumber}
                          </span>
                          <span className="font-mono text-[10px] text-ink-muted">
                            {doneModes.length}/3 modes
                          </span>
                        </div>
                        <div className="mt-1.5 text-sm font-bold text-ink-primary">
                          {lab.title}
                        </div>
                        <div className="mt-1 line-clamp-2 text-xs text-ink-muted">
                          {lab.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}

        {activeTab === 'flashcards' && <FlashcardDeck dueOnlyDefault />}

        {activeTab === 'tests' &&
          (selectedTest ? (
            <QuizRunner
              key={selectedTest.id}
              title={selectedTest.title}
              subtitle={selectedTest.description}
              questions={selectedTest.questions}
              timeLimitMinutes={selectedTest.timeLimitMinutes}
              onBack={() => setSelectedTestId(null)}
              onComplete={(pct) => recordRevisionTestScore(selectedTest.id, pct)}
            />
          ) : (
            <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
              <div className="rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <ClipboardCheck className="h-4 w-4" />
                  Official Assessment Benchmarks
                </div>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-primary">
                  Revision Tests &amp; Checkpoints
                </h1>
                <p className="mt-1 text-sm text-ink-secondary">
                  Multiple-choice test for Chapters 1–2 plus all 7 official John Bird Revision Tests with SI-prefix grading and step-by-step worked solutions.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {REVISION_TESTS.map((test) => {
                  const rec = revisionTestScores[test.id];
                  return (
                    <button
                      key={test.id}
                      type="button"
                      onClick={() => setSelectedTestId(test.id)}
                      className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface-panel p-5 text-left shadow-sm transition hover:border-amber-500/50"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            Part {test.partNumber}
                          </span>
                          {rec ? (
                            <span
                              className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                                rec.bestPercent >= 70
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              Best {Math.round(rec.bestPercent)}% ({rec.attempts}×)
                            </span>
                          ) : (
                            <span className="font-mono text-[11px] text-ink-muted">
                              Not attempted
                            </span>
                          )}
                        </div>
                        <h2 className="mt-2.5 text-base font-bold text-ink-primary">
                          {test.title}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                          {test.description}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-line-subtle/70 pt-3 text-xs text-ink-muted">
                        <span>
                          {test.questions.length} questions · ~{test.timeLimitMinutes} min
                        </span>
                        <span className="font-semibold text-amber-600 dark:text-amber-400">
                          {rec ? 'Retake →' : 'Begin Test →'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        {activeTab === 'formulas' && (
          <FormulaSheetsView onSelectChapter={navigateChapter} />
        )}

        {activeTab === 'sandbox' && (
          <div className="relative h-[calc(100vh-3.5rem)] w-full overflow-hidden bg-canvas-bg">
            <SimulatorWorkspace
              mode="sandbox"
              initialCircuit={sandboxCircuit}
              circuitKey={`sandbox_${sandboxKeySeed}`}
              availablePresets={PRESET_LIST}
              onSaveCustomCircuit={handleSaveCustom}
            />

            {/* Saved Custom Circuits Drawer */}
            {showSavedDrawer && (
              <div className="absolute right-0 top-0 z-30 flex h-full w-80 max-w-full flex-col border-l border-line-strong bg-surface-panel shadow-2xl">
                <div className="flex items-center justify-between border-b border-line-subtle px-4 py-3">
                  <div>
                    <h2 className="text-sm font-bold text-ink-primary">
                      Saved Custom Circuits
                    </h2>
                    <p className="text-[11px] text-ink-muted">
                      Stored locally in your browser
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSavedDrawer(false)}
                    className="rounded-lg p-1 text-ink-muted hover:bg-surface-hover hover:text-ink-primary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 space-y-2 overflow-y-auto p-3">
                  {customCircuits.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line-strong p-6 text-center text-xs text-ink-muted">
                      No saved circuits yet. Click Save in the simulator toolbar to store your current schematic here.
                    </div>
                  ) : (
                    customCircuits.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-line-subtle bg-surface-base/70 px-3 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSandboxCircuit(doc);
                            setSandboxKeySeed((s) => s + 1);
                            setShowSavedDrawer(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-xs font-bold text-ink-primary">
                            {doc.name}
                          </div>
                          <div className="font-mono text-[10px] text-ink-muted">
                            {doc.components.length} components · {doc.wires.length} wires
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomCircuit(doc.id)}
                          aria-label={`Delete ${doc.name}`}
                          className="rounded-lg p-1.5 text-ink-muted hover:bg-rose-500/15 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <StudyProvider>
      <StudioShell />
    </StudyProvider>
  );
}
