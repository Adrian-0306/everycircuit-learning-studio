/**
 * Pure SM-2 spaced-repetition scheduler for John Bird flashcards.
 */

export type Sm2Rating = 'again' | 'hard' | 'good' | 'easy';

export type CardMastery = 'new' | 'learning' | 'review' | 'mastered';

export interface CardReviewState {
  cardId: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  lastReviewedAt: number | null;
  dueAt: number;
}

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const MIN_EASE_FACTOR = 1.3;
const DEFAULT_EASE_FACTOR = 2.5;
const AGAIN_DELAY_MS = 10 * MS_PER_MINUTE;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Create a brand-new SM-2 review state for a flashcard.
 */
export function createInitialCardState(cardId: string): CardReviewState {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: DEFAULT_EASE_FACTOR,
    lapses: 0,
    lastReviewedAt: null,
    dueAt: 0,
  };
}

/**
 * Apply an SM-2 rating to a card state and return the updated immutable state.
 */
export function reviewCard(
  state: CardReviewState,
  rating: Sm2Rating,
  now: number = Date.now(),
): CardReviewState {
  let { repetitions, intervalDays, easeFactor, lapses } = state;
  let dueAt: number;

  if (rating === 'again') {
    repetitions = 0;
    intervalDays = 0;
    lapses += 1;
    easeFactor = Math.max(MIN_EASE_FACTOR, round2(easeFactor - 0.2));
    dueAt = now + AGAIN_DELAY_MS;
  } else if (rating === 'hard') {
    easeFactor = Math.max(MIN_EASE_FACTOR, round2(easeFactor - 0.15));
    if (repetitions === 0) {
      repetitions = 1;
      intervalDays = 0.5;
    } else if (repetitions === 1) {
      repetitions = 2;
      intervalDays = 3;
    } else {
      repetitions += 1;
      intervalDays = Math.max(1, Math.round(intervalDays * 1.2));
    }
    dueAt = now + intervalDays * MS_PER_DAY;
  } else if (rating === 'good') {
    if (repetitions === 0) {
      repetitions = 1;
      intervalDays = 1;
    } else if (repetitions === 1) {
      repetitions = 2;
      intervalDays = 6;
    } else {
      repetitions += 1;
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    }
    easeFactor = Math.max(MIN_EASE_FACTOR, round2(easeFactor));
    dueAt = now + intervalDays * MS_PER_DAY;
  } else {
    // easy
    easeFactor = Math.max(MIN_EASE_FACTOR, round2(easeFactor + 0.15));
    if (repetitions === 0) {
      repetitions = 1;
      intervalDays = 4;
    } else if (repetitions === 1) {
      repetitions = 2;
      intervalDays = 10;
    } else {
      repetitions += 1;
      intervalDays = Math.max(
        Math.round(intervalDays * state.easeFactor) + 1,
        Math.round(intervalDays * easeFactor * 1.3),
      );
    }
    dueAt = now + intervalDays * MS_PER_DAY;
  }

  return {
    cardId: state.cardId,
    repetitions,
    intervalDays,
    easeFactor,
    lapses,
    lastReviewedAt: now,
    dueAt,
  };
}

/**
 * Determine whether a flashcard is due for review.
 */
export function isCardDue(state: CardReviewState, now: number = Date.now()): boolean {
  if (state.lastReviewedAt === null) {
    return true;
  }
  return state.dueAt <= now;
}

/**
 * Classify mastery level of a flashcard from its SM-2 state.
 */
export function getCardMastery(state: CardReviewState): CardMastery {
  if (state.lastReviewedAt === null) {
    return 'new';
  }
  if (state.repetitions === 0 || state.intervalDays < 1) {
    return 'learning';
  }
  if (state.intervalDays >= 21 && state.repetitions >= 3) {
    return 'mastered';
  }
  return 'review';
}

/**
 * Format a compact human-readable interval label for SM-2 rating buttons.
 */
export function formatSm2Interval(intervalDays: number): string {
  if (intervalDays <= 0) {
    return '10m';
  }
  if (intervalDays < 1) {
    const hours = Math.round(intervalDays * 24);
    return `${hours}h`;
  }
  if (intervalDays < 30) {
    return `${Math.round(intervalDays)}d`;
  }
  if (intervalDays < 365) {
    const months = Math.round((intervalDays / 30) * 10) / 10;
    return `${months}mo`;
  }
  const years = Math.round((intervalDays / 365) * 10) / 10;
  return `${years}y`;
}

/**
 * Preview next interval labels for all 4 SM-2 ratings without mutating state.
 */
export function previewIntervals(
  state: CardReviewState,
  now: number = Date.now(),
): Record<Sm2Rating, string> {
  return {
    again: formatSm2Interval(reviewCard(state, 'again', now).intervalDays),
    hard: formatSm2Interval(reviewCard(state, 'hard', now).intervalDays),
    good: formatSm2Interval(reviewCard(state, 'good', now).intervalDays),
    easy: formatSm2Interval(reviewCard(state, 'easy', now).intervalDays),
  };
}
