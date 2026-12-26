import { describe, expect, it } from 'vitest';
import type { LabGoal } from '../../curriculum/types';
import type { CircuitDocument, SimulationSnapshot } from '../../engine/types';
import {
  createInitialCardState,
  evaluateLabGoals,
  getCardMastery,
  gradeNumericAnswer,
  isCardDue,
  parseEngineeringNumber,
  previewIntervals,
  reviewCard,
} from '../index';

describe('SM-2 spaced repetition scheduler', () => {
  const T0 = 1_700_000_000_000;
  const MIN = 60 * 1000;
  const DAY = 24 * 60 * MIN;

  it('creates an initial due card with new mastery', () => {
    const card = createInitialCardState('ch1-c1');
    expect(card.repetitions).toBe(0);
    expect(card.intervalDays).toBe(0);
    expect(card.easeFactor).toBe(2.5);
    expect(card.lapses).toBe(0);
    expect(card.lastReviewedAt).toBeNull();
    expect(isCardDue(card, T0)).toBe(true);
    expect(getCardMastery(card)).toBe('new');
  });

  it('handles again/hard/good/easy progressions monotonically', () => {
    const fresh = createInitialCardState('c1');

    const again = reviewCard(fresh, 'again', T0);
    expect(again.repetitions).toBe(0);
    expect(again.intervalDays).toBe(0);
    expect(again.lapses).toBe(1);
    expect(again.easeFactor).toBe(2.3);
    expect(again.dueAt).toBe(T0 + 10 * MIN);
    expect(isCardDue(again, T0 + 9 * MIN)).toBe(false);
    expect(isCardDue(again, T0 + 10 * MIN)).toBe(true);
    expect(getCardMastery(again)).toBe('learning');

    const hard = reviewCard(fresh, 'hard', T0);
    expect(hard.repetitions).toBe(1);
    expect(hard.intervalDays).toBe(0.5);
    expect(hard.easeFactor).toBe(2.35);
    expect(getCardMastery(hard)).toBe('learning');

    const good1 = reviewCard(fresh, 'good', T0);
    expect(good1.repetitions).toBe(1);
    expect(good1.intervalDays).toBe(1);
    expect(good1.easeFactor).toBe(2.5);
    expect(getCardMastery(good1)).toBe('review');

    const easy1 = reviewCard(fresh, 'easy', T0);
    expect(easy1.repetitions).toBe(1);
    expect(easy1.intervalDays).toBe(4);
    expect(easy1.easeFactor).toBe(2.65);
    expect(getCardMastery(easy1)).toBe('review');

    expect(again.dueAt).toBeLessThan(hard.dueAt);
    expect(hard.dueAt).toBeLessThan(good1.dueAt);
    expect(good1.dueAt).toBeLessThan(easy1.dueAt);

    // Promote to mastered (repetitions >= 3 and intervalDays >= 21)
    const good2 = reviewCard(good1, 'good', T0 + DAY);
    expect(good2.repetitions).toBe(2);
    expect(good2.intervalDays).toBe(6);

    const good3 = reviewCard(good2, 'good', T0 + 7 * DAY);
    expect(good3.repetitions).toBe(3);
    expect(good3.intervalDays).toBe(15);
    expect(getCardMastery(good3)).toBe('review');

    const good4 = reviewCard(good3, 'good', T0 + 22 * DAY);
    expect(good4.repetitions).toBe(4);
    expect(good4.intervalDays).toBeGreaterThanOrEqual(21);
    expect(getCardMastery(good4)).toBe('mastered');

    // Again resets repetitions and intervalDays
    const lapsed = reviewCard(good4, 'again', T0 + 60 * DAY);
    expect(lapsed.repetitions).toBe(0);
    expect(lapsed.intervalDays).toBe(0);
    expect(lapsed.lapses).toBe(1);
    expect(getCardMastery(lapsed)).toBe('learning');
  });

  it('enforces the minimum ease factor floor of 1.3', () => {
    let card = createInitialCardState('floor');
    for (let i = 0; i < 20; i++) {
      card = reviewCard(card, 'again', T0 + i * DAY);
    }
    expect(card.easeFactor).toBe(1.3);

    card = reviewCard(card, 'hard', T0 + 30 * DAY);
    expect(card.easeFactor).toBe(1.3);
  });

  it('previews readable intervals for rating buttons', () => {
    const fresh = createInitialCardState('preview');
    expect(previewIntervals(fresh, T0)).toEqual({
      again: '10m',
      hard: '12h',
      good: '1d',
      easy: '4d',
    });
  });
});

