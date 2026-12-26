import { describe, expect, it } from 'vitest';
import { CircuitSolver } from '../../engine/mna';
import type { CircuitDocument, SimulationSnapshot } from '../../engine/types';
import { evaluateLabGoals } from '../../store/labVerifier';
import {
  ALL_FLASHCARDS,
  ALL_LABS,
  CHAPTERS,
  FORMULA_SHEETS,
  FORMULA_SHEETS_BY_ID,
  getChapterByNumber,
  getLabById,
  getLabForChapter,
  getPresetCircuit,
  getRevisionTestById,
  PARTS,
  PRACTICAL_LABS_27,
  PRESET_LIST,
  REVISION_TESTS,
} from '../index';
import type { LabMode } from '../types';

function simulateCircuit(
  doc: CircuitDocument,
  steps = 100,
): { snapshot: SimulationSnapshot; history: SimulationSnapshot[] } {
  const solver = new CircuitSolver();
  solver.setCircuit(doc);
  const dt = doc.stepSize && doc.stepSize > 0 ? doc.stepSize : 1e-4;
  const history: SimulationSnapshot[] = [];
  let snapshot = solver.solveOperatingPoint();
  history.push(snapshot);
  for (let i = 0; i < steps; i++) {
    snapshot = solver.step(dt);
    history.push(snapshot);
  }
  return { snapshot, history };
}

function assertCleanSnapshot(snapshot: SimulationSnapshot, label: string) {
  expect(snapshot.converged, `${label} did not converge`).toBe(true);
  for (const [node, voltage] of Object.entries(snapshot.nodeVoltages)) {
    expect(Number.isNaN(voltage), `${label} has NaN at node ${node}`).toBe(false);
    expect(Number.isFinite(voltage), `${label} has non-finite voltage at node ${node}`).toBe(true);
  }
  for (const [compId, state] of Object.entries(snapshot.components)) {
    expect(Number.isNaN(state.voltage), `${label} component ${compId} voltage is NaN`).toBe(false);
    expect(Number.isNaN(state.current), `${label} component ${compId} current is NaN`).toBe(false);
    expect(Number.isNaN(state.power), `${label} component ${compId} power is NaN`).toBe(false);
  }
}

describe('Curriculum structural integrity', () => {
  it('contains 5 parts, 27 chapters numbered 1..27, 8 revision tests, 4 formula sheets, 10 Ch. 27 practical labs, and 29 presets', () => {
    expect(PARTS.map((p) => p.number)).toEqual([1, 2, 3, 4, 5]);
    expect(CHAPTERS).toHaveLength(27);
    expect(CHAPTERS.map((c) => c.number)).toEqual(
      Array.from({ length: 27 }, (_, i) => i + 1),
    );
    expect(REVISION_TESTS).toHaveLength(8);
    expect(FORMULA_SHEETS).toHaveLength(4);
    expect(Object.keys(FORMULA_SHEETS_BY_ID)).toEqual([
      'part1_math',
      'part2_basic',
      'part3_further',
      'part4_power',
    ]);
    expect(PRACTICAL_LABS_27).toHaveLength(10);
    expect(PRACTICAL_LABS_27.map((l) => l.practicalCode)).toEqual(
      Array.from({ length: 10 }, (_, i) => `27.${i + 1}`),
    );
    expect(PRESET_LIST).toHaveLength(29);
  });

  it('has non-empty lessons, flashcards, quizzes, and valid lookups for every chapter', () => {
    const seenFlashcards = new Set<string>();
    const seenQuizIds = new Set<string>();

    for (const ch of CHAPTERS) {
      expect(getChapterByNumber(ch.number)?.number).toBe(ch.number);
      expect(ch.sections.length, `Ch. ${ch.number} sections`).toBeGreaterThan(0);
      expect(ch.workedExamples.length, `Ch. ${ch.number} workedExamples`).toBeGreaterThan(0);
      expect(ch.flashcards.length, `Ch. ${ch.number} flashcards`).toBeGreaterThan(0);
      expect(ch.quiz.length, `Ch. ${ch.number} quiz`).toBeGreaterThan(0);

      for (const presetId of ch.presetIds) {
        expect(() => getPresetCircuit(presetId), `Ch. ${ch.number} preset ${presetId}`).not.toThrow();
      }
      for (const card of ch.flashcards) {
        expect(seenFlashcards.has(card.id), `Duplicate flashcard id ${card.id}`).toBe(false);
        seenFlashcards.add(card.id);
      }
      for (const q of ch.quiz) {
        expect(seenQuizIds.has(q.id), `Duplicate quiz id ${q.id}`).toBe(false);
        seenQuizIds.add(q.id);
      }
    }

    expect(ALL_FLASHCARDS.length).toBe(seenFlashcards.size);
    expect(getLabForChapter(3)).toBeDefined();
    expect(getLabById(PRACTICAL_LABS_27[0].id)?.practicalCode).toBe('27.1');
    expect(getRevisionTestById('mcq_ch1_2')).toBeDefined();
    expect(getRevisionTestById('rev_test_7')).toBeDefined();
  });

  it('ensures every revision test has questions with valid answers', () => {
    for (const test of REVISION_TESTS) {
      expect(test.questions.length, `${test.id} questions`).toBeGreaterThan(0);
      for (const q of test.questions) {
        if (q.type === 'mcq') {
          expect(q.options.length).toBeGreaterThanOrEqual(2);
          expect(q.correctIndex).toBeGreaterThanOrEqual(0);
          expect(q.correctIndex).toBeLessThan(q.options.length);
        } else if (q.type === 'numeric') {
          expect(Number.isFinite(q.correctValue)).toBe(true);
          expect(q.tolerancePercent).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('Live MNA simulation integrity across all presets and labs', () => {
  it('converges with zero NaN voltages across all 29 presets (100 steps)', () => {
    for (const preset of PRESET_LIST) {
      const { snapshot } = simulateCircuit(preset.circuit, 100);
      assertCleanSnapshot(snapshot, `Preset "${preset.id}"`);
    }
  });

  it('converges and satisfies all goals for every lab mode solution circuit (100 steps)', () => {
    const modes: LabMode[] = ['explore', 'build', 'troubleshoot'];
    expect(ALL_LABS.length).toBeGreaterThanOrEqual(19);

    for (const lab of ALL_LABS) {
      for (const mode of modes) {
        const cfg = lab.modes[mode];
        expect(cfg, `Lab ${lab.id} missing mode ${mode}`).toBeDefined();

        const { snapshot, history } = simulateCircuit(cfg.solutionCircuit, 100);
        assertCleanSnapshot(snapshot, `Lab ${lab.id} [${mode}] solution`);

        if (mode === 'build' || mode === 'troubleshoot') {
          const verdict = evaluateLabGoals(cfg.goals, cfg.solutionCircuit, snapshot, history);
          expect(
            verdict.passed,
            `Lab ${lab.id} [${mode}] failed goals: ${JSON.stringify(
              verdict.results.filter((r) => !r.passed),
            )}`,
          ).toBe(true);
        }
      }
    }
  });

  it('simulates all circuit quiz starter/preset circuits without NaNs', () => {
    for (const ch of CHAPTERS) {
      for (const q of ch.quiz) {
        if (q.type !== 'circuit') continue;
        const doc = q.starterCircuit ?? (q.presetId ? getPresetCircuit(q.presetId) : undefined);
        if (!doc) continue;
        const { snapshot } = simulateCircuit(doc, 100);
        assertCleanSnapshot(snapshot, `Quiz ${q.id} starter circuit`);
      }
    }
  });
});
