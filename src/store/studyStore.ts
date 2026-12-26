import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { LabMode } from '../curriculum/types';
import type { CircuitDocument } from '../engine/types';
import {
  createInitialCardState,
  reviewCard,
  type CardReviewState,
  type Sm2Rating,
} from './sm2';

export const STUDY_STORAGE_KEY = 'everycircuit_john_bird_studio_v1';

export type StudyTheme = 'dark' | 'light';
export type FlowMode = 'conventional' | 'electron';

export interface ScoreRecord {
  bestPercent: number;
  attempts: number;
  lastDate: string;
}

export interface StudyState {
  theme: StudyTheme;
  flowMode: FlowMode;
  completedLessons: number[];
  quizScores: Record<number, ScoreRecord>;
  revisionTestScores: Record<string, ScoreRecord>;
  flashcards: Record<string, CardReviewState>;
  completedLabs: Record<string, LabMode[]>;
  customCircuits: CircuitDocument[];
}

export interface StudyContextValue extends StudyState {
  setTheme: (theme: StudyTheme) => void;
  toggleTheme: () => void;
  setFlowMode: (mode: FlowMode) => void;
  markLessonComplete: (chapterNumber: number, completed?: boolean) => void;
  recordQuizScore: (chapterNumber: number, percent: number) => void;
  recordRevisionTestScore: (testId: string, percent: number) => void;
  reviewFlashcard: (cardId: string, rating: Sm2Rating) => void;
  markLabModeComplete: (labId: string, mode: LabMode) => void;
  saveCustomCircuit: (doc: CircuitDocument) => void;
  deleteCustomCircuit: (id: string) => void;
  exportProgressJson: () => string;
  importProgressJson: (json: string) => { ok: boolean; message: string };
  resetProgress: () => void;
}

function createDefaultState(): StudyState {
  return {
    theme: 'dark',
    flowMode: 'conventional',
    completedLessons: [],
    quizScores: {},
    revisionTestScores: {},
    flashcards: {},
    completedLabs: {},
    customCircuits: [],
  };
}