describe('engineering numeric parser and grader', () => {
  it('parses SI prefixes, units, scientific notation, commas, signs, and fractions', () => {
    expect(parseEngineeringNumber('4.7kΩ')).toBeCloseTo(4700, 6);
    expect(parseEngineeringNumber('4.7 KΩ')).toBeCloseTo(4700, 6);
    expect(parseEngineeringNumber('4,700 ohm')).toBeCloseTo(4700, 6);
    expect(parseEngineeringNumber('1,234,567.5 Ω')).toBeCloseTo(1234567.5, 6);
    expect(parseEngineeringNumber('220 uF')).toBeCloseTo(220e-6, 12);
    expect(parseEngineeringNumber('220 µF')).toBeCloseTo(220e-6, 12);
    expect(parseEngineeringNumber('220 μF')).toBeCloseTo(220e-6, 12);
    expect(parseEngineeringNumber('15.7 mA')).toBeCloseTo(0.0157, 9);
    expect(parseEngineeringNumber('100 nF')).toBeCloseTo(1e-7, 13);
    expect(parseEngineeringNumber('47 pF')).toBeCloseTo(4.7e-11, 16);
    expect(parseEngineeringNumber('2.2 MΩ')).toBeCloseTo(2.2e6, 2);
    expect(parseEngineeringNumber('2.4 GHz')).toBeCloseTo(2.4e9, 0);
    expect(parseEngineeringNumber('-3.5 V')).toBeCloseTo(-3.5, 6);
    expect(parseEngineeringNumber('−3.5 V')).toBeCloseTo(-3.5, 6);
    expect(parseEngineeringNumber('+12.0 V')).toBeCloseTo(12, 6);
    expect(parseEngineeringNumber('2.5e-3')).toBeCloseTo(0.0025, 9);
    expect(parseEngineeringNumber('1.2E4')).toBeCloseTo(12000, 6);
    expect(parseEngineeringNumber('1/4')).toBeCloseTo(0.25, 9);
    expect(parseEngineeringNumber('3/2 kΩ')).toBeCloseTo(1500, 6);
    expect(parseEngineeringNumber('1500 rpm')).toBeCloseTo(1500, 6);
    expect(parseEngineeringNumber('1500 rev/min')).toBeCloseTo(1500, 6);
    expect(parseEngineeringNumber('45°')).toBeCloseTo(45, 6);
    expect(parseEngineeringNumber('75%')).toBeCloseTo(75, 6);
    expect(parseEngineeringNumber('0 V')).toBe(0);
  });

  it('rejects malformed or non-numeric strings', () => {
    expect(parseEngineeringNumber('')).toBeNull();
    expect(parseEngineeringNumber('   ')).toBeNull();
    expect(parseEngineeringNumber('abc')).toBeNull();
    expect(parseEngineeringNumber('1/0')).toBeNull();
    expect(parseEngineeringNumber('12.3.4')).toBeNull();
    expect(parseEngineeringNumber('12 xyz')).toBeNull();
    expect(parseEngineeringNumber('1,2')).toBeNull();
    expect(parseEngineeringNumber('NaN')).toBeNull();
    expect(parseEngineeringNumber('Infinity')).toBeNull();
    expect(parseEngineeringNumber('--5')).toBeNull();
  });

  it('grades numeric answers within tolerance percent', () => {
    const exact = gradeNumericAnswer('4.7kΩ', 4700, 2.5);
    expect(exact.valid).toBe(true);
    expect(exact.correct).toBe(true);
    expect(exact.errorPercent).toBeCloseTo(0, 6);

    const boundary = gradeNumericAnswer('102.5 V', 100, 2.5);
    expect(boundary.valid).toBe(true);
    expect(boundary.correct).toBe(true);
    expect(boundary.errorPercent).toBeCloseTo(2.5, 6);

    const high = gradeNumericAnswer('105 V', 100, 2.5);
    expect(high.valid).toBe(true);
    expect(high.correct).toBe(false);
    expect(high.errorPercent).toBeCloseTo(5, 6);
    expect(high.feedback).toMatch(/high/i);

    const low = gradeNumericAnswer('90 V', 100, 2.5);
    expect(low.valid).toBe(true);
    expect(low.correct).toBe(false);
    expect(low.feedback).toMatch(/low/i);

    const invalid = gradeNumericAnswer('not a number', 100, 2.5);
    expect(invalid.valid).toBe(false);
    expect(invalid.correct).toBe(false);
    expect(invalid.parsedValue).toBeNull();

    const zeroOk = gradeNumericAnswer('0 A', 0, 2.5);
    expect(zeroOk.correct).toBe(true);
  });
});

