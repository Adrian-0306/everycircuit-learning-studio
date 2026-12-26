import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Layers,
  RotateCw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  ALL_FLASHCARDS,
  PARTS,
  type TaggedFlashcard,
} from '../../curriculum';
import {
  createInitialCardState,
  getCardMastery,
  isCardDue,
  previewIntervals,
  useStudyStore,
  type CardMastery,
  type Sm2Rating,
} from '../../store';
import { MathText } from './MathText';

export interface FlashcardDeckProps {
  /** Optional chapter scope. If omitted, uses partNumber or global due queue. */
  chapterNumber?: number;
  /** Optional part scope (1–5). */
  partNumber?: number;
  /** If true, start with only due SM-2 cards. */
  dueOnlyDefault?: boolean;
  /** Optional title override. */
  title?: string;
  /** Hide scope selector bar when embedded inside a chapter tab. */
  embedded?: boolean;
}

const MASTERY_STYLES: Record<CardMastery, string> = {
  new: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/25',
  learning: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  review: 'bg-sky-500/15 text-sky-700 dark:text-cyan-300 border-sky-500/30',
  mastered: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
};

const RATING_META: Array<{
  rating: Sm2Rating;
  keyNum: string;
  label: string;
  style: string;
}> = [
  {
    rating: 'again',
    keyNum: '1',
    label: 'Again',
    style:
      'border-rose-500/40 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300',
  },
  {
    rating: 'hard',
    keyNum: '2',
    label: 'Hard',
    style:
      'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300',
  },
  {
    rating: 'good',
    keyNum: '3',
    label: 'Good',
    style:
      'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300',
  },
  {
    rating: 'easy',
    keyNum: '4',
    label: 'Easy',
    style:
      'border-sky-500/40 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 dark:border-cyan-400/40 dark:bg-cyan-500/10 dark:text-cyan-300',
  },
];

