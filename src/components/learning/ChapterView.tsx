import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FlaskConical,
  HelpCircle,
  Layers,
  Lightbulb,
  PlayCircle,
  Sparkles,
} from 'lucide-react';
import {
  getChapterByNumber,
  getLabsForChapter,
  getPresetCircuit,
  PARTS,
} from '../../curriculum';
import type { Chapter } from '../../curriculum/types';
import { useStudyStore } from '../../store';
import { VisualizerRenderer } from '../visualizers';
import { FlashcardDeck } from './FlashcardDeck';
import { MathText } from './MathText';
import { QuizRunner } from './QuizRunner';

export interface ChapterViewProps {
  chapter: Chapter;
  onSelectChapter: (chapterNumber: number) => void;
  onOpenLab: (labId: string) => void;
  onOpenPresetInSandbox: (presetId: string) => void;
  onBackToCourse: () => void;
}

type ChapterTab = 'lesson' | 'flashcards' | 'quiz' | 'lab';

export function ChapterView({
  chapter,
  onSelectChapter,
  onOpenLab,
  onOpenPresetInSandbox,
  onBackToCourse,
}: ChapterViewProps) {
  const { completedLessons, markLessonComplete, quizScores, recordQuizScore, completedLabs } =
    useStudyStore();

  const [tab, setTab] = useState<ChapterTab>('lesson');
  const [openExamples, setOpenExamples] = useState<Record<string, boolean>>(() => {
    const first = chapter.workedExamples[0]?.id;
    return first ? { [first]: true } : {};
  });

  const isCompleted = completedLessons.includes(chapter.number);
  const partMeta = PARTS.find((p) => p.number === chapter.partNumber);
  const linkedLabs = useMemo(() => getLabsForChapter(chapter.number), [chapter.number]);
  const prevChapter = getChapterByNumber(chapter.number - 1);
  const nextChapter = getChapterByNumber(chapter.number + 1);
  const quizRecord = quizScores[chapter.number];

  const toggleExample = (id: string) => {
    setOpenExamples((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const validPresetIds = useMemo(() => {
    return chapter.presetIds.filter((pid) => {
      try {
        getPresetCircuit(pid);
        return true;
      } catch {
        return false;
      }
    });
  }, [chapter.presetIds]);

  const TABS: Array<{ id: ChapterTab; label: string; icon: typeof BookOpen; badge?: string }> = [
    { id: 'lesson', label: 'Lesson & Examples', icon: BookOpen },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: Layers,
      badge: `${chapter.flashcards.length}`,
    },
    {
      id: 'quiz',
      label: 'Chapter Quiz',
      icon: HelpCircle,
      badge: quizRecord ? `${Math.round(quizRecord.bestPercent)}%` : `${chapter.quiz.length}`,
    },
    ...(linkedLabs.length > 0
      ? [
          {
            id: 'lab' as const,
            label: linkedLabs.length > 1 ? `Interactive Labs (${linkedLabs.length})` : 'Interactive Lab',
            icon: FlaskConical,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      {/* Header Card */}
      <div className="rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackToCourse}
              className="inline-flex items-center gap-1 rounded-lg border border-line-subtle bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Course
            </button>
            <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-700 dark:bg-cyan-500/15 dark:text-cyan-300">
              Part {chapter.partNumber} · {partMeta?.title ?? ''}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-ink-muted">
              <Clock className="h-3.5 w-3.5" />
              ~{chapter.estimatedMinutes} min
            </span>
          </div>

          <button
            type="button"
            onClick={() => markLessonComplete(chapter.number, !isCompleted)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
              isCompleted
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'border-line-subtle bg-surface-elevated text-ink-secondary hover:border-emerald-500/40 hover:text-emerald-600'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {isCompleted ? 'Completed' : 'Mark Complete'}
          </button>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          <span className="mr-2 font-mono text-sky-600 dark:text-cyan-400">
            Ch. {chapter.number}
          </span>
          {chapter.title}
        </h1>
        {chapter.subtitle && (
          <p className="mt-1 text-sm font-medium text-ink-muted">{chapter.subtitle}</p>
        )}
        <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
          <MathText text={chapter.summary} />
        </p>

        {/* Objectives */}
        {chapter.learningObjectives.length > 0 && (
          <div className="mt-4 rounded-xl border border-line-subtle bg-surface-base/60 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Learning Objectives
            </div>
            <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-ink-secondary sm:grid-cols-2">
              {chapter.learningObjectives.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500 dark:bg-cyan-400" />
                  <span>
                    <MathText text={obj} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Quick Preset Launchers */}
        {validPresetIds.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Open Circuit Preset:
            </span>
            {validPresetIds.map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => onOpenPresetInSandbox(pid)}
                className="inline-flex items-center gap-1 rounded-lg border border-line-subtle bg-surface-elevated px-2.5 py-1 font-mono text-[11px] font-medium text-ink-primary transition hover:border-sky-500/40 hover:bg-accent-soft"
              >
                <PlayCircle className="h-3 w-3 text-sky-600 dark:text-cyan-400" />
                {pid.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chapter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line-subtle pb-3">
        {TABS.map(({ id, label, icon: Icon, badge }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-sky-600 text-white shadow-sm dark:bg-cyan-500 dark:text-slate-950'
                  : 'border border-line-subtle bg-surface-panel text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {badge && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                    active
                      ? 'bg-black/15 text-white dark:text-slate-950'
                      : 'bg-surface-elevated text-ink-muted'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: LESSON & EXAMPLES */}
      {tab === 'lesson' && (
        <div className="space-y-5">
          {/* Interactive Visualizer (when chapter has one) */}
          {chapter.visualizerId && (
            <section className="rounded-2xl border border-violet-500/30 bg-surface-panel p-4 shadow-sm sm:p-5">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                <Sparkles className="h-4 w-4" />
                Interactive Physics Explorer
              </div>
              <VisualizerRenderer id={chapter.visualizerId} />
            </section>
          )}

          {/* Lesson Sections */}
          {chapter.sections.map((section) => (
            <section
              key={section.id}
              className="rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm"
            >
              <h2 className="text-lg font-bold text-ink-primary">{section.title}</h2>
              <div className="mt-3 text-sm leading-7 text-ink-secondary">
                <MathText text={section.body} block />
              </div>

              {section.visualizerId && section.visualizerId !== chapter.visualizerId && (
                <div className="mt-4 rounded-xl border border-line-subtle bg-surface-base p-3">
                  <VisualizerRenderer id={section.visualizerId} />
                </div>
              )}

              {section.formulas && section.formulas.length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {section.formulas.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl border border-line-subtle bg-surface-base/70 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-ink-primary">{f.name}</span>
                        {f.unit && (
                          <span className="rounded bg-surface-panel px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-300">
                            {f.unit}
                          </span>
                        )}
                      </div>
                      <div className="my-2 overflow-x-auto text-ink-primary">
                        <MathText text="" latex={f.latex} displayMode />
                      </div>
                      {f.variables && (
                        <div className="text-[11px] text-ink-muted">
                          <MathText text={f.variables} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {section.callout && (
                <div
                  className={`mt-4 flex items-start gap-3 rounded-xl border p-3.5 text-xs leading-relaxed ${
                    section.callout.kind === 'warning'
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                      : section.callout.kind === 'tip'
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                        : 'border-sky-500/35 bg-sky-500/10 text-sky-900 dark:border-cyan-400/35 dark:bg-cyan-500/10 dark:text-cyan-100'
                  }`}
                >
                  {section.callout.kind === 'warning' ? (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <div>
                    <div className="font-bold">{section.callout.title}</div>
                    <div className="mt-1">
                      <MathText text={section.callout.content} block />
                    </div>
                  </div>
                </div>
              )}

              {section.keyTakeaways && section.keyTakeaways.length > 0 && (
                <div className="mt-4 rounded-xl border border-line-subtle bg-surface-elevated/50 p-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    Key Takeaways
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs text-ink-secondary">
                    {section.keyTakeaways.map((kt, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>
                          <MathText text={kt} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          ))}

          {/* Worked Examples */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-ink-muted">
              Worked Examples ({chapter.workedExamples.length})
            </h2>
            {chapter.workedExamples.map((ex, idx) => {
              const isOpen = Boolean(openExamples[ex.id]);
              return (
                <div
                  key={ex.id}
                  className="overflow-hidden rounded-2xl border border-line-subtle bg-surface-panel shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => toggleExample(ex.id)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-surface-hover/50"
                  >
                    <div className="flex items-center gap-2.5">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 text-ink-muted" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-ink-muted" />
                      )}
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        Ex {chapter.number}.{idx + 1}
                      </span>
                      <span className="text-sm font-bold text-ink-primary">{ex.title}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="space-y-3 border-t border-line-subtle px-5 py-4">
                      <div className="text-sm font-medium text-ink-primary">
                        <MathText text={ex.problem} block />
                      </div>
                      {ex.given && ex.given.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {ex.given.map((g, gi) => (
                            <span
                              key={gi}
                              className="rounded-lg border border-line-subtle bg-surface-elevated px-2.5 py-1 text-xs text-ink-secondary"
                            >
                              <MathText text={g} />
                            </span>
                          ))}
                        </div>
                      )}
                      <ol className="space-y-2 border-l-2 border-sky-500/30 pl-4 text-xs leading-relaxed text-ink-secondary dark:border-cyan-400/30">
                        {ex.steps.map((step, si) => (
                          <li key={si}>
                            <MathText text={step} block />
                          </li>
                        ))}
                      </ol>
                      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                        Answer: <MathText text={ex.answer} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* TAB: FLASHCARDS */}
      {tab === 'flashcards' && (
        <FlashcardDeck chapterNumber={chapter.number} embedded />
      )}

      {/* TAB: QUIZ */}
      {tab === 'quiz' && (
        <QuizRunner
          title={`Chapter ${chapter.number} Quiz`}
          subtitle={chapter.title}
          questions={chapter.quiz}
          embedded
          onComplete={(percent) => {
            recordQuizScore(chapter.number, percent);
          }}
        />
      )}

      {/* TAB: INTERACTIVE LAB */}
      {tab === 'lab' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {linkedLabs.map((lab) => {
            const doneModes = completedLabs[lab.id] ?? [];
            return (
              <div
                key={lab.id}
                className="flex flex-col justify-between rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm transition hover:border-sky-500/40 dark:hover:border-cyan-400/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                      {lab.practicalCode ? `Practical ${lab.practicalCode}` : `Ch. ${lab.chapterNumber} Lab`}
                    </span>
                    <span className="font-mono text-xs text-ink-muted">
                      ~{lab.estimatedMinutes} min
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-ink-primary">{lab.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{lab.subtitle}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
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
                </div>
                <button
                  type="button"
                  onClick={() => onOpenLab(lab.id)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Launch Split-Screen Lab
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Prev / Next Chapter Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-4">
        {prevChapter ? (
          <button
            type="button"
            onClick={() => {
              setTab('lesson');
              onSelectChapter(prevChapter.number);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-line-subtle bg-surface-panel px-4 py-2.5 text-left text-xs font-semibold text-ink-primary transition hover:bg-surface-hover"
          >
            <ArrowLeft className="h-4 w-4 shrink-0 text-ink-muted" />
            <div>
              <div className="text-[10px] uppercase text-ink-muted">Previous</div>
              <div>
                Ch. {prevChapter.number}: {prevChapter.title}
              </div>
            </div>
          </button>
        ) : (
          <div />
        )}
        {nextChapter && (
          <button
            type="button"
            onClick={() => {
              setTab('lesson');
              onSelectChapter(nextChapter.number);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-line-subtle bg-surface-panel px-4 py-2.5 text-right text-xs font-semibold text-ink-primary transition hover:bg-surface-hover"
          >
            <div>
              <div className="text-[10px] uppercase text-ink-muted">Next</div>
              <div>
                Ch. {nextChapter.number}: {nextChapter.title}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted" />
          </button>
        )}
      </div>
    </div>
  );
}
