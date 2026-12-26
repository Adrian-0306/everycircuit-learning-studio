import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FlaskConical,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ALL_LABS,
  CHAPTERS,
  PARTS,
  REVISION_TESTS,
} from '../../curriculum';
import { useStudyStore } from '../../store';

export interface CourseBrowserProps {
  selectedChapterNumber: number | null;
  onSelectChapter: (chapterNumber: number) => void;
  onSelectRevisionTest: (testId: string) => void;
  onOpenLab: (labId: string) => void;
  compact?: boolean;
}

export function CourseBrowser({
  selectedChapterNumber,
  onSelectChapter,
  onSelectRevisionTest,
  onOpenLab,
  compact = false,
}: CourseBrowserProps) {
  const { completedLessons, quizScores, revisionTestScores, completedLabs } =
    useStudyStore();

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'labs' | 'incomplete'>('all');
  const [expandedParts, setExpandedParts] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
    5: true,
  });

  const labCountByChapter = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const lab of ALL_LABS) {
      const list = map.get(lab.chapterNumber) ?? [];
      list.push(lab.id);
      map.set(lab.chapterNumber, list);
    }
    return map;
  }, []);

  const normalizedQuery = query.trim().toLowerCase();

  const togglePart = (partNum: number) => {
    setExpandedParts((prev) => ({ ...prev, [partNum]: !prev[partNum] }));
  };

  const partGroups = useMemo(() => {
    return PARTS.map((part) => {
      const partChapters = CHAPTERS.filter((ch) => ch.partNumber === part.number);
      const filteredChapters = partChapters.filter((ch) => {
        const hasLab = (ch.labIds?.length ?? 0) > 0 || (labCountByChapter.get(ch.number)?.length ?? 0) > 0;
        const done = completedLessons.includes(ch.number);
        if (filterMode === 'labs' && !hasLab) return false;
        if (filterMode === 'incomplete' && done) return false;
        if (!normalizedQuery) return true;
        return (
          ch.title.toLowerCase().includes(normalizedQuery) ||
          (ch.subtitle?.toLowerCase().includes(normalizedQuery) ?? false) ||
          ch.summary.toLowerCase().includes(normalizedQuery) ||
          `chapter ${ch.number}`.includes(normalizedQuery) ||
          `ch ${ch.number}`.includes(normalizedQuery)
        );
      });

      const partTests = REVISION_TESTS.filter((t) => {
        if (t.partNumber !== part.number) return false;
        if (filterMode === 'labs') return false;
        if (filterMode === 'incomplete' && revisionTestScores[t.id]) return false;
        if (!normalizedQuery) return true;
        return (
          t.title.toLowerCase().includes(normalizedQuery) ||
          t.description.toLowerCase().includes(normalizedQuery)
        );
      });

      const completedCount = partChapters.filter((c) =>
        completedLessons.includes(c.number),
      ).length;

      return {
        part,
        totalChapters: partChapters.length,
        completedCount,
        chapters: filteredChapters,
        tests: partTests,
      };
    }).filter((g) => g.chapters.length > 0 || g.tests.length > 0);
  }, [completedLessons, filterMode, labCountByChapter, normalizedQuery, revisionTestScores]);

  return (
    <div className={compact ? 'space-y-3' : 'mx-auto max-w-6xl space-y-5 p-4 sm:p-6'}>
      {/* Header */}
      {!compact && (
        <div className="flex flex-col gap-4 rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
              Electrical &amp; Electronic Principles &amp; Technology · 6th Ed.
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-primary">
              Complete 27-Chapter Syllabus
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              {completedLessons.length} of {CHAPTERS.length} chapters completed ·{' '}
              {Object.keys(revisionTestScores).length} of {REVISION_TESTS.length} revision tests attempted.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search chapters or tests..."
                className="w-full rounded-xl border border-line-subtle bg-surface-elevated py-2 pl-9 pr-8 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex rounded-xl border border-line-subtle bg-surface-elevated p-0.5 text-xs">
              {(
                [
                  ['all', 'All'],
                  ['labs', 'Has Lab'],
                  ['incomplete', 'Remaining'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilterMode(id)}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    filterMode === id
                      ? 'bg-surface-panel text-ink-primary shadow-sm'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {compact && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter chapters..."
            className="w-full rounded-lg border border-line-subtle bg-surface-elevated py-1.5 pl-8 pr-7 text-xs text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Parts Accordion */}
      <div className={compact ? 'space-y-2' : 'space-y-4'}>
        {partGroups.map(({ part, totalChapters, completedCount, chapters, tests }) => {
          const isOpen = normalizedQuery.length > 0 || expandedParts[part.number];
          const pct = totalChapters > 0 ? Math.round((completedCount / totalChapters) * 100) : 0;

          return (
            <div
              key={part.number}
              className="overflow-hidden rounded-2xl border border-line-subtle bg-surface-panel shadow-sm"
            >
              <button
                type="button"
                onClick={() => togglePart(part.number)}
                className="flex w-full items-center justify-between gap-3 bg-surface-elevated/50 px-4 py-3 text-left transition hover:bg-surface-hover/70"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
                  )}
                  <span className="shrink-0 rounded-md bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                    PART {part.number}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-ink-primary">
                      {part.title}
                    </div>
                    {!compact && (
                      <div className="truncate text-xs text-ink-muted">{part.subtitle}</div>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  {!compact && (
                    <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-surface-hover sm:block">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                  <span className="font-mono text-xs font-medium text-ink-secondary">
                    {completedCount}/{totalChapters}
                  </span>
                </div>
              </button>

              {isOpen && (
                <div className="divide-y divide-line-subtle/70">
                  {chapters.map((ch) => {
                    const isDone = completedLessons.includes(ch.number);
                    const isSelected = selectedChapterNumber === ch.number;
                    const score = quizScores[ch.number];
                    const linkedLabs = ch.labIds?.length
                      ? ch.labIds
                      : labCountByChapter.get(ch.number) ?? [];
                    const hasLab = linkedLabs.length > 0;
                    const firstLabCompleted =
                      hasLab && (completedLabs[linkedLabs[0]]?.length ?? 0) > 0;

                    return (
                      <div
                        key={ch.number}
                        className={`flex items-center justify-between gap-3 px-4 transition ${
                          compact ? 'py-2' : 'py-3'
                        } ${
                          isSelected
                            ? 'bg-accent-soft/80'
                            : 'hover:bg-surface-hover/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectChapter(ch.number)}
                          className="flex min-w-0 flex-1 items-start gap-3 text-left"
                        >
                          <div className="mt-0.5 shrink-0">
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <span className="flex h-4 w-4 items-center justify-center rounded-full border border-line-strong font-mono text-[9px] text-ink-muted">
                                {ch.number}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-ink-muted">
                                Ch. {ch.number}
                              </span>
                              <span
                                className={`truncate text-sm font-semibold ${
                                  isSelected ? 'text-sky-700 dark:text-cyan-300' : 'text-ink-primary'
                                }`}
                              >
                                {ch.title}
                              </span>
                              {ch.visualizerId && (
                                <span
                                  title="Includes interactive visualizer"
                                  className="inline-flex items-center gap-1 rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300"
                                >
                                  <Sparkles className="h-2.5 w-2.5" />
                                  Sim Tool
                                </span>
                              )}
                            </div>
                            {!compact && (
                              <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                                {ch.summary}
                              </p>
                            )}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-2">
                          {!compact && score && (
                            <span
                              className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                                score.bestPercent >= 70
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {Math.round(score.bestPercent)}%
                            </span>
                          )}
                          {hasLab && (
                            <button
                              type="button"
                              onClick={() => onOpenLab(linkedLabs[0])}
                              title={`Open interactive lab for Ch. ${ch.number}`}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                firstLabCompleted
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  : 'border-sky-500/30 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500/20'
                              }`}
                            >
                              <FlaskConical className="h-3 w-3" />
                              {!compact && <span>{linkedLabs.length > 1 ? `${linkedLabs.length} Labs` : 'Lab'}</span>}
                            </button>
                          )}
                          {!compact && (
                            <span className="hidden items-center gap-1 font-mono text-[11px] text-ink-muted md:inline-flex">
                              <Clock className="h-3 w-3" />
                              {ch.estimatedMinutes}m
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Revision Tests in this Part */}
                  {tests.map((test) => {
                    const rec = revisionTestScores[test.id];
                    return (
                      <div
                        key={test.id}
                        className={`flex items-center justify-between gap-3 bg-amber-500/5 px-4 transition hover:bg-amber-500/10 ${
                          compact ? 'py-2' : 'py-2.5'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectRevisionTest(test.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <ClipboardCheck className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-amber-800 dark:text-amber-300">
                              {test.title}
                            </div>
                            {!compact && (
                              <div className="truncate text-[11px] text-ink-muted">
                                {test.questions.length} questions · {test.timeLimitMinutes} min target
                              </div>
                            )}
                          </div>
                        </button>
                        {rec ? (
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            Best {Math.round(rec.bestPercent)}%
                          </span>
                        ) : (
                          <span className="rounded-md border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Test
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {partGroups.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface-panel p-10 text-center text-sm text-ink-muted">
            No chapters match your current search/filter.
          </div>
        )}
      </div>
    </div>
  );
}