function sanitizeState(raw: unknown): StudyState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  if (obj.theme === 'dark' || obj.theme === 'light') {
    base.theme = obj.theme;
  }
  if (obj.flowMode === 'conventional' || obj.flowMode === 'electron') {
    base.flowMode = obj.flowMode;
  }
  if (Array.isArray(obj.completedLessons)) {
    base.completedLessons = Array.from(
      new Set(
        obj.completedLessons.filter(
          (n): n is number => typeof n === 'number' && Number.isFinite(n),
        ),
      ),
    ).sort((a, b) => a - b);
  }
  if (obj.quizScores && typeof obj.quizScores === 'object' && !Array.isArray(obj.quizScores)) {
    const out: Record<number, ScoreRecord> = {};
    for (const [k, v] of Object.entries(obj.quizScores as Record<string, unknown>)) {
      const ch = Number(k);
      if (Number.isFinite(ch) && v && typeof v === 'object') {
        const rec = v as Partial<ScoreRecord>;
        out[ch] = {
          bestPercent: typeof rec.bestPercent === 'number' ? rec.bestPercent : 0,
          attempts: typeof rec.attempts === 'number' ? rec.attempts : 0,
          lastDate: typeof rec.lastDate === 'string' ? rec.lastDate : new Date().toISOString(),
        };
      }
    }
    base.quizScores = out;
  }
  if (
    obj.revisionTestScores &&
    typeof obj.revisionTestScores === 'object' &&
    !Array.isArray(obj.revisionTestScores)
  ) {
    const out: Record<string, ScoreRecord> = {};
    for (const [k, v] of Object.entries(obj.revisionTestScores as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        const rec = v as Partial<ScoreRecord>;
        out[k] = {
          bestPercent: typeof rec.bestPercent === 'number' ? rec.bestPercent : 0,
          attempts: typeof rec.attempts === 'number' ? rec.attempts : 0,
          lastDate: typeof rec.lastDate === 'string' ? rec.lastDate : new Date().toISOString(),
        };
      }
    }
    base.revisionTestScores = out;
  }
  if (obj.flashcards && typeof obj.flashcards === 'object' && !Array.isArray(obj.flashcards)) {
    const out: Record<string, CardReviewState> = {};
    for (const [k, v] of Object.entries(obj.flashcards as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        const card = v as Partial<CardReviewState>;
        out[k] = {
          cardId: typeof card.cardId === 'string' ? card.cardId : k,
          repetitions: typeof card.repetitions === 'number' ? card.repetitions : 0,
          intervalDays: typeof card.intervalDays === 'number' ? card.intervalDays : 0,
          easeFactor: typeof card.easeFactor === 'number' ? Math.max(1.3, card.easeFactor) : 2.5,
          lapses: typeof card.lapses === 'number' ? card.lapses : 0,
          lastReviewedAt: typeof card.lastReviewedAt === 'number' ? card.lastReviewedAt : null,
          dueAt: typeof card.dueAt === 'number' ? card.dueAt : 0,
        };
      }
    }
    base.flashcards = out;
  }
  if (
    obj.completedLabs &&
    typeof obj.completedLabs === 'object' &&
    !Array.isArray(obj.completedLabs)
  ) {
    const validModes = new Set<LabMode>(['explore', 'build', 'troubleshoot']);
    const out: Record<string, LabMode[]> = {};
    for (const [k, v] of Object.entries(obj.completedLabs as Record<string, unknown>)) {
      if (Array.isArray(v)) {
        out[k] = Array.from(
          new Set(v.filter((m): m is LabMode => validModes.has(m as LabMode))),
        );
      }
    }
    base.completedLabs = out;
  }
  if (Array.isArray(obj.customCircuits)) {
    base.customCircuits = obj.customCircuits.filter(
      (c): c is CircuitDocument =>
        Boolean(c) &&
        typeof c === 'object' &&
        typeof (c as CircuitDocument).id === 'string' &&
        typeof (c as CircuitDocument).name === 'string' &&
        Array.isArray((c as CircuitDocument).components) &&
        Array.isArray((c as CircuitDocument).wires),
    );
  }

  return base;
}