describe('labVerifier.evaluateLabGoals', () => {
  const circuit: CircuitDocument = {
    id: 'test-circuit',
    name: 'Test Divider',
    components: [
      {
        id: 'v1',
        type: 'dc_voltage',
        label: 'V1',
        x: 0,
        y: 2,
        rotation: 0,
        params: { voltage: 10 },
      },
      {
        id: 'r1',
        type: 'resistor',
        label: 'R1',
        x: 4,
        y: 0,
        rotation: 0,
        params: { resistance: 1000 },
      },
      {
        id: 'r2',
        type: 'resistor',
        label: 'R2',
        x: 6,
        y: 2,
        rotation: 90,
        params: { resistance: 1000 },
      },
    ],
    wires: [],
  };

  const makeSnap = (time: number, vR2: number, vOutNode: number): SimulationSnapshot => ({
    time,
    converged: true,
    iterations: 2,
    autoGrounded: false,
    warnings: [],
    nodeVoltages: {
      '6,0': vOutNode,
      '0,4': 0,
    },
    pinVoltages: {
      v1: { p: 10, n: 0 },
      r1: { a: 10, b: vOutNode },
      r2: { a: vOutNode, b: 0 },
    },
    components: {
      v1: {
        id: 'v1',
        voltage: 10,
        current: -0.005,
        power: -0.05,
        pinVoltages: { p: 10, n: 0 },
        pinCurrents: { p: -0.005, n: 0.005 },
      },
      r1: {
        id: 'r1',
        voltage: -5, // Intentionally reversed polarity to test magnitude check
        current: -0.005,
        power: 0.025,
        pinVoltages: { a: 10, b: vOutNode },
        pinCurrents: { a: -0.005, b: 0.005 },
      },
      r2: {
        id: 'r2',
        voltage: vR2,
        current: vR2 / 1000,
        power: (vR2 * vR2) / 1000,
        pinVoltages: { a: vOutNode, b: 0 },
        pinCurrents: { a: vR2 / 1000, b: -vR2 / 1000 },
      },
    },
    wires: {},
  });

  it('evaluates all LabGoalKind checks cleanly', () => {
    const snap = makeSnap(0.01, 5, 5);
    const recent = [makeSnap(0.005, 8.2, 8.2), makeSnap(0.01, 5, 5), makeSnap(0.015, -9.1, -9.1)];

    const goals: LabGoal[] = [
      {
        id: 'g1',
        description: 'Include resistor R1',
        kind: 'component_present',
        componentLabel: 'r1',
      },
      {
        id: 'g2',
        description: 'Drop 5 V across R1 (magnitude even if reversed)',
        kind: 'component_voltage',
        componentLabel: 'R1',
        min: 4.8,
        max: 5.2,
      },
      {
        id: 'g3',
        description: 'Current through R1 around 5 mA',
        kind: 'component_current',
        componentLabel: 'R1',
        targetValue: 0.005,
        tolerancePercent: 5,
      },
      {
        id: 'g4',
        description: 'Power in R2 around 25 mW',
        kind: 'component_power',
        componentLabel: 'R2',
        targetValue: 0.025,
        tolerancePercent: 5,
      },
      {
        id: 'g5',
        description: 'Divider node at 5 V',
        kind: 'node_voltage',
        nodeCoord: { x: 6, y: 0 },
        targetValue: 5,
        tolerancePercent: 2,
      },
      {
        id: 'g6',
        description: 'Peak voltage on R2 exceeds 9 V',
        kind: 'peak_voltage',
        componentLabel: 'R2',
        min: 9,
      },
    ];

    const res = evaluateLabGoals(goals, circuit, snap, recent);
    expect(res.totalCount).toBe(6);
    expect(res.passedCount).toBe(6);
    expect(res.passed).toBe(true);
    expect(res.results[5].numericValue).toBeCloseTo(9.1, 6);
  });

  it('preserves sign for node_voltage and reports missing components', () => {
    const negSnap = makeSnap(0, 5, -5);
    const goals: LabGoal[] = [
      {
        id: 'neg-node',
        description: 'Output node must be positive ~5 V',
        kind: 'node_voltage',
        nodeCoord: { x: 6, y: 0 },
        targetValue: 5,
        tolerancePercent: 5,
      },
      {
        id: 'missing',
        description: 'Include capacitor C1',
        kind: 'component_present',
        componentLabel: 'C1',
        componentType: 'capacitor',
      },
      {
        id: 'peak-fallback',
        description: 'Peak voltage falls back to current snapshot',
        kind: 'peak_voltage',
        componentType: 'dc_voltage',
        min: 9.5,
        max: 10.5,
      },
    ];

    const res = evaluateLabGoals(goals, circuit, negSnap);
    expect(res.passed).toBe(false);
    expect(res.results[0].passed).toBe(false);
    expect(res.results[1].passed).toBe(false);
    expect(res.results[1].measured).toBe('Missing');
    expect(res.results[2].passed).toBe(true);
    expect(res.results[2].numericValue).toBeCloseTo(10, 6);
  });
});
