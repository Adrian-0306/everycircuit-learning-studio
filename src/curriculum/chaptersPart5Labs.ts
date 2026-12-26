import { getComponentPinPositions } from '../engine/componentCatalog';
import type {
  CircuitComponent,
  CircuitDocument,
  ComponentType,
  ProbeChannel,
  Rotation,
  Wire,
  WirePoint,
} from '../engine/types';
import type { Chapter, LabChallenge, PartMeta } from './types';

// ---------------------------------------------------------------------------
// Self-contained exact-pin circuit helpers
// ---------------------------------------------------------------------------

function makeComp(
  id: string,
  type: ComponentType,
  label: string,
  x: number,
  y: number,
  rotation: Rotation = 0,
  params: Record<string, number> = {},
  flipX?: boolean,
): CircuitComponent {
  return {
    id,
    type,
    label,
    x,
    y,
    rotation,
    ...(flipX !== undefined ? { flipX } : {}),
    params,
  };
}

function pinOf(comp: CircuitComponent, pinId: string): WirePoint {
  const pins = getComponentPinPositions(comp);
  const pt = pins[pinId];
  if (!pt) {
    throw new Error(`Unknown pin "${pinId}" on component ${comp.id} (${comp.type})`);
  }
  return pt;
}

function wirePins(
  id: string,
  compA: CircuitComponent,
  pinA: string,
  compB: CircuitComponent,
  pinB: string,
  midpoints: WirePoint[] = [],
): Wire {
  return { id, points: [pinOf(compA, pinA), ...midpoints, pinOf(compB, pinB)] };
}

function makeDoc(
  id: string,
  name: string,
  description: string,
  components: CircuitComponent[],
  wires: Wire[],
  extra?: Pick<CircuitDocument, 'stepSize' | 'timeScale' | 'probes'>,
): CircuitDocument {
  return { id, name, description, components, wires, ...extra };
}

// ---------------------------------------------------------------------------
// Circuit Builders for Practical Labs 27.1 – 27.10
// ---------------------------------------------------------------------------

/** 27.1 Ohm's Law: V1=12V, AM1, R1=6Ω, VM1 -> I=2A, V=12V, P=24W */
function buildLab27_1(opts: {
  id: string;
  name: string;
  resistance: number;
  includeAmmeter?: boolean;
  openCircuit?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 12 });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 16, 8, 90, { resistance: opts.resistance });
  const vm1 = makeComp('vm1', 'voltmeter', 'VM1', 22, 8, 90);
  const components: CircuitComponent[] = [v1, gnd, r1, vm1];
  const wires: Wire[] = [
    wirePins('w3', r1, 'a', vm1, 'a'),
    wirePins('w4', vm1, 'b', r1, 'b'),
  ];
  if (!opts.openCircuit) {
    wires.push(wirePins('w5', r1, 'b', v1, 'n'));
  }
  if (opts.includeAmmeter !== false) {
    const am1 = makeComp('am1', 'ammeter', 'AM1', 10, 6, 0);
    components.push(am1);
    wires.push(wirePins('w1', v1, 'p', am1, 'a'), wirePins('w2', am1, 'b', r1, 'a'));
  } else {
    wires.push(wirePins('w1', v1, 'p', r1, 'a'));
  }
  return makeDoc(opts.id, opts.name, 'Practical 27.1: Verification of Ohm’s law (I = V/R).', components, wires);
}

/** 27.2 Series-Parallel D.C.: V1=20V, R1=6Ω series with (R2=8Ω || R3=8Ω) -> I=2A, V(R1)=12V, V(R2)=V(R3)=8V */
function buildLab27_2(opts: {
  id: string;
  name: string;
  r3Value: number;
  includeR3?: boolean;
  openR3?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 20 });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 8, 6, 0, { resistance: 6 });
  const r2 = makeComp('r2', 'resistor', 'R2', 14, 8, 90, { resistance: 8 });
  const components: CircuitComponent[] = [v1, gnd, r1, r2];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', r1, 'a'),
    wirePins('w2', r1, 'b', r2, 'a'),
    wirePins('w3', r2, 'b', v1, 'n'),
  ];
  if (opts.includeR3 !== false) {
    const r3 = makeComp('r3', 'resistor', 'R3', 20, 8, 90, { resistance: opts.r3Value });
    components.push(r3);
    if (!opts.openR3) {
      wires.push(wirePins('w4', r2, 'a', r3, 'a'));
    }
    wires.push(wirePins('w5', r3, 'b', r2, 'b'));
  }
  return makeDoc(opts.id, opts.name, 'Practical 27.2: Series–parallel d.c. circuit current and voltage division.', components, wires);
}

/** 27.3 Superposition: V1=12V, R1=6Ω, R3=3Ω centre, R2=6Ω, V2=6V -> V(R3)=4.5V, I(R3)=1.5A */
function buildLab27_3(opts: {
  id: string;
  name: string;
  v2Voltage: number;
  includeV2?: boolean;
  openR3?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 12 });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 8, 6, 0, { resistance: 6 });
  const r3 = makeComp('r3', 'resistor', 'R3', 14, 8, 90, { resistance: 3 });
  const r2 = makeComp('r2', 'resistor', 'R2', 20, 6, 0, { resistance: 6 });
  const components: CircuitComponent[] = [v1, gnd, r1, r3, r2];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', r1, 'a'),
    wirePins('w2', r1, 'b', r2, 'a'),
  ];
  if (!opts.openR3) {
    wires.push(wirePins('w3', r1, 'b', r3, 'a'));
  }
  wires.push(wirePins('w4', r3, 'b', v1, 'n'));
  if (opts.includeV2 !== false) {
    const v2 = makeComp('v2', 'dc_voltage', 'V2', 24, 8, 0, { voltage: opts.v2Voltage });
    components.push(v2);
    wires.push(wirePins('w5', r2, 'b', v2, 'p'), wirePins('w6', v2, 'n', r3, 'b'));
  } else {
    wires.push(wirePins('w5', r2, 'b', r3, 'b', [{ x: 24, y: 6 }, { x: 24, y: 10 }]));
  }
  return makeDoc(opts.id, opts.name, 'Practical 27.3: Verification of the superposition theorem.', components, wires);
}

/** 27.4 Thévenin: V1=30V, R1=10Ω, R2=15Ω -> Vth=18V, Rth=6Ω; RL=6Ω -> VL=9V, IL=1.5A, PL=13.5W */
function buildLab27_4(opts: {
  id: string;
  name: string;
  rlValue: number;
  includeRl?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 30 });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 8, 6, 0, { resistance: 10 });
  const r2 = makeComp('r2', 'resistor', 'R2', 12, 8, 90, { resistance: 15 });
  const components: CircuitComponent[] = [v1, gnd, r1, r2];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', r1, 'a'),
    wirePins('w2', r1, 'b', r2, 'a'),
    wirePins('w3', v1, 'n', r2, 'b'),
  ];
  if (opts.includeRl !== false) {
    const rl = makeComp('rl', 'resistor', 'RL', 18, 8, 90, { resistance: opts.rlValue });
    components.push(rl);
    wires.push(wirePins('w4', r2, 'a', rl, 'a'), wirePins('w5', r2, 'b', rl, 'b'));
  }
  return makeDoc(opts.id, opts.name, 'Practical 27.4: Experimental verification of Thévenin’s theorem.', components, wires);
}

