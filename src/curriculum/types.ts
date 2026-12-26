import type { CircuitDocument } from '../engine/types';

export type VisualizerId =
  | 'resistor_color'
  | 'magnetic_circuit'
  | 'phasor_sine'
  | 'three_phase'
  | 'transformer_machine';

/**
 * Identifier for a built-in circuit preset in the sandbox library.
 * Typed as string alias so preset collections remain extensible.
 */
export type PresetId = string;

export type LabMode = 'explore' | 'build' | 'troubleshoot';

export type LabGoalKind =
  | 'component_present'
  | 'component_voltage'
  | 'component_current'
  | 'component_power'
  | 'node_voltage'
  | 'peak_voltage';

export interface LabGoal {
  id: string;
  description: string;
  kind: LabGoalKind;
  componentLabel?: string;
  componentType?: string;
  min?: number;
  max?: number;
  unit?: string;
  targetValue?: number;
  tolerancePercent?: number;
  pinId?: string;
  nodeCoord?: { x: number; y: number };
}

export interface LabModeConfig {
  title: string;
  objective: string;
  instructions: string[];
  hints: string[];
  starterCircuit: CircuitDocument;
  solutionCircuit: CircuitDocument;
  goals: LabGoal[];
}

export interface LabChallenge {
  id: string;
  chapterNumber: number;
  title: string;
  subtitle: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMinutes: number;
  theoryRecap: string;
  isPracticalLab?: boolean;
  practicalCode?: string;
  modes: Record<LabMode, LabModeConfig>;
}

export interface Flashcard {
  id: string;
  chapterNumber: number;
  front: string;
  back: string;
  category?: 'definition' | 'formula' | 'law' | 'symbol' | 'practical';
}

export interface QuizQuestionBase {
  id: string;
  chapterNumber: number;
  prompt: string;
  explanation: string;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export interface McqQuizQuestion extends QuizQuestionBase {
  type: 'mcq';
  options: string[];
  correctIndex: number;
}

export interface NumericQuizQuestion extends QuizQuestionBase {
  type: 'numeric';
  correctValue: number;
  tolerancePercent: number;
  unit: string;
  hint?: string;
}

export interface CircuitQuizQuestion extends QuizQuestionBase {
  type: 'circuit';
  presetId?: PresetId;
  starterCircuit?: CircuitDocument;
  goals: LabGoal[];
  hint?: string;
}

export type QuizQuestion = McqQuizQuestion | NumericQuizQuestion | CircuitQuizQuestion;

export interface WorkedExample {
  id: string;
  title: string;
  problem: string;
  given?: string[];
  steps: string[];
  answer: string;
  presetId?: PresetId;
}

export interface FormulaEntry {
  id: string;
  name: string;
  latex: string;
  variables?: string;
  unit?: string;
  note?: string;
}

export interface FormulaSheet {
  partNumber: number;
  title: string;
  formulas: FormulaEntry[];
}

export interface LessonSection {
  id: string;
  title: string;
  body: string;
  formulas?: FormulaEntry[];
  keyTakeaways?: string[];
  presetId?: PresetId;
  visualizerId?: VisualizerId;
  callout?: {
    kind: 'tip' | 'warning' | 'bird_note';
    title: string;
    content: string;
  };
}

export interface Chapter {
  number: number;
  partNumber: number;
  title: string;
  subtitle?: string;
  summary: string;
  learningObjectives: string[];
  estimatedMinutes: number;
  presetIds: PresetId[];
  visualizerId?: VisualizerId;
  sections: LessonSection[];
  workedExamples: WorkedExample[];
  flashcards: Flashcard[];
  quiz: QuizQuestion[];
  labIds?: string[];
}

export interface PartMeta {
  number: number;
  title: string;
  subtitle: string;
  chapterNumbers: number[];
  description: string;
  revisionTestId?: string;
}

export interface RevisionTest {
  id: string;
  partNumber: number;
  title: string;
  description: string;
  timeLimitMinutes: number;
  questions: QuizQuestion[];
}