export function FlashcardDeck({
  chapterNumber,
  partNumber,
  dueOnlyDefault = false,
  title,
  embedded = false,
}: FlashcardDeckProps) {
  const { flashcards: reviewMap, reviewFlashcard } = useStudyStore();

  const [scope, setScope] = useState<'due' | 'all' | number>(() => {
    if (chapterNumber !== undefined) return 'all';
    if (partNumber !== undefined) return partNumber;
    return dueOnlyDefault ? 'due' : 'due';
  });
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [againCount, setAgainCount] = useState(0);
  const [sessionSeed, setSessionSeed] = useState(0);
  const [shuffled, setShuffled] = useState(false);

  const poolCards: TaggedFlashcard[] = useMemo(() => {
    if (chapterNumber !== undefined) {
      return ALL_FLASHCARDS.filter((c) => c.chapterNumber === chapterNumber);
    }
    if (scope === 'due') {
      const now = Date.now();
      return ALL_FLASHCARDS.filter((c) => {
        const st = reviewMap[c.id] ?? createInitialCardState(c.id);
        return isCardDue(st, now);
      });
    }
    if (scope === 'all') {
      return ALL_FLASHCARDS;
    }
    return ALL_FLASHCARDS.filter((c) => c.partNumber === scope);
  }, [chapterNumber, scope, sessionSeed]);

  // Freeze queue IDs at session start / scope change so rating doesn't shift indices unexpectedly
  useEffect(() => {
    const ids = poolCards.map((c) => c.id);
    if (shuffled) {
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
    }
    setQueueIds(ids);
    setCurrentIndex(0);
    setFlipped(false);
    setReviewedCount(0);
    setAgainCount(0);
  }, [chapterNumber, scope, sessionSeed, shuffled]);

  const cardById = useMemo(
    () => new Map<string, TaggedFlashcard>(ALL_FLASHCARDS.map((c) => [c.id, c])),
    [],
  );

  const activeCard = queueIds[currentIndex] ? cardById.get(queueIds[currentIndex]) : undefined;
  const activeState = activeCard
    ? reviewMap[activeCard.id] ?? createInitialCardState(activeCard.id)
    : null;
  const intervals = activeState ? previewIntervals(activeState) : null;
  const mastery: CardMastery = activeState ? getCardMastery(activeState) : 'new';

  const handleRate = useCallback(
    (rating: Sm2Rating) => {
      if (!activeCard) return;
      reviewFlashcard(activeCard.id, rating);
      setReviewedCount((n) => n + 1);
      if (rating === 'again') {
        setAgainCount((n) => n + 1);
        // Re-queue card at end of current session for immediate reinforcement
        setQueueIds((prev) => [...prev, activeCard.id]);
      }
      setFlipped(false);
      setCurrentIndex((i) => i + 1);
    },
    [activeCard, reviewFlashcard],
  );

  // Keyboard shortcuts: Space to flip, 1-4 to rate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!activeCard) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        const map: Record<string, Sm2Rating> = {
          '1': 'again',
          '2': 'hard',
          '3': 'good',
          '4': 'easy',
        };
        handleRate(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCard, flipped, handleRate]);

  const totalDue = useMemo(() => {
    const now = Date.now();
    return ALL_FLASHCARDS.filter((c) => {
      const st = reviewMap[c.id] ?? createInitialCardState(c.id);
      return isCardDue(st, now);
    }).length;
  }, [reviewMap]);

  const masteredCount = useMemo(() => {
    const list =
      chapterNumber !== undefined
        ? ALL_FLASHCARDS.filter((c) => c.chapterNumber === chapterNumber)
        : ALL_FLASHCARDS;
    return list.filter((c) => {
      const st = reviewMap[c.id];
      return st ? getCardMastery(st) === 'mastered' : false;
    }).length;
  }, [chapterNumber, reviewMap]);

  const remaining = Math.max(0, queueIds.length - currentIndex);
  const progressPct =
    queueIds.length > 0 ? Math.min(100, Math.round((currentIndex / queueIds.length) * 100)) : 100;

  return (
    <div className={embedded ? 'space-y-4' : 'mx-auto max-w-4xl space-y-5 p-4 sm:p-6'}>
      {/* Header & Scope controls */}
      {!embedded && (
        <div className="rounded-2xl border border-line-subtle bg-surface-panel p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
                <Layers className="h-4 w-4" />
                SM-2 Spaced Repetition
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink-primary">
                {title ?? 'Flashcard Review Studio'}
              </h1>
              <p className="mt-1 text-sm text-ink-secondary">
                {totalDue} due now · {masteredCount} mastered out of {ALL_FLASHCARDS.length} total cards.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShuffled((s) => !s)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  shuffled
                    ? 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:border-cyan-400/40 dark:bg-cyan-500/15 dark:text-cyan-300'
                    : 'border-line-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
              </button>
              <button
                type="button"
                onClick={() => setSessionSeed((s) => s + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line-subtle bg-surface-elevated px-3 py-2 text-xs font-semibold text-ink-secondary transition hover:bg-surface-hover hover:text-ink-primary"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Restart
              </button>
            </div>
          </div>

          {chapterNumber === undefined && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setScope('due')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  scope === 'due'
                    ? 'bg-sky-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'border border-line-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
                }`}
              >
                Due Today ({totalDue})
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  scope === 'all'
                    ? 'bg-sky-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'border border-line-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
                }`}
              >
                All Cards ({ALL_FLASHCARDS.length})
              </button>
              {PARTS.map((p) => {
                const count = ALL_FLASHCARDS.filter((c) => c.partNumber === p.number).length;
                return (
                  <button
                    key={p.number}
                    type="button"
                    onClick={() => setScope(p.number)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      scope === p.number
                        ? 'bg-sky-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                        : 'border border-line-subtle bg-surface-elevated text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    Part {p.number} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Progress Bar */}
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-elevated">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300 dark:from-cyan-400 dark:to-emerald-400"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="font-mono text-xs font-semibold text-ink-secondary">
          {remaining} left
        </span>
        {embedded && (
          <button
            type="button"
            onClick={() => setSessionSeed((s) => s + 1)}
            className="rounded-lg border border-line-subtle bg-surface-panel px-2.5 py-1 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary"
          >
            Restart
          </button>
        )}
      </div>

      {/* Card or Completion Screen */}
      {!activeCard ? (
        <div className="rounded-2xl border border-emerald-500/30 bg-surface-panel p-10 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-ink-primary">
            {queueIds.length === 0 ? 'All caught up!' : 'Session complete!'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
            {queueIds.length === 0
              ? 'No flashcards are currently due in this deck. Switch to All Cards or a Part deck to practice ahead.'
              : `You completed ${reviewedCount} review${reviewedCount === 1 ? '' : 's'} with ${againCount} re-queued card${againCount === 1 ? '' : 's'}. SM-2 intervals are saved automatically.`}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {!embedded && scope === 'due' && (
              <button
                type="button"
                onClick={() => setScope('all')}
                className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950"
              >
                Practice All Cards
              </button>
            )}
            <button
              type="button"
              onClick={() => setSessionSeed((s) => s + 1)}
              className="rounded-xl border border-line-subtle bg-surface-elevated px-4 py-2 text-sm font-semibold text-ink-primary hover:bg-surface-hover"
            >
              Review Again
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Interactive 3D-feel flip card */}
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="group block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            style={{ perspective: '1200px' }}
          >
            <div
              className={`relative min-h-[260px] w-full rounded-2xl border p-6 shadow-md transition-all duration-300 sm:min-h-[300px] sm:p-8 ${
                flipped
                  ? 'border-emerald-500/40 bg-surface-panel'
                  : 'border-line-subtle bg-surface-panel hover:border-sky-500/40 dark:hover:border-cyan-400/40'
              }`}
            >
              {/* Meta chips */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                    Part {activeCard.partNumber} · Ch. {activeCard.chapterNumber}
                  </span>
                  {activeCard.category && (
                    <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold capitalize text-violet-700 dark:text-violet-300">
                      {activeCard.category}
                    </span>
                  )}
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${MASTERY_STYLES[mastery]}`}
                  >
                    {mastery}
                  </span>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  {flipped ? 'Answer' : 'Question'}
                </span>
              </div>

              {/* Card Body */}
              <div className="mt-6 flex min-h-[150px] flex-col items-center justify-center text-center">
                {!flipped ? (
                  <div className="max-w-2xl text-lg font-semibold leading-relaxed text-ink-primary sm:text-xl">
                    <MathText text={activeCard.front} block />
                  </div>
                ) : (
                  <div className="max-w-2xl space-y-4">
                    <div className="text-xs font-medium text-ink-muted">
                      <MathText text={activeCard.front} />
                    </div>
                    <div className="h-px w-full bg-line-subtle" />
                    <div className="text-base leading-relaxed text-ink-primary sm:text-lg">
                      <MathText text={activeCard.back} block />
                    </div>
                  </div>
                )}
              </div>

              {/* Footer hint */}
              <div className="mt-6 flex items-center justify-between text-xs text-ink-muted">
                <span>
                  {activeState && activeState.repetitions > 0
                    ? `Reps: ${activeState.repetitions} · EF ${activeState.easeFactor.toFixed(2)}`
                    : 'New card'}
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Sparkles className="h-3.5 w-3.5" />
                  {flipped ? 'Rate recall below (keys 1–4)' : 'Click or press Space to reveal answer'}
                </span>
              </div>
            </div>
          </button>

          {/* Rating Controls */}
          {!flipped ? (
            <button
              type="button"
              onClick={() => setFlipped(true)}
              className="w-full rounded-xl bg-sky-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-sky-500 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
            >
              Show Answer <span className="ml-2 rounded bg-black/15 px-1.5 py-0.5 font-mono text-[11px]">Space</span>
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {RATING_META.map(({ rating, keyNum, label, style }) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => handleRate(rating)}
                  className={`flex flex-col items-center justify-center rounded-xl border px-3 py-3 text-center transition ${style}`}
                >
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <span className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/10">
                      {keyNum}
                    </span>
                    {label}
                  </div>
                  <span className="mt-1 font-mono text-[11px] opacity-85">
                    {intervals?.[rating]}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
