import { useMemo, useState } from 'react';
import { BookOpen, Search, Sigma, X } from 'lucide-react';
import { FORMULA_SHEETS, PARTS } from '../../curriculum';
import { MathText } from './MathText';

export interface FormulaSheetsViewProps {
  onSelectChapter: (chapterNumber: number) => void;
}

function extractChapterNumber(note?: string): number | null {
  if (!note) return null;
  const match = note.match(/Ch\.?\s*(\d+)/i);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isInteger(n) && n >= 1 && n <= 27 ? n : null;
}

export function FormulaSheetsView({ onSelectChapter }: FormulaSheetsViewProps) {
  const [activePart, setActivePart] = useState<number | 'all'>('all');
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSheets = useMemo(() => {
    return FORMULA_SHEETS.filter((sheet) =>
      activePart === 'all' ? true : sheet.partNumber === activePart,
    )
      .map((sheet) => {
        if (!normalizedQuery) return sheet;
        const formulas = sheet.formulas.filter((f) => {
          return (
            f.name.toLowerCase().includes(normalizedQuery) ||
            f.latex.toLowerCase().includes(normalizedQuery) ||
            (f.variables?.toLowerCase().includes(normalizedQuery) ?? false) ||
            (f.unit?.toLowerCase().includes(normalizedQuery) ?? false) ||
            (f.note?.toLowerCase().includes(normalizedQuery) ?? false)
          );
        });
        return { ...sheet, formulas };
      })
      .filter((sheet) => sheet.formulas.length > 0);
  }, [activePart, normalizedQuery]);

  const totalMatches = useMemo(
    () => filteredSheets.reduce((sum, s) => sum + s.formulas.length, 0),
    [filteredSheets],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
            <Sigma className="h-4 w-4" />
            John Bird 6th Ed. · Master Reference
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-primary">
            Official Formulae Sheets
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            All 4 textbook formulae sheets with KaTeX notation, symbol glossaries, SI units, and direct chapter links.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search formula, symbol, unit..."
            className="w-full rounded-xl border border-line-subtle bg-surface-elevated py-2 pl-9 pr-8 text-sm text-ink-primary placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-muted hover:text-ink-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Part Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActivePart('all')}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            activePart === 'all'
              ? 'bg-sky-600 text-white shadow-sm dark:bg-cyan-500 dark:text-slate-950'
              : 'border border-line-subtle bg-surface-panel text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
          }`}
        >
          All 4 Sheets
        </button>
        {FORMULA_SHEETS.map((sheet) => {
          const partMeta = PARTS.find((p) => p.number === sheet.partNumber);
          const active = activePart === sheet.partNumber;
          return (
            <button
              key={sheet.partNumber}
              type="button"
              onClick={() => setActivePart(sheet.partNumber)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-sky-600 text-white shadow-sm dark:bg-cyan-500 dark:text-slate-950'
                  : 'border border-line-subtle bg-surface-panel text-ink-secondary hover:bg-surface-hover hover:text-ink-primary'
              }`}
            >
              Part {sheet.partNumber}
              {partMeta ? ` · ${partMeta.title.split(' ')[0]}` : ''}
              <span className="ml-1.5 opacity-75">({sheet.formulas.length})</span>
            </button>
          );
        })}
        <span className="ml-auto font-mono text-xs text-ink-muted">
          {totalMatches} {totalMatches === 1 ? 'formula' : 'formulas'}
        </span>
      </div>

      {/* Sheets */}
      {filteredSheets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface-panel p-12 text-center">
          <p className="text-sm font-medium text-ink-secondary">
            No formulas match “{query}”.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActivePart('all');
            }}
            className="mt-3 rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-cyan-300"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredSheets.map((sheet) => (
            <section
              key={sheet.partNumber}
              className="overflow-hidden rounded-2xl border border-line-subtle bg-surface-panel shadow-sm"
            >
              <div className="border-b border-line-subtle bg-surface-elevated/60 px-5 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center rounded-md bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-700 dark:bg-cyan-500/15 dark:text-cyan-300">
                      Part {sheet.partNumber}
                    </span>
                    <h2 className="mt-1 text-base font-bold text-ink-primary">
                      {sheet.title}
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-ink-muted">
                    {sheet.formulas.length} entries
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2">
                {sheet.formulas.map((entry) => {
                  const chapterNum = extractChapterNumber(entry.note);
                  return (
                    <article
                      key={entry.id}
                      className="flex flex-col justify-between rounded-xl border border-line-subtle bg-surface-base/60 p-4 transition hover:border-sky-500/40 dark:hover:border-cyan-400/40"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink-primary">
                            {entry.name}
                          </h3>
                          {entry.unit && (
                            <span className="shrink-0 rounded-md border border-line-subtle bg-surface-panel px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              {entry.unit}
                            </span>
                          )}
                        </div>

                        <div className="my-3 overflow-x-auto rounded-lg border border-line-subtle/80 bg-surface-panel px-3 py-2.5 text-ink-primary">
                          <MathText text="" latex={entry.latex} displayMode />
                        </div>

                        {entry.variables && (
                          <div className="text-xs leading-relaxed text-ink-secondary">
                            <span className="font-semibold text-ink-muted">Where: </span>
                            <MathText text={entry.variables} />
                          </div>
                        )}
                      </div>

                      {(entry.note || chapterNum !== null) && (
                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-subtle/70 pt-2.5">
                          <div className="text-xs text-ink-muted">
                            {entry.note && <MathText text={entry.note} />}
                          </div>
                          {chapterNum !== null && (
                            <button
                              type="button"
                              onClick={() => onSelectChapter(chapterNum)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-500/20 dark:text-cyan-300"
                            >
                              <BookOpen className="h-3 w-3" />
                              Ch. {chapterNum}
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