/** 27.5 Oscilloscope: V1=10Vp 50Hz feeding R1=1kΩ + C1=3.18µF (45° phase lag, Vc≈7.07Vp) */
function buildLab27_5(opts: {
  id: string;
  name: string;
  capacitance: number;
  includeC?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: 10,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 10, 6, 0, { resistance: 1000 });
  const vm1 = makeComp('vm1', 'voltmeter', 'VM1', 22, 8, 90);
  const components: CircuitComponent[] = [v1, gnd, r1, vm1];
  const wires: Wire[] = [wirePins('w1', v1, 'p', r1, 'a')];
  if (opts.includeC !== false) {
    const c1 = makeComp('c1', 'capacitor', 'C1', 16, 8, 90, { capacitance: opts.capacitance });
    components.push(c1);
    wires.push(
      wirePins('w2', r1, 'b', c1, 'a'),
      wirePins('w3', c1, 'a', vm1, 'a'),
      wirePins('w4', vm1, 'b', c1, 'b'),
      wirePins('w5', c1, 'b', v1, 'n'),
    );
  } else {
    wires.push(wirePins('w2', r1, 'b', vm1, 'a'), wirePins('w3', vm1, 'b', v1, 'n'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Practical 27.5: Oscilloscope measurement of voltage, frequency and RC phase shift.',
    components,
    wires,
    { stepSize: 0.0004 },
  );
}

/** 27.6 Full-Wave Bridge Rectifier (smoothed vs unsmoothed) */
function buildLab27_6(opts: {
  id: string;
  name: string;
  includeCap: boolean;
  reversedD1?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 10, 0, {
    amplitude: 15,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const d1 = makeComp('d1', 'diode', 'D1', 10, 6, opts.reversedD1 ? 90 : 270);
  const d4 = makeComp('d4', 'diode', 'D4', 10, 14, 270);
  const d2 = makeComp('d2', 'diode', 'D2', 16, 6, 270);
  const d3 = makeComp('d3', 'diode', 'D3', 16, 14, 270);
  const rl = makeComp('rl', 'resistor', 'RL', 28, 10, 90, { resistance: 1000 });
  const gnd = makeComp('gnd', 'ground', 'GND', 28, 17, 0);

  const components: CircuitComponent[] = [v1, d1, d2, d3, d4, rl, gnd];
  const wires: Wire[] = [
    // AC1 -> fixed node (10,8) & D4.k (10,12)
    { id: 'w_ac1', points: [pinOf(v1, 'p'), { x: 10, y: 8 }] },
    { id: 'w_ac1_j', points: [{ x: 10, y: 8 }, { x: 8, y: 8 }, { x: 8, y: 12 }, pinOf(d4, 'k')] },
    // AC2 -> D2.a (16,8) & D3.k (16,12) routed under DC- rail with zero unintended connections
    wirePins('w_ac2', v1, 'n', d3, 'k', [
      { x: 4, y: 18 },
      { x: 14, y: 18 },
      { x: 14, y: 12 },
    ]),
    wirePins('w_ac2_j', d3, 'k', d2, 'a', [{ x: 14, y: 12 }, { x: 14, y: 8 }]),
    // DC+ rail (y=4)
    { id: 'w_p1', points: [{ x: 10, y: 4 }, pinOf(d2, 'k')] },
    wirePins('w_p2', d2, 'k', rl, 'a', [{ x: 28, y: 4 }]),
    // DC- rail (y=16)
    wirePins('w_n1', d4, 'a', d3, 'a'),
    wirePins('w_n2', d3, 'a', gnd, 'gnd'),
    wirePins('w_n3', rl, 'b', gnd, 'gnd'),
  ];

  if (opts.includeCap) {
    const c1 = makeComp('c1', 'capacitor', 'C1', 22, 10, 90, { capacitance: 1e-4 });
    components.push(c1);
    wires.push(
      wirePins('w_c1', c1, 'a', rl, 'a', [{ x: 22, y: 4 }, { x: 28, y: 4 }]),
      wirePins('w_c2', c1, 'b', gnd, 'gnd', [{ x: 22, y: 16 }]),
    );
  }

  const probes: ProbeChannel[] = [
    {
      id: 'p_ac_in',
      label: 'V(V1)',
      metric: 'voltage',
      targetKind: 'component',
      targetId: 'v1',
      color: '#38bdf8',
      visible: true,
    },
    {
      id: 'p_rl_out',
      label: 'V(RL)',
      metric: 'voltage',
      targetKind: 'component',
      targetId: 'rl',
      color: '#10b981',
      visible: true,
    },
  ];

  return makeDoc(
    opts.id,
    opts.name,
    'Practical 27.6: Four-diode bridge rectifier with optional smoothing capacitor.',
    components,
    wires,
    { stepSize: 0.0005, probes },
  );
}

/** 27.7 Inductance of a coil via AC impedance method (Rc=30Ω, L1=0.127H -> XL≈40Ω, Z=50Ω at 50Hz) */
function buildLab27_7(opts: {
  id: string;
  name: string;
  inductance: number;
  includeL?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: 10,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const rc = makeComp('rc', 'resistor', 'Rc', 10, 6, 0, { resistance: 30 });
  const components: CircuitComponent[] = [v1, gnd, rc];
  const wires: Wire[] = [wirePins('w1', v1, 'p', rc, 'a')];
  if (opts.includeL !== false) {
    const l1 = makeComp('l1', 'inductor', 'L1', 16, 8, 90, { inductance: opts.inductance });
    components.push(l1);
    wires.push(wirePins('w2', rc, 'b', l1, 'a'), wirePins('w3', l1, 'b', v1, 'n'));
  } else {
    wires.push(wirePins('w2', rc, 'b', v1, 'n', [{ x: 16, y: 6 }, { x: 16, y: 10 }]));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Practical 27.7: Determining coil inductance L from series impedance measurements.',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

/** 27.8 Series a.c. resonance (R1=20Ω, L1=0.1H, C1=100µF at 50Hz) */
function buildLab27_8(opts: {
  id: string;
  name: string;
  capacitance: number;
  includeC?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: 10,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 8, 6, 0, { resistance: 20 });
  const l1 = makeComp('l1', 'inductor', 'L1', 14, 6, 0, { inductance: 0.1 });
  const components: CircuitComponent[] = [v1, gnd, r1, l1];
  const wires: Wire[] = [wirePins('w1', v1, 'p', r1, 'a'), wirePins('w2', r1, 'b', l1, 'a')];
  if (opts.includeC !== false) {
    const c1 = makeComp('c1', 'capacitor', 'C1', 18, 8, 90, { capacitance: opts.capacitance });
    components.push(c1);
    wires.push(wirePins('w3', l1, 'b', c1, 'a'), wirePins('w4', c1, 'b', v1, 'n'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Practical 27.8: Series RLC resonant circuit (XL ≈ XC near 50 Hz).',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

/** 27.9 Parallel a.c. resonance: coil (R1=20Ω + L1=0.1H) in parallel with C1=100µF */
function buildLab27_9(opts: {
  id: string;
  name: string;
  includeC?: boolean;
  brokenCapWire?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 9, 0, {
    amplitude: 12,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 12, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 10, 7, 90, { resistance: 20 });
  const l1 = makeComp('l1', 'inductor', 'L1', 10, 11, 90, { inductance: 0.1 });
  const components: CircuitComponent[] = [v1, gnd, r1, l1];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', r1, 'a', [{ x: 4, y: 5 }, { x: 10, y: 5 }]),
    wirePins('w2', r1, 'b', l1, 'a'),
    wirePins('w3', l1, 'b', v1, 'n', [{ x: 10, y: 13 }, { x: 4, y: 13 }]),
  ];
  if (opts.includeC !== false) {
    const c1 = makeComp('c1', 'capacitor', 'C1', 18, 9, 90, { capacitance: 1e-4 });
    components.push(c1);
    if (!opts.brokenCapWire) {
      wires.push(wirePins('w4', r1, 'a', c1, 'a', [{ x: 18, y: 5 }]));
    }
    wires.push(wirePins('w5', c1, 'b', l1, 'b', [{ x: 18, y: 13 }]));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Practical 27.9: Parallel resonant (rejector) circuit with practical coil and capacitor.',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

/** 27.10 Charging & Discharging a Capacitor with SPDT changeover switch (τ = 1ms) */
function buildLab27_10(opts: {
  id: string;
  name: string;
  switchPos: number;
  includeC?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 9, 0, { voltage: 10 });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 12, 0);
  const sw1 = makeComp('sw1', 'spdt_switch', 'SW1', 10, 7, 0, { position: opts.switchPos }, true);
  const r1 = makeComp('r1', 'resistor', 'R1', 16, 7, 0, { resistance: 100 });
  const components: CircuitComponent[] = [v1, gnd, sw1, r1];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', sw1, 'no', [{ x: 6, y: 7 }, { x: 6, y: 6 }]),
    wirePins('w2', v1, 'n', sw1, 'nc', [{ x: 8, y: 11 }]),
    wirePins('w3', sw1, 'com', r1, 'a'),
  ];
  if (opts.includeC !== false) {
    const c1 = makeComp('c1', 'capacitor', 'C1', 20, 9, 90, { capacitance: 1e-5 });
    components.push(c1);
    wires.push(wirePins('w4', r1, 'b', c1, 'a'), wirePins('w5', c1, 'b', v1, 'n'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Practical 27.10: RC charging (NO) and discharging (NC) using an SPDT changeover switch.',
    components,
    wires,
    { stepSize: 0.0002 },
  );
}

// ---------------------------------------------------------------------------
// PART 5 METADATA
// ---------------------------------------------------------------------------
export const PART_5_META: PartMeta = {
  number: 5,
  title: 'Practical Laboratory Experiments',
  subtitle: 'Chapter 27: All 10 official hands-on electrical laboratory experiments (27.1–27.10)',
  chapterNumbers: [27],
  description:
    'Interactive virtual bench versions of all ten classic electrical engineering laboratory experiments from John Bird, spanning Ohm’s law, d.c. network theorems, oscilloscope measurements, rectification, a.c. resonance, and RC transients.',
};

// ---------------------------------------------------------------------------
// ALL 10 OFFICIAL PRACTICAL LABORATORY EXPERIMENTS (27.1–27.10)
// ---------------------------------------------------------------------------
export const PRACTICAL_LABS_27: LabChallenge[] = [
  // 27.1
  {
    id: 'lab_27_1_ohms_law',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.1',
    title: 'Experiment 27.1: Ohm’s law',
    subtitle: 'Verify the linear proportionality between voltage and current across a resistor',
    difficulty: 'beginner',
    estimatedMinutes: 10,
    theoryRecap:
      'Ohm’s law states that at constant temperature, current through a linear conductor is directly proportional to applied voltage: $I = V / R$, with power $P = VI = I^2 R$.',
    modes: {
      explore: {
        title: 'Measure V, I & P',
        objective: 'Read the ammeter and voltmeter on a 12 V, 6 Ω circuit.',
        instructions: [
          'Run the simulation and inspect `AM1` (2.0 A) and `VM1` (12.0 V).',
          'Confirm $R = V/I = 12/2 = 6\\,\\Omega$ and $P = 12 \\times 2 = 24\\,\\text{W}$.',
        ],
        hints: ['Try changing R1 to 12 Ω and verify current halves to 1 A.'],
        starterCircuit: buildLab27_1({ id: 'l27_1_exp', name: '27.1 Ohm’s Law', resistance: 6 }),
        solutionCircuit: buildLab27_1({ id: 'l27_1_exp_s', name: '27.1 Ohm’s Law', resistance: 6 }),
        goals: [
          { id: 'g1', description: 'Current through R1 equals 2.0 A', kind: 'component_current', componentLabel: 'R1', targetValue: 2, tolerancePercent: 5, unit: 'A' },
          { id: 'g2', description: 'Voltage across R1 equals 12.0 V', kind: 'component_voltage', componentLabel: 'R1', targetValue: 12, tolerancePercent: 5, unit: 'V' },
        ],
      },
      build: {
        title: 'Insert Series Ammeter',
        objective: 'Place ammeter `AM1` in series between `V1` and `R1` to measure the 2 A circuit current.',
        instructions: [
          'Delete the direct top wire between `V1` and `R1` if needed and insert `AM1` in series.',
          'Confirm `AM1` reads 2.0 A and `VM1` reads 12.0 V.',
        ],
        hints: ['Ammeters always connect in series; voltmeters in parallel.'],
        starterCircuit: buildLab27_1({ id: 'l27_1_bld', name: '27.1 Build Starter', resistance: 6, includeAmmeter: false }),
        solutionCircuit: buildLab27_1({ id: 'l27_1_bld_s', name: '27.1 Build Solution', resistance: 6, includeAmmeter: true }),
        goals: [
          { id: 'g1', description: 'Ammeter AM1 is inserted', kind: 'component_present', componentLabel: 'AM1', componentType: 'ammeter' },
          { id: 'g2', description: 'AM1 measures 2.0 A', kind: 'component_current', componentLabel: 'AM1', targetValue: 2, tolerancePercent: 5, unit: 'A' },
        ],
      },
      troubleshoot: {
        title: 'Repair Open Return Lead',
        objective: 'Find why AM1 reads 0 A and restore the 2 A current flow.',
        instructions: [
          'Inspect the bottom return path connecting `R1` pin b to `V1` pin n.',
          'Reconnect the missing wire and verify `R1` dissipates 24 W.',
        ],
        hints: ['Wire R1 bottom (pin b) directly to V1 negative (pin n).'],
        starterCircuit: buildLab27_1({ id: 'l27_1_trb', name: '27.1 Faulty', resistance: 6, openCircuit: true }),
        solutionCircuit: buildLab27_1({ id: 'l27_1_trb_s', name: '27.1 Repaired', resistance: 6 }),
        goals: [
          { id: 'g1', description: 'Current through R1 restored to 2.0 A', kind: 'component_current', componentLabel: 'R1', targetValue: 2, tolerancePercent: 5, unit: 'A' },
          { id: 'g2', description: 'Power in R1 equals 24 W', kind: 'component_power', componentLabel: 'R1', targetValue: 24, tolerancePercent: 5, unit: 'W' },
        ],
      },
    },
  },

  // 27.2
  {
    id: 'lab_27_2_series_parallel',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.2',
    title: 'Experiment 27.2: Series–parallel d.c. circuit',
    subtitle: 'Verify equivalent resistance, branch current division and KVL',
    difficulty: 'beginner',
    estimatedMinutes: 12,
    theoryRecap:
      'Reduce parallel resistors first ($R_p = R_2 R_3 / (R_2 + R_3)$), add series resistance ($R_T = R_1 + R_p$), then confirm KVL ($V_1 = V_{R1} + V_p$) and KCL ($I_T = I_2 + I_3$).',
    modes: {
      explore: {
        title: 'Verify KVL and KCL',
        objective: 'Check currents and voltages for `R1 = 6 Ω` in series with `R2 = 8 Ω || R3 = 8 Ω`.',
        instructions: [
          'Verify total resistance is $6 + (8 \\parallel 8) = 10\\,\\Omega$, giving $I_T = 2\\,\\text{A}$.',
          'Check `V(R1) = 12 V` and `V(R2) = V(R3) = 8 V` ($12 + 8 = 20\\,\\text{V}$).',
        ],
        hints: ['Equal parallel branches divide the 2 A supply current equally (1 A each).'],
        starterCircuit: buildLab27_2({ id: 'l27_2_exp', name: '27.2 Series–Parallel', r3Value: 8 }),
        solutionCircuit: buildLab27_2({ id: 'l27_2_exp_s', name: '27.2 Series–Parallel', r3Value: 8 }),
        goals: [
          { id: 'g1', description: 'R1 voltage equals 12.0 V', kind: 'component_voltage', componentLabel: 'R1', targetValue: 12, tolerancePercent: 5, unit: 'V' },
          { id: 'g2', description: 'R2 current equals 1.0 A', kind: 'component_current', componentLabel: 'R2', targetValue: 1, tolerancePercent: 5, unit: 'A' },
        ],
      },
      build: {
        title: 'Add Parallel Branch R3',
        objective: 'Attach an 8 Ω resistor `R3` in parallel with `R2` to split branch current evenly.',
        instructions: [
          'Place resistor `R3` (`8 Ω`) vertically in parallel with `R2`.',
          'Confirm both `R2` and `R3` carry 1.0 A at 8.0 V.',
        ],
        hints: ['Connect R3 top to R2 top and R3 bottom to R2 bottom.'],
        starterCircuit: buildLab27_2({ id: 'l27_2_bld', name: '27.2 Build Starter', r3Value: 8, includeR3: false }),
        solutionCircuit: buildLab27_2({ id: 'l27_2_bld_s', name: '27.2 Build Solution', r3Value: 8, includeR3: true }),
        goals: [
          { id: 'g1', description: 'Resistor R3 is present', kind: 'component_present', componentLabel: 'R3', componentType: 'resistor' },
          { id: 'g2', description: 'R3 current equals 1.0 A', kind: 'component_current', componentLabel: 'R3', targetValue: 1, tolerancePercent: 5, unit: 'A' },
        ],
      },
      troubleshoot: {
        title: 'Fix Open Parallel Branch',
        objective: 'Restore balanced 1 A currents in R2 and R3 and 8 V across the parallel bank.',
        instructions: [
          'Check why `R3` carries 0 A and `R2` carries excess current.',
          'Reconnect the missing top wire to `R3` and verify its resistance is 8 Ω.',
        ],
        hints: ['R3 is currently disconnected at the top and set to 24 Ω instead of 8 Ω.'],
        starterCircuit: buildLab27_2({ id: 'l27_2_trb', name: '27.2 Faulty', r3Value: 24, openR3: true }),
        solutionCircuit: buildLab27_2({ id: 'l27_2_trb_s', name: '27.2 Repaired', r3Value: 8 }),
        goals: [
          { id: 'g1', description: 'R2 voltage equals 8.0 V', kind: 'component_voltage', componentLabel: 'R2', targetValue: 8, tolerancePercent: 5, unit: 'V' },
          { id: 'g2', description: 'R3 current equals 1.0 A', kind: 'component_current', componentLabel: 'R3', targetValue: 1, tolerancePercent: 5, unit: 'A' },
        ],
      },
    },
  },

  // 27.3
  {
    id: 'lab_27_3_superposition',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.3',
    title: 'Experiment 27.3: Superposition theorem',
    subtitle: 'Sum individual branch currents from two independent d.c. voltage sources',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'With `V1 = 12 V` alone, `R3` carries 1.0 A downward. With `V2 = 6 V` alone, `R3` carries 0.5 A downward. Combined, $I_{R3} = 1.0 + 0.5 = 1.5\\,\\text{A}$ and $V_{R3} = 4.5\\,\\text{V}$.',
    modes: {
      explore: {
        title: 'Observe Combined Two-Source Current',
        objective: 'Verify the centre resistor `R3` carries 1.5 A (4.5 V) with both sources active.',
        instructions: [
          'Run the simulation with `V1 = 12 V` and `V2 = 6 V`.',
          'Record `I(R3) = 1.5 A` and verify it equals the sum of individual source tests (1.0 A + 0.5 A).',
        ],
        hints: ['Try setting V2 = 0 V to confirm V1 alone produces 1.0 A in R3.'],
        starterCircuit: buildLab27_3({ id: 'l27_3_exp', name: '27.3 Superposition', v2Voltage: 6 }),
        solutionCircuit: buildLab27_3({ id: 'l27_3_exp_s', name: '27.3 Superposition', v2Voltage: 6 }),
        goals: [
          { id: 'g1', description: 'R3 voltage equals 4.5 V', kind: 'component_voltage', componentLabel: 'R3', targetValue: 4.5, tolerancePercent: 5, unit: 'V' },
          { id: 'g2', description: 'R3 current equals 1.5 A', kind: 'component_current', componentLabel: 'R3', targetValue: 1.5, tolerancePercent: 5, unit: 'A' },
        ],
      },
      build: {
        title: 'Add Second Voltage Source V2',
        objective: 'Add a 6 V d.c. source `V2` on the right branch to complete the two-source superposition test.',
        instructions: [
          'Place `V2` (`6 V`, `+` on top) on the right side between `R2` pin b and the bottom rail.',
          'Confirm `R3` current rises from 1.0 A to 1.5 A.',
        ],
        hints: ['Removing the right vertical short wire and placing V2 there adds +0.5 A into R3.'],
        starterCircuit: buildLab27_3({ id: 'l27_3_bld', name: '27.3 V1 Only Starter', v2Voltage: 6, includeV2: false }),
        solutionCircuit: buildLab27_3({ id: 'l27_3_bld_s', name: '27.3 Dual Source', v2Voltage: 6, includeV2: true }),
        goals: [
          { id: 'g1', description: 'Second source V2 is present', kind: 'component_present', componentLabel: 'V2', componentType: 'dc_voltage' },
          { id: 'g2', description: 'R3 current equals 1.5 A', kind: 'component_current', componentLabel: 'R3', targetValue: 1.5, tolerancePercent: 5, unit: 'A' },
        ],
      },
      troubleshoot: {
        title: 'Fix Wrong Polarity / Open Centre Branch',
        objective: 'Diagnose why R3 current is 0 A and restore the expected 1.5 A downward flow.',
        instructions: [
          'Reconnect the missing wire into the top of `R3`.',
          'Check `V2` — it is currently set to `−6 V` instead of `+6 V`.',
          'Set `V2` to `+6 V` and verify `V(R3) = 4.5 V`.',
        ],
        hints: ['With V2 = +6 V, both sources push current downward through R3.'],
        starterCircuit: buildLab27_3({ id: 'l27_3_trb', name: '27.3 Faulty', v2Voltage: -6, openR3: true }),
        solutionCircuit: buildLab27_3({ id: 'l27_3_trb_s', name: '27.3 Repaired', v2Voltage: 6 }),
        goals: [
          { id: 'g1', description: 'R3 current restored to 1.5 A', kind: 'component_current', componentLabel: 'R3', targetValue: 1.5, tolerancePercent: 5, unit: 'A' },
        ],
      },
    },
  },

  // 27.4
  {
    id: 'lab_27_4_thevenin',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.4',
    title: 'Experiment 27.4: Thévenin’s theorem',
    subtitle: 'Experimentally measure Vth, Rth and verify matched load power transfer',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'For `V1 = 30 V`, `R1 = 10 Ω`, `R2 = 15 Ω`, the open-circuit Thévenin voltage is $V_{th} = 18\\,\\text{V}$ and $R_{th} = 10 \\parallel 15 = 6\\,\\Omega$. Connecting `RL = 6 Ω` yields `VL = 9 V`, `IL = 1.5 A`, `PL = 13.5 W`.',
    modes: {
      explore: {
        title: 'Observe Matched Thévenin Load',
        objective: 'Confirm half open-circuit voltage (9 V) across the matched 6 Ω load.',
        instructions: [
          'Verify `V(RL) = 9.0 V`, `I(RL) = 1.5 A`, and `P(RL) = 13.5 W`.',
        ],
        hints: ['$P_{\\max} = V_{th}^2 / (4 R_{th}) = 18^2 / 24 = 13.5\\,\\text{W}$.'],
        starterCircuit: buildLab27_4({ id: 'l27_4_exp', name: '27.4 Thévenin Matched', rlValue: 6 }),
        solutionCircuit: buildLab27_4({ id: 'l27_4_exp_s', name: '27.4 Thévenin Matched', rlValue: 6 }),
        goals: [
          { id: 'g1', description: 'Load voltage across RL equals 9.0 V', kind: 'component_voltage', componentLabel: 'RL', targetValue: 9, tolerancePercent: 5, unit: 'V' },
          { id: 'g2', description: 'Load power equals 13.5 W', kind: 'component_power', componentLabel: 'RL', targetValue: 13.5, tolerancePercent: 5, unit: 'W' },
        ],
      },
      build: {
        title: 'Attach Matched Load RL',
        objective: 'First note open-circuit voltage is 18 V, then connect `RL = 6 Ω` across `R2`.',
        instructions: [
          'Read the open-circuit voltage at the right side of `R2` (18 V).',
          'Add resistor `RL` (`6 Ω`) in parallel with `R2` and verify `VL` drops to 9.0 V.',
        ],
        hints: ['Rth = (10 × 15) / (10 + 15) = 6 Ω.'],
        starterCircuit: buildLab27_4({ id: 'l27_4_bld', name: '27.4 Open-Circuit Starter', rlValue: 6, includeRl: false }),
        solutionCircuit: buildLab27_4({ id: 'l27_4_bld_s', name: '27.4 Loaded Solution', rlValue: 6, includeRl: true }),
        goals: [
          { id: 'g1', description: 'Load resistor RL is connected', kind: 'component_present', componentLabel: 'RL', componentType: 'resistor' },
          { id: 'g2', description: 'RL receives 13.5 W maximum power', kind: 'component_power', componentLabel: 'RL', targetValue: 13.5, tolerancePercent: 5, unit: 'W' },
        ],
      },
      troubleshoot: {
        title: 'Correct Mismatched Load',
        objective: 'Adjust the mismatched load resistor RL to achieve maximum power (13.5 W).',
        instructions: [
          'Observe that `RL` currently receives far less than 13.5 W because it is set to `30 Ω`.',
          'Change `RL` to match $R_{th} = 6\\,\\Omega$.',
        ],
        hints: ['At RL = 6 Ω, VL = 9 V and IL = 1.5 A.'],
        starterCircuit: buildLab27_4({ id: 'l27_4_trb', name: '27.4 Mismatched Load', rlValue: 30 }),
        solutionCircuit: buildLab27_4({ id: 'l27_4_trb_s', name: '27.4 Matched Load', rlValue: 6 }),
        goals: [
          { id: 'g1', description: 'RL voltage equals 9.0 V', kind: 'component_voltage', componentLabel: 'RL', targetValue: 9, tolerancePercent: 5, unit: 'V' },
        ],
      },
    },
  },

  // 27.5
  {
    id: 'lab_27_5_oscilloscope_phase',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.5',
    title: 'Experiment 27.5: Use of an oscilloscope to measure voltage, frequency and phase',
    subtitle: 'Compare source and capacitor waveforms in a 45° RC lag network',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'With $R_1 = 1\\,\\text{k}\\Omega$ and $C_1 = 3.18\\,\\mu\\text{F}$ at 50 Hz, $X_C \\approx 1\\,\\text{k}\\Omega = R_1$. Thus the capacitor waveform lags the source by $45^\\circ$ and drops to $V_m / \\sqrt{2} \\approx 7.07\\,\\text{V}$ peak.',
    modes: {
      explore: {
        title: 'Measure Amplitude & Phase Lag',
        objective: 'Inspect the 50 Hz input (10 V peak) and capacitor output (~7.07 V peak, 45° lag).',
        instructions: [
          'Run the simulation and compare the peak amplitude of `V1` (10 V) and `C1` (~7.07 V).',
          'Note that one full period spans 20 ms, so 45° phase lag equals 2.5 ms.',
        ],
        hints: ['45° / 360° × 20 ms = 2.5 ms delay between zero crossings.'],
        starterCircuit: buildLab27_5({ id: 'l27_5_exp', name: '27.5 Scope Phase Lag', capacitance: 3.18e-6 }),
        solutionCircuit: buildLab27_5({ id: 'l27_5_exp_s', name: '27.5 Scope Phase Lag', capacitance: 3.18e-6 }),
        goals: [
          { id: 'g1', description: 'Capacitor C1 peak voltage is ~7.07 V', kind: 'peak_voltage', componentLabel: 'C1', min: 5.5, max: 8.5, unit: 'V' },
        ],
      },
      build: {
        title: 'Build the 45° Lag Network',
        objective: 'Add shunt capacitor `C1` (`3.18 µF`) across the voltmeter to create a 45° phase shift at 50 Hz.',
        instructions: [
          'Place `C1` (`3.18 µF`) vertically in parallel with `VM1`.',
          'Confirm peak voltage across `C1` falls to ~7.07 V.',
        ],
        hints: ['$C = 1/(2\\pi \\times 50 \\times 1000) \\approx 3.18\\,\\mu\\text{F}$.'],
        starterCircuit: buildLab27_5({ id: 'l27_5_bld', name: '27.5 Build Starter', capacitance: 3.18e-6, includeC: false }),
        solutionCircuit: buildLab27_5({ id: 'l27_5_bld_s', name: '27.5 Build Solution', capacitance: 3.18e-6, includeC: true }),
        goals: [
          { id: 'g1', description: 'Capacitor C1 is installed', kind: 'component_present', componentLabel: 'C1', componentType: 'capacitor' },
          { id: 'g2', description: 'Peak voltage across C1 is ~7.07 V', kind: 'peak_voltage', componentLabel: 'C1', min: 5.5, max: 8.5, unit: 'V' },
        ],
      },
      troubleshoot: {
        title: 'Correct Excessive Phase Lag',
        objective: 'Fix the oversized capacitor so output returns to ~7.07 V peak (45° lag).',
        instructions: [
          'Inspect `C1` — it is currently `31.8 µF` (10× too large).',
          'Change `C1` to `3.18 µF`.',
        ],
        hints: ['At 31.8 µF, XC = 100 Ω so output collapses to ~1 V peak.'],
        starterCircuit: buildLab27_5({ id: 'l27_5_trb', name: '27.5 Wrong Cap', capacitance: 3.18e-5 }),
        solutionCircuit: buildLab27_5({ id: 'l27_5_trb_s', name: '27.5 Fixed Cap', capacitance: 3.18e-6 }),
        goals: [
          { id: 'g1', description: 'Peak voltage across C1 restored to ~5.5–8.5 V', kind: 'peak_voltage', componentLabel: 'C1', min: 5.5, max: 8.5, unit: 'V' },
        ],
      },
    },
  },

  // 27.6
  {
    id: 'lab_27_6_bridge_rectifier',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.6',
    title: 'Experiment 27.6: Use of an oscilloscope with a bridge rectifier',
    subtitle: 'Compare unsmoothed pulsating d.c. and capacitor-smoothed output waveforms',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    theoryRecap:
      'A four-diode bridge conducts two diodes per half-cycle, converting a.c. into full-wave pulsating d.c. at twice the supply frequency (100 Hz ripple on 50 Hz mains). Peak output is $V_m - 2V_D \\approx 13.6\\,\\text{V}$ for a 15 V peak input. Adding a reservoir capacitor dramatically reduces ripple.',
    modes: {
      explore: {
        title: 'Observe Smoothed Full-Wave Output',
        objective: 'Run the bridge rectifier with `C1 = 100 µF` and inspect the d.c. load waveform across `RL`.',
        instructions: [
          'Run the simulation and observe `RL` voltage reaching ~13.6 V peak with low ripple.',
          'Check that both half-cycles charge `C1` (100 Hz ripple frequency).',
        ],
        hints: ['Removing C1 reveals the unsmoothed 100 Hz double-humped full-wave rectified sine wave.'],
        starterCircuit: buildLab27_6({ id: 'l27_6_exp', name: '27.6 Smoothed Bridge', includeCap: true }),
        solutionCircuit: buildLab27_6({ id: 'l27_6_exp_s', name: '27.6 Smoothed Bridge', includeCap: true }),
        goals: [
          { id: 'g1', description: 'Smoothing capacitor C1 is present', kind: 'component_present', componentLabel: 'C1', componentType: 'capacitor' },
          { id: 'g2', description: 'Peak rectified voltage across RL is ~11–15 V', kind: 'peak_voltage', componentLabel: 'RL', min: 11, max: 15, unit: 'V' },
        ],
      },
      build: {
        title: 'Smooth the Unsmoothed Bridge Output',
        objective: 'Add a 100 µF smoothing capacitor `C1` across load resistor `RL`.',
        instructions: [
          'First observe the unsmoothed full-wave pulsating waveform across `RL`.',
          'Add capacitor `C1` (`100 µF`) in parallel with `RL` (between DC+ and DC− rails).',
          'Verify `RL` maintains ~12–14 V peak with reduced ripple.',
        ],
        hints: ['Connect C1 pin a to the top DC+ rail and pin b to the bottom DC− ground rail.'],
        starterCircuit: buildLab27_6({ id: 'l27_6_bld', name: '27.6 Unsmoothed Bridge', includeCap: false }),
        solutionCircuit: buildLab27_6({ id: 'l27_6_bld_s', name: '27.6 Smoothed Bridge', includeCap: true }),
        goals: [
          { id: 'g1', description: 'Reservoir capacitor C1 is added', kind: 'component_present', componentLabel: 'C1', componentType: 'capacitor' },
          { id: 'g2', description: 'Rectified output across RL reaches ~11–15 V peak', kind: 'peak_voltage', componentLabel: 'RL', min: 11, max: 15, unit: 'V' },
        ],
      },
      troubleshoot: {
        title: 'Find the Reversed Bridge Diode',
        objective: 'Fix the incorrectly oriented diode in the bridge rectifier.',
        instructions: [
          'Compare all four diode directions — both left diodes and both right diodes must point UP toward the DC+ rail.',
          'Rotate `D1` by 180° (from `90°` to `270°`) so its cathode (`k`) connects to DC+.',
        ],
        hints: ['D1 is currently reversed, shorting the positive half-cycle across the source.'],
        starterCircuit: buildLab27_6({ id: 'l27_6_trb', name: '27.6 Reversed D1 Fault', includeCap: true, reversedD1: true }),
        solutionCircuit: buildLab27_6({ id: 'l27_6_trb_s', name: '27.6 Repaired Bridge', includeCap: true, reversedD1: false }),
        goals: [
          { id: 'g1', description: 'Load RL peak voltage restored to ~11–15 V', kind: 'peak_voltage', componentLabel: 'RL', min: 11, max: 15, unit: 'V' },
        ],
      },
    },
  },

  // 27.7
  {
    id: 'lab_27_7_coil_inductance',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.7',
    title: 'Experiment 27.7: Measurement of the inductance of a coil',
    subtitle: 'Determine L from series impedance Z = √(R² + XL²) at 50 Hz',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'A practical coil has winding resistance $R_c$ and inductance $L$. At 50 Hz with $R_c = 30\\,\\Omega$ and $L = 0.127\\,\\text{H}$, $X_L \\approx 40\\,\\Omega$ and $Z = 50\\,\\Omega$. On a 10 V peak source, $V_R = 6\\,\\text{V}$ and $V_L = 8\\,\\text{V}$ peak.',
    modes: {
      explore: {
        title: 'Measure Coil Reactance',
        objective: 'Confirm the 3-4-5 voltage triangle ($V_R = 6\\,\\text{V}$, $V_L = 8\\,\\text{V}$, $V_S = 10\\,\\text{V}$).',
        instructions: [
          'Run the simulation and compare peak voltage across `Rc` (~6 V) and `L1` (~8 V).',
          'Note that $\\sqrt{6^2 + 8^2} = 10\\,\\text{V}$, confirming quadrature phase.',
        ],
        hints: ['From $X_L = (V_L / V_R) R_c = 40\\,\\Omega$, calculate $L = X_L / (2\\pi f) \\approx 0.127\\,\\text{H}$.'],
        starterCircuit: buildLab27_7({ id: 'l27_7_exp', name: '27.7 Coil Impedance', inductance: 0.127 }),
        solutionCircuit: buildLab27_7({ id: 'l27_7_exp_s', name: '27.7 Coil Impedance', inductance: 0.127 }),
        goals: [
          { id: 'g1', description: 'Coil resistance Rc peak voltage is ~6 V', kind: 'peak_voltage', componentLabel: 'Rc', min: 4.5, max: 7.5, unit: 'V' },
          { id: 'g2', description: 'Coil inductance L1 peak voltage is ~8 V', kind: 'peak_voltage', componentLabel: 'L1', min: 6.5, max: 9.5, unit: 'V' },
        ],
      },
      build: {
        title: 'Insert the Inductive Component L1',
        objective: 'Add inductor `L1` (`127 mH`) in series with `Rc` (`30 Ω`) to model the practical coil.',
        instructions: [
          'Replace the right-side short wire with inductor `L1` (`0.127 H`).',
          'Verify `Rc` drops from 10 V to ~6 V peak while `L1` sees ~8 V peak.',
        ],
        hints: ['Use 90° rotation for L1 between Rc pin b and V1 pin n.'],
        starterCircuit: buildLab27_7({ id: 'l27_7_bld', name: '27.7 Pure R Starter', inductance: 0.127, includeL: false }),
        solutionCircuit: buildLab27_7({ id: 'l27_7_bld_s', name: '27.7 Practical Coil', inductance: 0.127, includeL: true }),
        goals: [
          { id: 'g1', description: 'Inductor L1 is present in series', kind: 'component_present', componentLabel: 'L1', componentType: 'inductor' },
          { id: 'g2', description: 'Inductor L1 peak voltage is ~6.5–9.5 V', kind: 'peak_voltage', componentLabel: 'L1', min: 6.5, max: 9.5, unit: 'V' },
        ],
      },
      troubleshoot: {
        title: 'Fix Shorted / Undersized Coil Turns',
        objective: 'Adjust coil inductance L1 to restore the expected 8 V inductive drop.',
        instructions: [
          'Check `L1` — it is currently 10× too small (`12.7 mH`), mimicking shorted turns.',
          'Restore `L1` to `0.127 H` (`127 mH`).',
        ],
        hints: ['XL = 2π(50)(0.127) ≈ 40 Ω.'],
        starterCircuit: buildLab27_7({ id: 'l27_7_trb', name: '27.7 Shorted Coil', inductance: 0.0127 }),
        solutionCircuit: buildLab27_7({ id: 'l27_7_trb_s', name: '27.7 Restored Coil', inductance: 0.127 }),
        goals: [
          { id: 'g1', description: 'L1 peak voltage restored to ~6.5–9.5 V', kind: 'peak_voltage', componentLabel: 'L1', min: 6.5, max: 9.5, unit: 'V' },
        ],
      },
    },
  },

  // 27.8
  {
    id: 'lab_27_8_series_resonance',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.8',
    title: 'Experiment 27.8: Series a.c. circuit and resonance',
    subtitle: 'Locate minimum impedance and voltage magnification across L and C',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'At series resonance ($X_L = X_C$), net reactance cancels leaving $Z = R$, current peaks, and $V_L = V_C = Q \\cdot V_{\\text{supply}}$.',
    modes: {
      explore: {
        title: 'Explore Series Resonance at 50 Hz',
        objective: 'Observe near-resonance operation for `R1 = 20 Ω`, `L1 = 0.1 H`, `C1 = 100 µF`.',
        instructions: [
          'Verify `R1` sees nearly the full 10 V peak source voltage.',
          'Notice `L1` and `C1` each exceed 10 V due to reactive magnification.',
        ],
        hints: ['$X_L = 31.4\\,\\Omega$, $X_C = 31.8\\,\\Omega$ at 50 Hz.'],
        starterCircuit: buildLab27_8({ id: 'l27_8_exp', name: '27.8 Series Resonance', capacitance: 1e-4 }),
        solutionCircuit: buildLab27_8({ id: 'l27_8_exp_s', name: '27.8 Series Resonance', capacitance: 1e-4 }),
        goals: [
          { id: 'g1', description: 'Resistor R1 peak voltage is ~8–11 V at resonance', kind: 'peak_voltage', componentLabel: 'R1', min: 7.5, max: 11.5, unit: 'V' },
        ],
      },
      build: {
        title: 'Tune the Series Circuit with C1',
        objective: 'Add capacitor `C1` (`100 µF`) to bring the RL series branch into resonance at 50 Hz.',
        instructions: [
          'Place `C1` (`100 µF`) vertically from `L1` pin b to `V1` negative.',
          'Confirm `R1` peak voltage climbs close to 10 V.',
        ],
        hints: ['At resonance, L1 and C1 cancel each other out.'],
        starterCircuit: buildLab27_8({ id: 'l27_8_bld', name: '27.8 Untuned RL', capacitance: 1e-4, includeC: false }),
        solutionCircuit: buildLab27_8({ id: 'l27_8_bld_s', name: '27.8 Tuned RLC', capacitance: 1e-4, includeC: true }),
        goals: [
          { id: 'g1', description: 'Capacitor C1 is present', kind: 'component_present', componentLabel: 'C1', componentType: 'capacitor' },
          { id: 'g2', description: 'R1 peak voltage hits ~7.5–11.5 V', kind: 'peak_voltage', componentLabel: 'R1', min: 7.5, max: 11.5, unit: 'V' },
        ],
      },
      troubleshoot: {
        title: 'Fix Detuned Capacitance',
        objective: 'Restore resonance by fixing C1 so R1 returns near 10 V peak.',
        instructions: [
          'Check `C1` — it is currently `10 µF` instead of `100 µF`.',
          'Set `C1` to `100 µF` (`0.0001 F`).',
        ],
        hints: ['Larger C decreases XC to match XL ≈ 31.4 Ω.'],
        starterCircuit: buildLab27_8({ id: 'l27_8_trb', name: '27.8 Detuned', capacitance: 1e-5 }),
        solutionCircuit: buildLab27_8({ id: 'l27_8_trb_s', name: '27.8 Retuned', capacitance: 1e-4 }),
        goals: [
          { id: 'g1', description: 'R1 peak voltage restored to ~7.5–11.5 V', kind: 'peak_voltage', componentLabel: 'R1', min: 7.5, max: 11.5, unit: 'V' },
        ],
      },
    },
  },

  // 27.9
  {
    id: 'lab_27_9_parallel_resonance',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.9',
    title: 'Experiment 27.9: Parallel a.c. circuit and resonance',
    subtitle: 'Examine a practical coil in parallel with a tuning capacitor (rejector circuit)',
    difficulty: 'advanced',
    estimatedMinutes: 15,
    theoryRecap:
      'In a parallel resonant circuit, the capacitor supplies leading current opposing the lagging coil current. Total line current drops to a minimum while both branches share the full supply voltage.',
    modes: {
      explore: {
        title: 'Explore Parallel Rejector Branches',
        objective: 'Verify both the coil branch (`R1`+`L1`) and shunt capacitor (`C1`) sit across 12 V peak.',
        instructions: [
          'Confirm peak voltage across `C1` matches the 12 V source.',
          'Note how a practical coil requires both resistance and inductance in series.',
        ],
        hints: ['Check that peak voltage across C1 is ~12 V.'],
        starterCircuit: buildLab27_9({ id: 'l27_9_exp', name: '27.9 Parallel Resonance' }),
        solutionCircuit: buildLab27_9({ id: 'l27_9_exp_s', name: '27.9 Parallel Resonance' }),
        goals: [
          { id: 'g1', description: 'Shunt capacitor C1 is connected', kind: 'component_present', componentLabel: 'C1', componentType: 'capacitor' },
          { id: 'g2', description: 'C1 peak voltage matches supply (~12 V)', kind: 'peak_voltage', componentLabel: 'C1', targetValue: 12, tolerancePercent: 10, unit: 'V' },
        ],
      },
      build: {
        title: 'Add Parallel Tuning Capacitor',
        objective: 'Install `C1` (`100 µF`) in parallel with the coil branch (`R1`+`L1`).',
        instructions: [
          'Place capacitor `C1` (`100 µF`) vertically to the right of the coil.',
          'Wire its top pin to the top supply rail and bottom pin to the ground rail.',
        ],
        hints: ['C1 shares the same 12 V peak supply as the R1-L1 branch.'],
        starterCircuit: buildLab27_9({ id: 'l27_9_bld', name: '27.9 Coil Only', includeC: false }),
        solutionCircuit: buildLab27_9({ id: 'l27_9_bld_s', name: '27.9 Parallel LC', includeC: true }),
        goals: [
          { id: 'g1', description: 'Capacitor C1 is present', kind: 'component_present', componentLabel: 'C1', componentType: 'capacitor' },
          { id: 'g2', description: 'C1 peak voltage reaches ~12 V', kind: 'peak_voltage', componentLabel: 'C1', targetValue: 12, tolerancePercent: 10, unit: 'V' },
        ],
      },
      troubleshoot: {
        title: 'Reconnect Open Capacitor Lead',
        objective: 'Repair the broken top feed wire to C1 to restore parallel resonance.',
        instructions: [
          'Inspect the top supply rail between `R1` pin a and `C1` pin a.',
          'Reconnect the missing wire and confirm `C1` reaches ~12 V peak.',
        ],
        hints: ['Wire R1 pin a directly to C1 pin a.'],
        starterCircuit: buildLab27_9({ id: 'l27_9_trb', name: '27.9 Open Cap Wire', brokenCapWire: true }),
        solutionCircuit: buildLab27_9({ id: 'l27_9_trb_s', name: '27.9 Repaired', brokenCapWire: false }),
        goals: [
          { id: 'g1', description: 'C1 peak voltage restored to ~12 V', kind: 'peak_voltage', componentLabel: 'C1', targetValue: 12, tolerancePercent: 10, unit: 'V' },
        ],
      },
    },
  },

  // 27.10
  {
    id: 'lab_27_10_rc_charge_discharge',
    chapterNumber: 27,
    isPracticalLab: true,
    practicalCode: '27.10',
    title: 'Experiment 27.10: Charging and discharging a capacitor',
    subtitle: 'Toggle an SPDT switch between charging (+10 V) and discharging (0 V) through R1',
    difficulty: 'beginner',
    estimatedMinutes: 15,
    theoryRecap:
      'With `R1 = 100 Ω` and `C1 = 10 µF`, $\\tau = RC = 1\\,\\text{ms}$. Setting `SW1` to NO (1) charges `C1` exponentially to 10 V; toggling `SW1` to NC (0) discharges `C1` exponentially back to 0 V.',
    modes: {
      explore: {
        title: 'Observe Charge & Discharge Cycles',
        objective: 'Run with `SW1` in Charge (NO = 1) to watch `C1` rise to 10 V, then toggle to Discharge (NC = 0).',
        instructions: [
          'Start the simulation with `SW1` in position `1` (NO = Charge).',
          'Watch `C1` charge toward 10 V ($5\\tau = 5\\,\\text{ms}$).',
          'Toggle `SW1` to position `0` (NC = Discharge) to observe exponential decay.',
        ],
        hints: ['At t = τ = 1 ms, C1 reaches 6.32 V charging or 3.68 V discharging.'],
        starterCircuit: buildLab27_10({ id: 'l27_10_exp', name: '27.10 Charge/Discharge', switchPos: 1 }),
        solutionCircuit: buildLab27_10({ id: 'l27_10_exp_s', name: '27.10 Charge/Discharge', switchPos: 1 }),
        goals: [
          { id: 'g1', description: 'Capacitor C1 charges toward 10 V', kind: 'peak_voltage', componentLabel: 'C1', min: 8, max: 11, unit: 'V' },
        ],
      },
      build: {
        title: 'Connect the Storage Capacitor C1',
        objective: 'Install `C1` (`10 µF`) between `R1` pin b and the ground rail.',
        instructions: [
          'Place capacitor `C1` (`10 µF`) vertically at the right side.',
          'Wire `R1` pin b to `C1` pin a, and `C1` pin b to `V1` negative.',
          'Verify `C1` charges toward 10 V.',
        ],
        hints: ['Keep SW1 set to position 1 (NO = Charge).'],
        starterCircuit: buildLab27_10({ id: 'l27_10_bld', name: '27.10 Missing C1', switchPos: 1, includeC: false }),
        solutionCircuit: buildLab27_10({ id: 'l27_10_bld_s', name: '27.10 Complete', switchPos: 1, includeC: true }),
        goals: [
          { id: 'g1', description: 'Capacitor C1 is present', kind: 'component_present', componentLabel: 'C1', componentType: 'capacitor' },
          { id: 'g2', description: 'C1 charges toward 10 V', kind: 'peak_voltage', componentLabel: 'C1', min: 8, max: 11, unit: 'V' },
        ],
      },
      troubleshoot: {
        title: 'Capacitor Stuck in Discharge Mode',
        objective: 'Diagnose why C1 stays at 0 V and switch it into the charging position.',
        instructions: [
          'Inspect `SW1` — it is currently set to position `0` (NC, tied to ground).',
          'Switch `SW1` to position `1` (NO, tied to +10 V).',
        ],
        hints: ['Position 1 connects R1 to the positive terminal of V1.'],
        starterCircuit: buildLab27_10({ id: 'l27_10_trb', name: '27.10 Stuck Discharge', switchPos: 0 }),
        solutionCircuit: buildLab27_10({ id: 'l27_10_trb_s', name: '27.10 Charging Restored', switchPos: 1 }),
        goals: [
          { id: 'g1', description: 'C1 charges toward 10 V', kind: 'peak_voltage', componentLabel: 'C1', min: 8, max: 11, unit: 'V' },
        ],
      },
    },
  },
];

// ---------------------------------------------------------------------------
// CHAPTER 27 (Overview + links to all 10 interactive labs)
// ---------------------------------------------------------------------------
export const CHAPTER_27: Chapter = {
  number: 27,
  partNumber: 5,
  title: 'Practical laboratory experiments',
  subtitle: 'All 10 official hands-on experiments (27.1–27.10) in interactive virtual bench mode',
  summary:
    'Brings theory alive through ten structured laboratory experiments covering Ohm’s law, series–parallel d.c. circuits, superposition, Thévenin’s theorem, oscilloscope voltage/frequency/phase measurement, bridge rectification, coil inductance, series/parallel a.c. resonance, and RC transients.',
  learningObjectives: [
    'Wire ammeters in series and voltmeters in parallel accurately without short-circuiting sources.',
    'Experimentally verify Ohm’s law, KVL, KCL, Superposition, and Thévenin’s theorem.',
    'Use an oscilloscope to measure peak amplitude, periodic time, phase shift, and rectifier ripple.',
    'Observe coil impedance, series/parallel resonance, and exponential RC charging/discharging curves.',
  ],
  estimatedMinutes: 150,
  presetIds: ['ohms_law', 'full_bridge_rectifier_smoothed', 'series_rlc_resonance'],
  labIds: PRACTICAL_LABS_27.map((l) => l.id),
  sections: [
    {
      id: 'ch27_s1',
      title: 'How to Use the Virtual Laboratory Bench',
      body: 'Every experiment (27.1–27.10) offers three progressive modes: **Explore** (pre-wired reference circuit to observe theory in action), **Build** (complete a partial schematic to satisfy automated measurement goals), and **Troubleshoot** (diagnose and fix an injected real-world fault such as an open wire, wrong component value, or reversed diode).',
      keyTakeaways: [
        'Always verify a ground reference (`GND`) exists before running nodal simulation.',
        'Record measured values at steady state and compare against theoretical calculations.',
      ],
    },
    {
      id: 'ch27_s2',
      title: 'Summary of All 10 Official Experiments',
      body: '**D.C. Experiments:** 27.1 Ohm’s law, 27.2 Series–parallel d.c. circuit, 27.3 Superposition theorem, 27.4 Thévenin’s theorem.\n\n**Oscilloscope & Rectification:** 27.5 Voltage, frequency and phase measurement, 27.6 Full-wave bridge rectifier (smoothed vs. unsmoothed).\n\n**A.C. & Transients:** 27.7 Inductance of a coil, 27.8 Series a.c. resonance, 27.9 Parallel a.c. resonance, 27.10 Charging and discharging a capacitor.',
    },
    {
      id: 'ch27_s3',
      title: 'Measurement Best Practices & Safety',
      body: 'Never connect an **ammeter** directly across a voltage source — its low internal resistance causes a dead short. Never forget to isolate **ground references** on floating a.c. bridge rectifier inputs: placing a second ground on the a.c. input shorts a diode directly across the supply.',
      callout: {
        kind: 'warning',
        title: 'Single Ground Rule for Bridge Rectifiers',
        content:
          'In Experiment 27.6, `GND` sits strictly on the DC− rail after the bridge. Placing a ground on `V1` negative would short-circuit diode `D4`.',
      },
    },
  ],
  workedExamples: [
    {
      id: 'ch27_we1',
      title: 'Error Check: Theoretical vs. Measured Coil Inductance (Exp. 27.7)',
      problem:
        'During Experiment 27.7 at 50 Hz, a coil shows $V_R = 6.0\\,\\text{V}$ across its $30\\,\\Omega$ resistance and $V_L = 8.0\\,\\text{V}$ across its inductive reactance. Determine $L$.',
      given: ['f = 50 Hz', 'R = 30 Ω', 'VR = 6.0 V', 'VL = 8.0 V'],
      steps: [
        'Current: $I = V_R / R = 6.0 / 30 = 0.2\\,\\text{A}$.',
        'Inductive reactance: $X_L = V_L / I = 8.0 / 0.2 = 40\\,\\Omega$.',
        'Inductance: $L = X_L / (2\\pi f) = 40 / (100\\pi) \\approx 0.1273\\,\\text{H}$ (127.3 mH).',
      ],
      answer: 'L ≈ 127.3 mH',
    },
    {
      id: 'ch27_we2',
      title: 'Bridge Rectifier Peak Output Drop (Exp. 27.6)',
      problem:
        'A 15 V peak sinusoidal source drives a silicon full-wave bridge rectifier feeding a $1\\,\\text{k}\\Omega$ load. Estimate the peak voltage delivered across the load.',
      given: ['Vm = 15 V', '2 silicon diodes in series (0.7 V each)'],
      steps: [
        'Two diodes conduct on every half-cycle, dropping $2 \\times 0.7 = 1.4\\,\\text{V}$.',
        'Peak load voltage: $V_{L,\\text{peak}} = 15 - 1.4 = 13.6\\,\\text{V}$.',
      ],
      answer: 'VL,peak ≈ 13.6 V',
    },
  ],
  flashcards: [
    {
      id: 'ch27_fc1',
      chapterNumber: 27,
      category: 'practical',
      front: 'How are an ammeter and voltmeter connected in Ohm’s law Experiment 27.1?',
      back: 'Ammeter in **series** with the resistor; voltmeter in **parallel** across the resistor.',
    },
    {
      id: 'ch27_fc2',
      chapterNumber: 27,
      category: 'practical',
      front: 'In a silicon full-wave bridge rectifier, how many diodes conduct per half-cycle?',
      back: '**Two** diagonally opposite diodes conduct on each half-cycle, causing a total forward drop of roughly $1.4\\,\\text{V}$.',
    },
    {
      id: 'ch27_fc3',
      chapterNumber: 27,
      category: 'practical',
      front: 'What is the ripple frequency of a full-wave rectifier fed from 50 Hz mains?',
      back: '**100 Hz** (twice the mains frequency).',
    },
    {
      id: 'ch27_fc4',
      chapterNumber: 27,
      category: 'practical',
      front: 'In Experiment 27.5, what time delay represents a 45° phase lag at 50 Hz?',
      back: '$\\frac{45^\\circ}{360^\\circ} \\times 20\\,\\text{ms} = 2.5\\,\\text{ms}$.',
    },
    {
      id: 'ch27_fc5',
      chapterNumber: 27,
      category: 'practical',
      front: 'In Experiment 27.10, how long does a capacitor take to reach ~99% charge?',
      back: 'Approximately **$5\\tau = 5RC$** seconds.',
    },
  ],
  quiz: [
    {
      id: 'ch27_q1',
      chapterNumber: 27,
      type: 'mcq',
      difficulty: 'easy',
      prompt: 'Connecting an ideal ammeter in parallel directly across a d.c. voltage source will cause:',
      options: ['An accurate voltage reading', 'Zero current flow', 'A short circuit / excessive current', 'No change in the circuit'],
      correctIndex: 2,
      explanation: 'Ammeters have very low internal resistance; placing one across a voltage source creates a dangerous short circuit.',
    },
    {
      id: 'ch27_q2',
      chapterNumber: 27,
      type: 'numeric',
      difficulty: 'medium',
      prompt: 'In Experiment 27.6, a 15 V peak sine wave feeds a silicon bridge rectifier (0.7 V drop per diode). What is the approximate peak output across the load (in V)?',
      correctValue: 13.6,
      tolerancePercent: 3,
      unit: 'V',
      explanation: 'Two diodes conduct in series: 15 − (2 × 0.7) = 13.6 V.',
    },
    {
      id: 'ch27_q3',
      chapterNumber: 27,
      type: 'numeric',
      difficulty: 'easy',
      prompt: 'What is the fundamental ripple frequency at the output of a full-wave bridge rectifier connected to a 50 Hz a.c. supply (in Hz)?',
      correctValue: 100,
      tolerancePercent: 1,
      unit: 'Hz',
      explanation: 'Both half-cycles invert to the same polarity, doubling ripple frequency to 2 × 50 = 100 Hz.',
    },
    {
      id: 'ch27_q4',
      chapterNumber: 27,
      type: 'numeric',
      difficulty: 'medium',
      prompt: 'In Experiment 27.10, if R1 = 100 Ω and C1 = 10 µF, how long is 5 time constants (5τ) in milliseconds?',
      correctValue: 5,
      tolerancePercent: 2,
      unit: 'ms',
      explanation: 'τ = 100 × 10e-6 = 1 ms, so 5τ = 5 ms.',
    },
  ],
};