function loadInitialState(): StudyState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultState();
  }
  try {
    const stored = window.localStorage.getItem(STUDY_STORAGE_KEY);
    if (!stored) return createDefaultState();
    return sanitizeState(JSON.parse(stored));
  } catch {
    return createDefaultState();
  }
}

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<StudyState>(() => loadInitialState());

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', state.theme === 'dark');
    }
  }, [state.theme]);

  // Persist to localStorage on every state update
  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota / privacy mode errors gracefully
    }
  }, [state]);

  const setTheme = useCallback((theme: StudyTheme) => {
    setState((prev) => (prev.theme === theme ? prev : { ...prev, theme }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const setFlowMode = useCallback((flowMode: FlowMode) => {
    setState((prev) => (prev.flowMode === flowMode ? prev : { ...prev, flowMode }));
  }, []);

  const markLessonComplete = useCallback((chapterNumber: number, completed = true) => {
    setState((prev) => {
      const exists = prev.completedLessons.includes(chapterNumber);
      if (completed && exists) return prev;
      if (!completed && !exists) return prev;
      const next = completed
        ? [...prev.completedLessons, chapterNumber].sort((a, b) => a - b)
        : prev.completedLessons.filter((n) => n !== chapterNumber);
      return { ...prev, completedLessons: next };
    });
  }, []);

  const recordQuizScore = useCallback((chapterNumber: number, percent: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(percent * 10) / 10));
    const lastDate = new Date().toISOString();
    setState((prev) => {
      const existing = prev.quizScores[chapterNumber];
      const nextRec: ScoreRecord = {
        bestPercent: existing ? Math.max(existing.bestPercent, clamped) : clamped,
        attempts: (existing?.attempts ?? 0) + 1,
        lastDate,
      };
      return {
        ...prev,
        quizScores: {
          ...prev.quizScores,
          [chapterNumber]: nextRec,
        },
      };
    });
  }, []);

  const recordRevisionTestScore = useCallback((testId: string, percent: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(percent * 10) / 10));
    const lastDate = new Date().toISOString();
    setState((prev) => {
      const existing = prev.revisionTestScores[testId];
      const nextRec: ScoreRecord = {
        bestPercent: existing ? Math.max(existing.bestPercent, clamped) : clamped,
        attempts: (existing?.attempts ?? 0) + 1,
        lastDate,
      };
      return {
        ...prev,
        revisionTestScores: {
          ...prev.revisionTestScores,
          [testId]: nextRec,
        },
      };
    });
  }, []);

  const reviewFlashcard = useCallback((cardId: string, rating: Sm2Rating) => {
    setState((prev) => {
      const current = prev.flashcards[cardId] ?? createInitialCardState(cardId);
      const updated = reviewCard(current, rating);
      return {
        ...prev,
        flashcards: {
          ...prev.flashcards,
          [cardId]: updated,
        },
      };
    });
  }, []);

  const markLabModeComplete = useCallback((labId: string, mode: LabMode) => {
    setState((prev) => {
      const existing = prev.completedLabs[labId] ?? [];
      if (existing.includes(mode)) return prev;
      return {
        ...prev,
        completedLabs: {
          ...prev.completedLabs,
          [labId]: [...existing, mode],
        },
      };
    });
  }, []);

  const saveCustomCircuit = useCallback((doc: CircuitDocument) => {
    setState((prev) => {
      const idx = prev.customCircuits.findIndex((c) => c.id === doc.id);
      const nextCircuits =
        idx >= 0
          ? prev.customCircuits.map((c, i) => (i === idx ? doc : c))
          : [...prev.customCircuits, doc];
      return { ...prev, customCircuits: nextCircuits };
    });
  }, []);

  const deleteCustomCircuit = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customCircuits: prev.customCircuits.filter((c) => c.id !== id),
    }));
  }, []);

  const exportProgressJson = useCallback(() => {
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        data: state,
      },
      null,
      2,
    );
  }, [state]);

  const importProgressJson = useCallback(
    (json: string): { ok: boolean; message: string } => {
      try {
        const parsed = JSON.parse(json) as unknown;
        if (!parsed || typeof parsed !== 'object') {
          return { ok: false, message: 'Invalid backup file: expected a JSON object.' };
        }
        const wrapper = parsed as Record<string, unknown>;
        const payload =
          wrapper.data && typeof wrapper.data === 'object' ? wrapper.data : parsed;
        const sanitized = sanitizeState(payload);
        setState(sanitized);
        return {
          ok: true,
          message: `Imported ${sanitized.completedLessons.length} completed lessons, ${Object.keys(sanitized.flashcards).length} flashcards, and ${sanitized.customCircuits.length} custom circuits.`,
        };
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error
              ? `Failed to parse JSON: ${err.message}`
              : 'Failed to parse JSON backup.',
        };
      }
    },
    [],
  );

  const resetProgress = useCallback(() => {
    setState((prev) => ({
      ...createDefaultState(),
      theme: prev.theme,
      flowMode: prev.flowMode,
    }));
  }, []);

  const value = useMemo<StudyContextValue>(
    () => ({
      ...state,
      setTheme,
      toggleTheme,
      setFlowMode,
      markLessonComplete,
      recordQuizScore,
      recordRevisionTestScore,
      reviewFlashcard,
      markLabModeComplete,
      saveCustomCircuit,
      deleteCustomCircuit,
      exportProgressJson,
      importProgressJson,
      resetProgress,
    }),
    [
      state,
      setTheme,
      toggleTheme,
      setFlowMode,
      markLessonComplete,
      recordQuizScore,
      recordRevisionTestScore,
      reviewFlashcard,
      markLabModeComplete,
      saveCustomCircuit,
      deleteCustomCircuit,
      exportProgressJson,
      importProgressJson,
      resetProgress,
    ],
  );

  return createElement(StudyContext.Provider, { value }, children);
}

export function useStudyStore(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) {
    throw new Error('useStudyStore must be used inside a <StudyProvider>.');
  }
  return ctx;
}
