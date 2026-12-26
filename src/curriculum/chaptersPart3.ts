import { getComponentPinPositions } from '../engine/componentCatalog';
import type {
  CircuitComponent,
  CircuitDocument,
  ComponentType,
  Rotation,
  Wire,
  WirePoint,
} from '../engine/types';
import type { Chapter, LabChallenge, PartMeta } from './types';

// ---------------------------------------------------------------------------
// Self-contained exact-pin circuit helpers (no dependency on presets.ts)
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
  return {
    id,
    points: [pinOf(compA, pinA), ...midpoints, pinOf(compB, pinB)],
  };
}

function makeDoc(
  id: string,
  name: string,
  description: string,
  components: CircuitComponent[],
  wires: Wire[],
  extra?: Pick<CircuitDocument, 'stepSize' | 'timeScale'>,
): CircuitDocument {
  return { id, name, description, components, wires, ...extra };
}

// ---------------------------------------------------------------------------
// Ch 15 Circuit: Thévenin & Maximum Power Transfer (V1=24V, R1=6Ω, R2=12Ω, RL=4Ω)
// Vth = 16 V, Rth = 4 Ω, matched load RL = 4 Ω -> VL = 8 V, IL = 2 A, PL = 16 W
// ---------------------------------------------------------------------------
function buildCh15Circuit(opts: {
  id: string;
  name: string;
  rlValue: number;
  includeRl: boolean;
  includeWireOpen?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 24 });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 8, 6, 0, { resistance: 6 });
  const r2 = makeComp('r2', 'resistor', 'R2', 12, 8, 90, { resistance: 12 });
  const components: CircuitComponent[] = [v1, gnd, r1, r2];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', r1, 'a'),
    wirePins('w2', r1, 'b', r2, 'a'),
    wirePins('w3', v1, 'n', r2, 'b'),
  ];
  if (opts.includeRl) {
    const rl = makeComp('rl', 'resistor', 'RL', 18, 8, 90, { resistance: opts.rlValue });
    components.push(rl);
    if (!opts.includeWireOpen) {
      wires.push(wirePins('w4', r2, 'a', rl, 'a'));
    }
    wires.push(wirePins('w5', r2, 'b', rl, 'b'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Two-resistor divider network driving load RL for Thévenin and maximum power transfer analysis.',
    components,
    wires,
  );
}

// ---------------------------------------------------------------------------
// Ch 16 Circuit: AC Source Driving Resistive Load
// ---------------------------------------------------------------------------
function buildCh16Circuit(opts: {
  id: string;
  name: string;
  amplitude: number;
  frequency: number;
  resistance: number;
  includeResistor?: boolean;
  brokenReturn?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: opts.amplitude,
    frequency: opts.frequency,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const vm1 = makeComp('vm1', 'voltmeter', 'VM1', 18, 8, 90);
  const components: CircuitComponent[] = [v1, gnd, vm1];
  const wires: Wire[] = [];

  if (opts.includeResistor !== false) {
    const r1 = makeComp('r1', 'resistor', 'R1', 12, 8, 90, { resistance: opts.resistance });
    components.push(r1);
    wires.push(
      wirePins('w1', v1, 'p', r1, 'a'),
      wirePins('w2', r1, 'a', vm1, 'a'),
      wirePins('w3', vm1, 'b', r1, 'b'),
    );
    if (!opts.brokenReturn) {
      wires.push(wirePins('w4', r1, 'b', v1, 'n'));
    }
  } else {
    wires.push(wirePins('w1', v1, 'p', vm1, 'a'), wirePins('w2', vm1, 'b', v1, 'n'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Single-phase sinusoidal source supplying a resistive load with voltmeter.',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

// ---------------------------------------------------------------------------
// Ch 17 Circuit: Series RLC Circuit near Resonance at 50 Hz
// R=20Ω, L=0.1H (XL=31.42Ω), C=100µF (XC=31.83Ω), Vp=10V
// ---------------------------------------------------------------------------
function buildCh17Circuit(opts: {
  id: string;
  name: string;
  resistance: number;
  inductance: number;
  capacitance: number;
  frequency?: number;
  includeC?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: 10,
    frequency: opts.frequency ?? 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 8, 6, 0, { resistance: opts.resistance });
  const l1 = makeComp('l1', 'inductor', 'L1', 14, 6, 0, { inductance: opts.inductance });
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
    'Single-phase series R-L-C circuit demonstrating reactive voltage magnification near resonance.',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

// ---------------------------------------------------------------------------
// Ch 18 Circuit: Parallel RLC Circuit
// ---------------------------------------------------------------------------
function buildCh18Circuit(opts: {
  id: string;
  name: string;
  resistance: number;
  inductance: number;
  capacitance: number;
  includeCap?: boolean;
  disconnectedL?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: 12,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 10, 8, 90, { resistance: opts.resistance });
  const l1 = makeComp('l1', 'inductor', 'L1', 16, 8, 90, { inductance: opts.inductance });
  const components: CircuitComponent[] = [v1, gnd, r1, l1];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', r1, 'a'),
    wirePins('w2', v1, 'n', r1, 'b'),
    wirePins('w3', r1, 'b', l1, 'b'),
  ];
  if (!opts.disconnectedL) {
    wires.push(wirePins('w4', r1, 'a', l1, 'a'));
  }
  if (opts.includeCap !== false) {
    const c1 = makeComp('c1', 'capacitor', 'C1', 22, 8, 90, { capacitance: opts.capacitance });
    components.push(c1);
    wires.push(wirePins('w5', l1, 'a', c1, 'a'), wirePins('w6', l1, 'b', c1, 'b'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Parallel R-L-C branch network illustrating power-factor correction and parallel admittance.',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

// ---------------------------------------------------------------------------
// Ch 19 Circuit: Passive RC Low-Pass Filter (fc ≈ 100 Hz with R=1590Ω, C=1µF)
// ---------------------------------------------------------------------------
function buildCh19Circuit(opts: {
  id: string;
  name: string;
  frequency: number;
  resistance: number;
  capacitance: number;
  includeCap?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: 10,
    frequency: opts.frequency,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 10, 6, 0, { resistance: opts.resistance });
  const rload = makeComp('rload', 'resistor', 'RL', 20, 8, 90, { resistance: 100000 });
  const components: CircuitComponent[] = [v1, gnd, r1, rload];
  const wires: Wire[] = [wirePins('w1', v1, 'p', r1, 'a')];
  if (opts.includeCap !== false) {
    const c1 = makeComp('c1', 'capacitor', 'C1', 14, 8, 90, { capacitance: opts.capacitance });
    components.push(c1);
    wires.push(
      wirePins('w2', r1, 'b', c1, 'a'),
      wirePins('w3', c1, 'a', rload, 'a'),
      wirePins('w4', rload, 'b', c1, 'b'),
      wirePins('w5', c1, 'b', v1, 'n'),
    );
  } else {
    wires.push(wirePins('w2', r1, 'b', rload, 'a'), wirePins('w3', rload, 'b', v1, 'n'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'First-order RC low-pass filter network with high-impedance load probe.',
    components,
    wires,
    { stepSize: 0.0002 },
  );
}

// ---------------------------------------------------------------------------
// Ch 20 Circuit: RC Charging Transient (R=1kΩ, C=1µF -> tau=1ms)
// ---------------------------------------------------------------------------
function buildCh20Circuit(opts: {
  id: string;
  name: string;
  resistance: number;
  capacitance: number;
  switchClosed: number;
  includeSwitch?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 10 });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 11, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 14, 6, 0, { resistance: opts.resistance });
  const c1 = makeComp('c1', 'capacitor', 'C1', 18, 8, 90, { capacitance: opts.capacitance });
  const components: CircuitComponent[] = [v1, gnd, r1, c1];
  const wires: Wire[] = [wirePins('w2', r1, 'b', c1, 'a'), wirePins('w3', c1, 'b', v1, 'n')];
  if (opts.includeSwitch !== false) {
    const sw1 = makeComp('sw1', 'spst_switch', 'SW1', 8, 6, 0, { closed: opts.switchClosed });
    components.push(sw1);
    wires.push(wirePins('w1', v1, 'p', sw1, 'a'), wirePins('w4', sw1, 'b', r1, 'a'));
  } else {
    wires.push(wirePins('w1', v1, 'p', r1, 'a'));
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Series RC d.c. transient charging circuit with series switch.',
    components,
    wires,
    { stepSize: 0.0002 },
  );
}

// ---------------------------------------------------------------------------
// Ch 21 Circuit: Inverting Op-Amp Amplifier (Vin=+1V, Rin=2kΩ, Rf=10kΩ -> Vout=-5V)
// Zero wire crossings: inp routed around left side to GND rail at y=12
// ---------------------------------------------------------------------------
function buildCh21Circuit(opts: {
  id: string;
  name: string;
  vin: number;
  rin: number;
  rf: number;
  includeRf?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 10, 0, { voltage: opts.vin });
  const gnd = makeComp('gnd', 'ground', 'GND', 4, 13, 0);
  const rin = makeComp('rin', 'resistor', 'Rin', 8, 8, 0, { resistance: opts.rin });
  const u1 = makeComp('u1', 'opamp', 'U1', 16, 7, 0, { gain: 100000, vRail: 15 });
  const rl = makeComp('rl', 'resistor', 'RL', 22, 9, 90, { resistance: 10000 });
  const components: CircuitComponent[] = [v1, gnd, rin, u1, rl];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', rin, 'a', [{ x: 4, y: 8 }]),
    wirePins('w2', rin, 'b', u1, 'inn', [{ x: 12, y: 8 }]),
    // Non-inverting input routed around the left with zero crossings to ground
    wirePins('w3', u1, 'inp', v1, 'n', [
      { x: 14, y: 5 },
      { x: 2, y: 5 },
      { x: 2, y: 12 },
    ]),
    wirePins('w4', u1, 'out', rl, 'a', [{ x: 20, y: 7 }]),
    wirePins('w5', rl, 'b', v1, 'n', [{ x: 22, y: 12 }]),
  ];
  if (opts.includeRf !== false) {
    const rf = makeComp('rf', 'resistor', 'Rf', 16, 10, 0, { resistance: opts.rf });
    components.push(rf);
    wires.push(
      wirePins('w6', rin, 'b', rf, 'a', [
        { x: 12, y: 8 },
        { x: 12, y: 10 },
      ]),
      wirePins('w7', rf, 'b', u1, 'out', [
        { x: 20, y: 10 },
        { x: 20, y: 7 },
      ]),
    );
  }
  return makeDoc(
    opts.id,
    opts.name,
    'Inverting operational amplifier with virtual-earth summing junction.',
    components,
    wires,
  );
}

// ---------------------------------------------------------------------------
// PART 3 METADATA
// ---------------------------------------------------------------------------
export const PART_3_META: PartMeta = {
  number: 3,
  title: 'Further Electrical Principles & Circuit Theory',
  subtitle: 'Chapters 15–21: D.c. theorems, single-phase a.c., filters, transients & op-amps',
  chapterNumbers: [15, 16, 17, 18, 19, 20, 21],
  description:
    'Bridges foundational d.c. circuits to analytical network theorems, sinusoidal steady-state phasor analysis, frequency-selective filter networks, exponential RC/RL transients, and operational amplifier building blocks.',
  revisionTestId: 'rev_test_4',
};

// ---------------------------------------------------------------------------
// PART 3 CHAPTER LABS (3-mode: explore, build, troubleshoot)
// ---------------------------------------------------------------------------
export const LABS_PART_3: LabChallenge[] = [
  {
    id: 'lab_ch15_thevenin',
    chapterNumber: 15,
    title: 'Thévenin Equivalent & Maximum Power Transfer',
    subtitle: 'Find Vth and Rth, then match RL to maximise load power',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'Any linear two-terminal d.c. network reduces to an equivalent voltage source $V_{th}$ in series with $R_{th}$. Maximum power transfers to a variable load when $R_L = R_{th}$, yielding $P_{max} = V_{th}^2 / (4 R_{th})$.',
    modes: {
      explore: {
        title: 'Observe Matched Load Power',
        objective: 'Measure the voltage, current, and power delivered to the matched 4 Ω load.',
        instructions: [
          'Run the simulation on the 24 V divider network ($R_1 = 6\\,\\Omega$, $R_2 = 12\\,\\Omega$).',
          'Note that $V_{th} = 24 \\times 12 / (6 + 12) = 16\\,\\text{V}$ and $R_{th} = 6 \\parallel 12 = 4\\,\\Omega$.',
          'Verify that with $R_L = 4\\,\\Omega$, load voltage drops to exactly half of $V_{th}$ (8 V) and load power hits 16 W.',
        ],
        hints: [
          'Half-open-circuit voltage is the classic signature of a matched load.',
          'Try temporarily changing RL to 2 Ω or 8 Ω and compare power — both give less than 16 W.',
        ],
        starterCircuit: buildCh15Circuit({
          id: 'ch15_exp',
          name: 'Thévenin Matched Load',
          rlValue: 4,
          includeRl: true,
        }),
        solutionCircuit: buildCh15Circuit({
          id: 'ch15_exp_sol',
          name: 'Thévenin Matched Load',
          rlValue: 4,
          includeRl: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Load voltage across RL equals 8.0 V',
            kind: 'component_voltage',
            componentLabel: 'RL',
            targetValue: 8,
            tolerancePercent: 5,
            unit: 'V',
          },
          {
            id: 'g2',
            description: 'Load power dissipated in RL equals 16.0 W',
            kind: 'component_power',
            componentLabel: 'RL',
            targetValue: 16,
            tolerancePercent: 5,
            unit: 'W',
          },
        ],
      },
      build: {
        title: 'Match the Load for Maximum Power',
        objective: 'Add and size load resistor RL so it receives maximum power from the divider.',
        instructions: [
          'Compute $R_{th}$ looking back from the right-hand terminals with $V_1$ shorted.',
          'Place resistor `RL` across the output terminals in parallel with `R2`.',
          'Set `RL` to match $R_{th}$ and verify $P_L = 16\\,\\text{W}$.',
        ],
        hints: [
          'With V1 shorted, R1 (6 Ω) and R2 (12 Ω) are in parallel: $6 \\times 12 / 18 = 4\\,\\Omega$.',
          'Connect RL between the top node of R2 and the bottom ground rail.',
        ],
        starterCircuit: buildCh15Circuit({
          id: 'ch15_bld',
          name: 'Thévenin Build Starter',
          rlValue: 4,
          includeRl: false,
        }),
        solutionCircuit: buildCh15Circuit({
          id: 'ch15_bld_sol',
          name: 'Thévenin Build Solution',
          rlValue: 4,
          includeRl: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Load resistor RL is present',
            kind: 'component_present',
            componentLabel: 'RL',
            componentType: 'resistor',
          },
          {
            id: 'g2',
            description: 'RL receives 16 W (maximum power transfer)',
            kind: 'component_power',
            componentLabel: 'RL',
            targetValue: 16,
            tolerancePercent: 5,
            unit: 'W',
          },
          {
            id: 'g3',
            description: 'Load current through RL is 2 A',
            kind: 'component_current',
            componentLabel: 'RL',
            targetValue: 2,
            tolerancePercent: 5,
            unit: 'A',
          },
        ],
      },
      troubleshoot: {
        title: 'Restore Full Load Power',
        objective: 'Diagnose why RL receives 0 W and restore maximum power transfer.',
        instructions: [
          'Inspect the connection between the divider output node (`R2` top) and `RL`.',
          'Also check whether `RL` has drifted away from $R_{th}$.',
          'Repair the fault so `RL` draws 2 A and dissipates 16 W.',
        ],
        hints: [
          'One top wire feeding RL is missing (open circuit).',
          'Confirm RL is set to 4 Ω once reconnected.',
        ],
        starterCircuit: buildCh15Circuit({
          id: 'ch15_trb',
          name: 'Thévenin Faulty Circuit',
          rlValue: 12,
          includeRl: true,
          includeWireOpen: true,
        }),
        solutionCircuit: buildCh15Circuit({
          id: 'ch15_trb_sol',
          name: 'Thévenin Repaired Circuit',
          rlValue: 4,
          includeRl: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Voltage across RL is 8.0 V',
            kind: 'component_voltage',
            componentLabel: 'RL',
            targetValue: 8,
            tolerancePercent: 5,
            unit: 'V',
          },
          {
            id: 'g2',
            description: 'Power dissipated in RL is 16.0 W',
            kind: 'component_power',
            componentLabel: 'RL',
            targetValue: 16,
            tolerancePercent: 5,
            unit: 'W',
          },
        ],
      },
    },
  },
  {
    id: 'lab_ch16_ac_waveforms',
    chapterNumber: 16,
    title: 'Sinusoidal Voltage, RMS & Peak Measurements',
    subtitle: 'Verify the relationship between peak amplitude and r.m.s. on an AC resistive load',
    difficulty: 'beginner',
    estimatedMinutes: 10,
    theoryRecap:
      'For a pure sine wave $v(t) = V_m \\sin(\\omega t)$, the r.m.s. value is $V_{rms} = V_m / \\sqrt{2} \\approx 0.7071\\,V_m$, and the average (mean) value over a half-cycle is $V_{avg} = 2V_m / \\pi \\approx 0.637\\,V_m$.',
    modes: {
      explore: {
        title: 'Inspect a 50 Hz Sine Wave',
        objective: 'Observe a 10 V peak, 50 Hz sinusoidal source feeding a 100 Ω resistor.',
        instructions: [
          'Run the simulation and inspect the waveform across `R1`.',
          'Note that one full period takes $T = 1/50 = 20\\,\\text{ms}$.',
          'Verify peak voltage across `R1` is 10 V ($V_{rms} \\approx 7.07\\,\\text{V}$).',
        ],
        hints: ['Check the peak voltage readout on the oscilloscope trace for R1.'],
        starterCircuit: buildCh16Circuit({
          id: 'ch16_exp',
          name: 'AC Waveform Explore',
          amplitude: 10,
          frequency: 50,
          resistance: 100,
        }),
        solutionCircuit: buildCh16Circuit({
          id: 'ch16_exp_sol',
          name: 'AC Waveform Explore',
          amplitude: 10,
          frequency: 50,
          resistance: 100,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Peak voltage across R1 is approximately 10 V',
            kind: 'peak_voltage',
            componentLabel: 'R1',
            targetValue: 10,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Add a Matched Resistive Load',
        objective: 'Connect a 100 Ω load resistor `R1` across the 10 V peak AC supply.',
        instructions: [
          'Place resistor `R1` (100 Ω) vertically between the top and bottom rails.',
          'Keep voltmeter `VM1` in parallel to monitor the terminal waveform.',
          'Confirm peak voltage across `R1` matches the 10 V source.',
        ],
        hints: ['Connect V1(+) to R1 pin a and R1 pin b back to V1(−).'],
        starterCircuit: buildCh16Circuit({
          id: 'ch16_bld',
          name: 'AC Build Starter',
          amplitude: 10,
          frequency: 50,
          resistance: 100,
          includeResistor: false,
        }),
        solutionCircuit: buildCh16Circuit({
          id: 'ch16_bld_sol',
          name: 'AC Build Solution',
          amplitude: 10,
          frequency: 50,
          resistance: 100,
          includeResistor: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Resistor R1 is connected in the circuit',
            kind: 'component_present',
            componentLabel: 'R1',
            componentType: 'resistor',
          },
          {
            id: 'g2',
            description: 'Peak voltage across R1 reaches ~10 V',
            kind: 'peak_voltage',
            componentLabel: 'R1',
            targetValue: 10,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Fix Open AC Return Path',
        objective: 'Restore the full 10 V peak sinusoidal waveform across R1.',
        instructions: [
          'Run the simulation and notice the abnormal reading on `VM1` and `R1`.',
          'Find the broken return path between `R1` bottom and the AC source.',
          'Reconnect the wire so peak voltage across `R1` is 10 V.',
        ],
        hints: ['Wire R1 pin b directly to V1 pin n (ground rail).'],
        starterCircuit: buildCh16Circuit({
          id: 'ch16_trb',
          name: 'AC Faulty Return',
          amplitude: 10,
          frequency: 50,
          resistance: 100,
          brokenReturn: true,
        }),
        solutionCircuit: buildCh16Circuit({
          id: 'ch16_trb_sol',
          name: 'AC Repaired Circuit',
          amplitude: 10,
          frequency: 50,
          resistance: 100,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Peak voltage across R1 restored to ~10 V',
            kind: 'peak_voltage',
            componentLabel: 'R1',
            targetValue: 10,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
    },
  },
  {
    id: 'lab_ch17_series_ac',
    chapterNumber: 17,
    title: 'Series RLC Resonance & Reactive Magnification',
    subtitle: 'Observe series impedance cancellation near 50 Hz',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'In a series RLC circuit, $Z = \\sqrt{R^2 + (X_L - X_C)^2}$. At resonance $X_L = X_C$ ($f_r = \\frac{1}{2\\pi\\sqrt{LC}}$), impedance is purely resistive ($Z = R$) and capacitor/inductor voltages can exceed the supply voltage by the $Q$-factor.',
    modes: {
      explore: {
        title: 'Observe Near-Resonance Operation',
        objective: 'Simulate a 50 Hz series RLC circuit with $R=20\\,\\Omega$, $L=0.1\\,\\text{H}$, $C=100\\,\\mu\\text{F}$.',
        instructions: [
          'Calculate $X_L = 2\\pi(50)(0.1) = 31.42\\,\\Omega$ and $X_C = 1/(2\\pi(50)(100\\,\\mu\\text{F})) = 31.83\\,\\Omega$.',
          'Notice how $X_L \\approx X_C$, leaving total impedance close to $R = 20\\,\\Omega$.',
          'Inspect peak voltage across `C1` and observe reactive magnification above 10 V.',
        ],
        hints: ['At resonance, $V_C$ can exceed $V_{supply}$ because $Q = X_L / R \\approx 1.57$.'],
        starterCircuit: buildCh17Circuit({
          id: 'ch17_exp',
          name: 'Series RLC Resonance',
          resistance: 20,
          inductance: 0.1,
          capacitance: 1e-4,
        }),
        solutionCircuit: buildCh17Circuit({
          id: 'ch17_exp_sol',
          name: 'Series RLC Resonance',
          resistance: 20,
          inductance: 0.1,
          capacitance: 1e-4,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Capacitor C1 is present in series',
            kind: 'component_present',
            componentLabel: 'C1',
            componentType: 'capacitor',
          },
          {
            id: 'g2',
            description: 'Inductor L1 is present in series',
            kind: 'component_present',
            componentLabel: 'L1',
            componentType: 'inductor',
          },
        ],
      },
      build: {
        title: 'Complete the Series RLC Loop',
        objective: 'Add capacitor C1 (100 µF) to bring the RL circuit into resonance at 50 Hz.',
        instructions: [
          'Place capacitor `C1` (100 µF) vertically on the right side.',
          'Wire `L1` pin b to `C1` pin a, and `C1` pin b back to `V1` negative.',
          'Verify all three passive components (`R1`, `L1`, `C1`) form one closed series loop.',
        ],
        hints: ['Use 90° rotation for C1 so pin a connects to L1 and pin b connects to ground.'],
        starterCircuit: buildCh17Circuit({
          id: 'ch17_bld',
          name: 'Series RLC Starter',
          resistance: 20,
          inductance: 0.1,
          capacitance: 1e-4,
          includeC: false,
        }),
        solutionCircuit: buildCh17Circuit({
          id: 'ch17_bld_sol',
          name: 'Series RLC Solution',
          resistance: 20,
          inductance: 0.1,
          capacitance: 1e-4,
          includeC: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Capacitor C1 is wired into the loop',
            kind: 'component_present',
            componentLabel: 'C1',
            componentType: 'capacitor',
          },
          {
            id: 'g2',
            description: 'Peak voltage across R1 is at least 5 V',
            kind: 'peak_voltage',
            componentLabel: 'R1',
            min: 5,
            max: 12,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Re-tune a Detuned RLC Circuit',
        objective: 'Fix the incorrect capacitance value that knocked the circuit off 50 Hz resonance.',
        instructions: [
          'Check the capacitance of `C1` — it is 10× too small, making $X_C \\gg X_L$.',
          'Update `C1` to `100 µF` (`0.0001 F`) so $X_C \\approx X_L$ at 50 Hz.',
          'Verify peak voltage across `R1` rises back near 10 V.',
        ],
        hints: ['With C1 = 10 µF, XC = 318 Ω which chokes the current heavily.'],
        starterCircuit: buildCh17Circuit({
          id: 'ch17_trb',
          name: 'Detuned Series RLC',
          resistance: 20,
          inductance: 0.1,
          capacitance: 1e-5,
        }),
        solutionCircuit: buildCh17Circuit({
          id: 'ch17_trb_sol',
          name: 'Re-tuned Series RLC',
          resistance: 20,
          inductance: 0.1,
          capacitance: 1e-4,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Resistor R1 sees near-full source peak voltage (~10 V)',
            kind: 'peak_voltage',
            componentLabel: 'R1',
            min: 6,
            max: 12,
            unit: 'V',
          },
        ],
      },
    },
  },
  {
    id: 'lab_ch18_parallel_ac',
    chapterNumber: 18,
    title: 'Parallel AC Branches & Power-Factor Correction',
    subtitle: 'Add a shunt capacitor to cancel inductive lagging current',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'In a parallel RLC network, every branch shares the supply voltage. Adding a parallel capacitor supplies leading reactive current ($I_C$) that opposes the lagging reactive current ($I_L$), raising power factor toward unity.',
    modes: {
      explore: {
        title: 'Explore Parallel RLC Branches',
        objective: 'Observe equal peak voltage across parallel resistive, inductive, and capacitive branches.',
        instructions: [
          'Run the simulation on the 12 V peak, 50 Hz parallel RLC circuit.',
          'Notice `R1`, `L1`, and `C1` all experience the exact same supply voltage.',
          'Compare the phase relationships of $I_R$, $I_L$ (lagging 90°), and $I_C$ (leading 90°).',
        ],
        hints: ['Check that peak voltage across R1 is ~12 V.'],
        starterCircuit: buildCh18Circuit({
          id: 'ch18_exp',
          name: 'Parallel RLC Explore',
          resistance: 100,
          inductance: 0.1,
          capacitance: 1e-4,
        }),
        solutionCircuit: buildCh18Circuit({
          id: 'ch18_exp_sol',
          name: 'Parallel RLC Explore',
          resistance: 100,
          inductance: 0.1,
          capacitance: 1e-4,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Parallel capacitor C1 is connected',
            kind: 'component_present',
            componentLabel: 'C1',
            componentType: 'capacitor',
          },
          {
            id: 'g2',
            description: 'Peak voltage across R1 is ~12 V',
            kind: 'peak_voltage',
            componentLabel: 'R1',
            targetValue: 12,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Add Power-Factor Correction Capacitor',
        objective: 'Install a 100 µF shunt capacitor across the parallel RL load.',
        instructions: [
          'Place capacitor `C1` (100 µF) vertically to the right of `L1`.',
          'Connect `C1` top pin to the shared supply rail and bottom pin to ground.',
          'Confirm all three branches share the 12 V peak supply.',
        ],
        hints: ['C1 connects between L1 pin a and L1 pin b.'],
        starterCircuit: buildCh18Circuit({
          id: 'ch18_bld',
          name: 'Parallel RL Starter',
          resistance: 100,
          inductance: 0.1,
          capacitance: 1e-4,
          includeCap: false,
        }),
        solutionCircuit: buildCh18Circuit({
          id: 'ch18_bld_sol',
          name: 'Parallel RLC Corrected',
          resistance: 100,
          inductance: 0.1,
          capacitance: 1e-4,
          includeCap: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Correction capacitor C1 is present',
            kind: 'component_present',
            componentLabel: 'C1',
            componentType: 'capacitor',
          },
          {
            id: 'g2',
            description: 'Peak voltage across C1 reaches ~12 V',
            kind: 'peak_voltage',
            componentLabel: 'C1',
            targetValue: 12,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Reconnect Disconnected Inductive Branch',
        objective: 'Restore full supply voltage across inductor L1.',
        instructions: [
          'Inspect the top supply rail connecting `R1` to `L1`.',
          'Reconnect the missing wire so `L1` receives the full 12 V peak AC supply.',
        ],
        hints: ['Wire R1 pin a directly to L1 pin a.'],
        starterCircuit: buildCh18Circuit({
          id: 'ch18_trb',
          name: 'Parallel Faulty Branch',
          resistance: 100,
          inductance: 0.1,
          capacitance: 1e-4,
          disconnectedL: true,
        }),
        solutionCircuit: buildCh18Circuit({
          id: 'ch18_trb_sol',
          name: 'Parallel Repaired',
          resistance: 100,
          inductance: 0.1,
          capacitance: 1e-4,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Peak voltage across L1 is restored to ~12 V',
            kind: 'peak_voltage',
            componentLabel: 'L1',
            targetValue: 12,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
    },
  },
  {
    id: 'lab_ch19_filters',
    chapterNumber: 19,
    title: 'First-Order RC Low-Pass Filter',
    subtitle: 'Observe the −3 dB cut-off frequency at fc = 1/(2πRC)',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'A passive RC low-pass filter passes low frequencies and attenuates high frequencies. Its cut-off frequency is $f_c = \\frac{1}{2\\pi R C}$, where $|V_{out}/V_{in}| = 1/\\sqrt{2} \\approx 0.707$ (−3 dB) and phase lags by 45°.',
    modes: {
      explore: {
        title: 'Measure Output at Cut-Off (100 Hz)',
        objective: 'Confirm that with $R = 1590\\,\\Omega$ and $C = 1\\,\\mu\\text{F}$, output drops to ~7.07 V peak at 100 Hz.',
        instructions: [
          'Run the simulation at the cut-off frequency $f = 100\\,\\text{Hz}$.',
          'Check peak voltage across the high-impedance load `RL` (or `C1`).',
          'Try changing `V1` frequency to 10 Hz (passband) and 1000 Hz (stopband) to see the roll-off.',
        ],
        hints: ['$10 \\times 0.707 = 7.07\\,\\text{V}$ peak at −3 dB.'],
        starterCircuit: buildCh19Circuit({
          id: 'ch19_exp',
          name: 'RC Low-Pass Filter',
          frequency: 100,
          resistance: 1590,
          capacitance: 1e-6,
        }),
        solutionCircuit: buildCh19Circuit({
          id: 'ch19_exp_sol',
          name: 'RC Low-Pass Filter',
          frequency: 100,
          resistance: 1590,
          capacitance: 1e-6,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Shunt capacitor C1 is present',
            kind: 'component_present',
            componentLabel: 'C1',
            componentType: 'capacitor',
          },
          {
            id: 'g2',
            description: 'Output peak voltage across RL is in the −3 dB band (~6–8 V)',
            kind: 'peak_voltage',
            componentLabel: 'RL',
            min: 5.5,
            max: 8.5,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Build a 100 Hz Low-Pass Filter',
        objective: 'Add shunt capacitor C1 (1 µF) to convert the divider into a 100 Hz low-pass filter.',
        instructions: [
          'Place capacitor `C1` (`1 µF`) vertically between `R1` pin b and the ground rail.',
          'Keep `RL` (100 kΩ) connected across the output node as a light load probe.',
          'Verify `RL` peak voltage lies near 7.07 V at 100 Hz.',
        ],
        hints: ['Use $C = 1 / (2\\pi R f_c) = 1 / (2\\pi \\times 1590 \\times 100) \\approx 1\\,\\mu\\text{F}$.'],
        starterCircuit: buildCh19Circuit({
          id: 'ch19_bld',
          name: 'Filter Build Starter',
          frequency: 100,
          resistance: 1590,
          capacitance: 1e-6,
          includeCap: false,
        }),
        solutionCircuit: buildCh19Circuit({
          id: 'ch19_bld_sol',
          name: 'Filter Build Solution',
          frequency: 100,
          resistance: 1590,
          capacitance: 1e-6,
          includeCap: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Shunt capacitor C1 is installed',
            kind: 'component_present',
            componentLabel: 'C1',
            componentType: 'capacitor',
          },
          {
            id: 'g2',
            description: 'Output peak voltage across RL attenuated to ~6–8 V at 100 Hz',
            kind: 'peak_voltage',
            componentLabel: 'RL',
            min: 5.5,
            max: 8.5,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Correct Excessive Attenuation',
        objective: 'Fix the oversized capacitor that dragged the cut-off frequency far below 100 Hz.',
        instructions: [
          'Inspect `C1` — its value is 10× too large (10 µF), placing $f_c$ at 10 Hz.',
          'Change `C1` to `1 µF` so output at 100 Hz returns to ~7.07 V peak.',
        ],
        hints: ['Reducing C1 by a factor of 10 increases fc by a factor of 10.'],
        starterCircuit: buildCh19Circuit({
          id: 'ch19_trb',
          name: 'Filter Wrong Cutoff',
          frequency: 100,
          resistance: 1590,
          capacitance: 1e-5,
        }),
        solutionCircuit: buildCh19Circuit({
          id: 'ch19_trb_sol',
          name: 'Filter Fixed Cutoff',
          frequency: 100,
          resistance: 1590,
          capacitance: 1e-6,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Output peak voltage at 100 Hz restored to ~5.5–8.5 V',
            kind: 'peak_voltage',
            componentLabel: 'RL',
            min: 5.5,
            max: 8.5,
            unit: 'V',
          },
        ],
      },
    },
  },
  {
    id: 'lab_ch20_rc_transient',
    chapterNumber: 20,
    title: 'RC Charging Transient & Time Constant τ',
    subtitle: 'Examine exponential charging $v_C(t) = V(1 - e^{-t/RC})$',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'When a d.c. voltage $V$ is switched across a series $RC$ circuit, capacitor voltage rises exponentially as $v_C(t) = V(1 - e^{-t/\\tau})$ where $\\tau = RC$. After $1\\tau$ it reaches 63.2% of $V$, and after $5\\tau$ it is effectively charged (99.3%).',
    modes: {
      explore: {
        title: 'Observe Exponential Charging',
        objective: 'Simulate capacitor charging with $R = 1\\,\\text{k}\\Omega$, $C = 1\\,\\mu\\text{F}$ ($\\tau = 1\\,\\text{ms}$).',
        instructions: [
          'Run the simulation with `SW1` closed and watch `C1` voltage rise smoothly toward 10 V.',
          'Note $\\tau = 1000 \\times 10^{-6} = 1\\,\\text{ms}$, so $5\\tau = 5\\,\\text{ms}$ reaches full charge.',
        ],
        hints: ['Check that V1 delivers 10 V and SW1 is closed.'],
        starterCircuit: buildCh20Circuit({
          id: 'ch20_exp',
          name: 'RC Charging Explore',
          resistance: 1000,
          capacitance: 1e-6,
          switchClosed: 1,
        }),
        solutionCircuit: buildCh20Circuit({
          id: 'ch20_exp_sol',
          name: 'RC Charging Explore',
          resistance: 1000,
          capacitance: 1e-6,
          switchClosed: 1,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Series capacitor C1 is present',
            kind: 'component_present',
            componentLabel: 'C1',
            componentType: 'capacitor',
          },
          {
            id: 'g2',
            description: 'Capacitor C1 peak voltage reaches near 10 V',
            kind: 'peak_voltage',
            componentLabel: 'C1',
            min: 8,
            max: 11,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Add Switch Control to the RC Circuit',
        objective: 'Wire an SPST switch `SW1` in series between `V1` and `R1` and close it to charge `C1`.',
        instructions: [
          'Insert `SW1` (SPST switch, closed) between `V1` pin p and `R1` pin a.',
          'Run the simulation and verify `C1` charges toward 10 V.',
        ],
        hints: ['Make sure SW1 closed parameter is set to 1 (Closed).'],
        starterCircuit: buildCh20Circuit({
          id: 'ch20_bld',
          name: 'RC Build Starter',
          resistance: 1000,
          capacitance: 1e-6,
          switchClosed: 1,
          includeSwitch: false,
        }),
        solutionCircuit: buildCh20Circuit({
          id: 'ch20_bld_sol',
          name: 'RC Build Solution',
          resistance: 1000,
          capacitance: 1e-6,
          switchClosed: 1,
          includeSwitch: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'SPST switch SW1 is present',
            kind: 'component_present',
            componentLabel: 'SW1',
            componentType: 'spst_switch',
          },
          {
            id: 'g2',
            description: 'Capacitor C1 charges toward 10 V',
            kind: 'peak_voltage',
            componentLabel: 'C1',
            min: 8,
            max: 11,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Capacitor Will Not Charge',
        objective: 'Find why C1 remains at 0 V and initiate charging.',
        instructions: [
          'Inspect switch `SW1` — it is currently left open.',
          'Close `SW1` and confirm `C1` charges toward the 10 V supply.',
        ],
        hints: ['Toggle SW1 from Open (0) to Closed (1).'],
        starterCircuit: buildCh20Circuit({
          id: 'ch20_trb',
          name: 'RC Open Switch Fault',
          resistance: 1000,
          capacitance: 1e-6,
          switchClosed: 0,
          includeSwitch: true,
        }),
        solutionCircuit: buildCh20Circuit({
          id: 'ch20_trb_sol',
          name: 'RC Repaired',
          resistance: 1000,
          capacitance: 1e-6,
          switchClosed: 1,
          includeSwitch: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Capacitor C1 charges toward 10 V',
            kind: 'peak_voltage',
            componentLabel: 'C1',
            min: 8,
            max: 11,
            unit: 'V',
          },
        ],
      },
    },
  },
  {
    id: 'lab_ch21_opamp_inv',
    chapterNumber: 21,
    title: 'Inverting Operational Amplifier (Gain = −5)',
    subtitle: 'Virtual-earth analysis and negative feedback gain setting',
    difficulty: 'advanced',
    estimatedMinutes: 15,
    theoryRecap:
      'For an ideal inverting op-amp, negative feedback forces the inverting input to virtual earth ($v_- \\approx v_+ = 0\\,\\text{V}$). Thus $I_{in} = V_{in}/R_{in} = -V_{out}/R_f$, giving closed-loop voltage gain $A_v = -R_f / R_{in}$.',
    modes: {
      explore: {
        title: 'Verify Inverting Gain of −5',
        objective: 'Observe +1 V input amplified to −5.0 V across load resistor `RL`.',
        instructions: [
          'Run the simulation with $V_1 = +1\\,\\text{V}$, $R_{in} = 2\\,\\text{k}\\Omega$, $R_f = 10\\,\\text{k}\\Omega$.',
          'Check that the inverting pin stays near 0 V (virtual earth).',
          'Confirm output voltage across `RL` equals $-5.0\\,\\text{V}$.',
        ],
        hints: ['$A_v = -R_f / R_{in} = -10\\,\\text{k}\\Omega / 2\\,\\text{k}\\Omega = -5$.'],
        starterCircuit: buildCh21Circuit({
          id: 'ch21_exp',
          name: 'Inverting Op-Amp Explore',
          vin: 1,
          rin: 2000,
          rf: 10000,
        }),
        solutionCircuit: buildCh21Circuit({
          id: 'ch21_exp_sol',
          name: 'Inverting Op-Amp Explore',
          vin: 1,
          rin: 2000,
          rf: 10000,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Load voltage across RL is −5.0 V',
            kind: 'component_voltage',
            componentLabel: 'RL',
            targetValue: -5,
            tolerancePercent: 5,
            unit: 'V',
          },
          {
            id: 'g2',
            description: 'Input resistor current is +0.5 mA',
            kind: 'component_current',
            componentLabel: 'Rin',
            targetValue: 0.0005,
            tolerancePercent: 5,
            unit: 'A',
          },
        ],
      },
      build: {
        title: 'Close the Negative Feedback Loop',
        objective: 'Add feedback resistor Rf = 10 kΩ to tame the open-loop op-amp into a gain-of-(−5) amplifier.',
        instructions: [
          'Place resistor `Rf` (`10 kΩ`) between `U1` inverting input (`inn`) and output (`out`).',
          'Run the simulation and verify the output moves off the saturation rail to −5.0 V.',
        ],
        hints: ['Without Rf, the op-amp acts as a comparator and saturates at −15 V.'],
        starterCircuit: buildCh21Circuit({
          id: 'ch21_bld',
          name: 'Op-Amp Open-Loop Starter',
          vin: 1,
          rin: 2000,
          rf: 10000,
          includeRf: false,
        }),
        solutionCircuit: buildCh21Circuit({
          id: 'ch21_bld_sol',
          name: 'Op-Amp Closed-Loop Solution',
          vin: 1,
          rin: 2000,
          rf: 10000,
          includeRf: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Feedback resistor Rf is present',
            kind: 'component_present',
            componentLabel: 'Rf',
            componentType: 'resistor',
          },
          {
            id: 'g2',
            description: 'Output across RL is regulated to −5.0 V',
            kind: 'component_voltage',
            componentLabel: 'RL',
            targetValue: -5,
            tolerancePercent: 5,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Fix Excessive Closed-Loop Gain',
        objective: 'Adjust Rf to eliminate clipping/wrong gain and restore −5.0 V output.',
        instructions: [
          'Observe the output across `RL` — it is pinned at −15 V rail saturation.',
          'Check `Rf` (currently `40 kΩ`, requesting −20 V with only ±15 V rails).',
          'Reduce `Rf` to `10 kΩ` to restore linear −5.0 V operation.',
        ],
        hints: ['With Rin = 2 kΩ, Rf = 5 × 2 kΩ = 10 kΩ gives Vout = −5 V.'],
        starterCircuit: buildCh21Circuit({
          id: 'ch21_trb',
          name: 'Op-Amp Saturated Fault',
          vin: 1,
          rin: 2000,
          rf: 40000,
        }),
        solutionCircuit: buildCh21Circuit({
          id: 'ch21_trb_sol',
          name: 'Op-Amp Fixed Gain',
          vin: 1,
          rin: 2000,
          rf: 10000,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Output voltage across RL restored to −5.0 V',
            kind: 'component_voltage',
            componentLabel: 'RL',
            targetValue: -5,
            tolerancePercent: 5,
            unit: 'V',
          },
        ],
      },
    },
  },
];

// ---------------------------------------------------------------------------
// CHAPTERS 15–21
// ---------------------------------------------------------------------------
export const CHAPTERS_PART_3: Chapter[] = [
  // ==================== CHAPTER 15 ====================
  {
    number: 15,
    partNumber: 3,
    title: 'D.c. circuit theory',
    subtitle: 'Kirchhoff’s laws, superposition, Thévenin, Norton & maximum power transfer',
    summary:
      'Systematic network theorems allow complex multi-source, multi-mesh d.c. circuits to be analysed cleanly and reduced to simple two-element equivalents for rapid load calculation and optimal power matching.',
    learningObjectives: [
      'Apply Kirchhoff’s current law (KCL) and voltage law (KVL) to solve multi-loop d.c. networks.',
      'Use the superposition theorem to evaluate currents in circuits containing two or more independent sources.',
      'Reduce linear two-terminal networks to Thévenin and Norton equivalents and convert between them.',
      'Calculate the load resistance required for maximum power transfer and evaluate efficiency at match.',
    ],
    estimatedMinutes: 55,
    presetIds: ['thevenin_equivalent', 'kirchhoff_two_source', 'superposition_demo', 'max_power_transfer'],
    labIds: ['lab_ch15_thevenin'],
    sections: [
      {
        id: 'ch15_s1',
        title: 'Kirchhoff’s Laws',
        body: 'Kirchhoff’s two fundamental laws govern every lumped-element network. **Kirchhoff’s current law (KCL)** states that at any junction (node) the algebraic sum of currents entering equals the sum leaving. **Kirchhoff’s voltage law (KVL)** states that around any closed mesh the algebraic sum of source e.m.f.s equals the sum of voltage drops $IR$.',
        formulas: [
          {
            id: 'ch15_f1',
            name: 'Kirchhoff’s Current Law',
            latex: '\\sum I_{\\text{in}} = \\sum I_{\\text{out}}',
            note: 'Conservation of electric charge at a node.',
          },
          {
            id: 'ch15_f2',
            name: 'Kirchhoff’s Voltage Law',
            latex: '\\sum E = \\sum IR',
            note: 'Conservation of energy around any closed loop.',
          },
        ],
        keyTakeaways: [
          'Assign consistent clockwise loop currents before writing KVL equations.',
          'A negative result simply means actual current flows opposite to the assumed arrow.',
        ],
      },
      {
        id: 'ch15_s2',
        title: 'The Superposition Theorem',
        body: 'In any linear network containing multiple independent sources, the current flowing in (or voltage across) any branch equals the algebraic sum of the contributions from each source acting alone. Inactive **voltage sources are replaced by short circuits** (zero internal resistance), while inactive **current sources are replaced by open circuits**.',
        callout: {
          kind: 'warning',
          title: 'Do Not Superpose Power!',
          content:
            'Because $P = I^2 R$ is non-linear, you must sum the individual branch *currents* (or voltages) first, and only then compute total power dissipation.',
        },
        keyTakeaways: [
          'Superposition applies only to linear bilateral elements ($R$, $L$, $C$).',
          'Track current direction carefully for every sub-problem before adding.',
        ],
      },
      {
        id: 'ch15_s3',
        title: 'Thévenin’s and Norton’s Theorems',
        body: 'Any linear network viewed from two terminals $A$–$B$ can be replaced by a **Thévenin equivalent** (open-circuit voltage $E$ in series with $r$) or a **Norton equivalent** (short-circuit current $I_{SC}$ in parallel with the same resistance $r$). Duality allows instant conversion between the two models.',
        formulas: [
          {
            id: 'ch15_f3',
            name: 'Thévenin–Norton Conversion',
            latex: 'I_{SC} = \\frac{E}{r}, \\qquad E = I_{SC}\\,r, \\qquad r_N = r_{Th}',
          },
          {
            id: 'ch15_f4',
            name: 'Load Current (Thévenin)',
            latex: 'I_L = \\frac{E}{r + R_L}',
            unit: 'A',
          },
        ],
      },
      {
        id: 'ch15_s4',
        title: 'Maximum Power Transfer Theorem',
        body: 'When a variable load $R_L$ is connected to a linear source having Thévenin resistance $r$, the power delivered to $R_L$ reaches its maximum when $R_L = r$. At this matched condition half the total power is wasted internally, so power transfer efficiency is exactly 50%.',
        formulas: [
          {
            id: 'ch15_f5',
            name: 'Condition & Maximum Power',
            latex: 'R_L = r, \\qquad P_{\\max} = \\frac{E^2}{4r}',
            unit: 'W',
          },
        ],
        callout: {
          kind: 'bird_note',
          title: 'Matching vs. Utility Efficiency',
          content:
            'Maximum power transfer is vital in audio, RF, and communications stages. Public power grids, however, make source resistance as tiny as possible ($r \\ll R_L$) to achieve near-100% efficiency.',
        },
      },
    ],
    workedExamples: [
      {
        id: 'ch15_we1',
        title: 'Thévenin Equivalent & Matched Load Power',
        problem:
          'A 24 V d.c. supply feeds a series resistor $R_1 = 6\\,\\Omega$ and shunt resistor $R_2 = 12\\,\\Omega$. Find the Thévenin equivalent across $R_2$, the matched load $R_L$, and the maximum power delivered.',
        given: ['V = 24 V', 'R1 = 6 Ω', 'R2 = 12 Ω'],
        steps: [
          'Open-circuit (Thévenin) voltage across R2: $E = V \\cdot \\frac{R_2}{R_1 + R_2} = 24 \\times \\frac{12}{6 + 12} = 16\\,\\text{V}$.',
          'Short the ideal 24 V source to find Thévenin resistance: $r = R_1 \\parallel R_2 = \\frac{6 \\times 12}{6 + 12} = 4\\,\\Omega$.',
          'Maximum power transfer occurs when $R_L = r = 4\\,\\Omega$.',
          'Compute maximum power: $P_{\\max} = \\frac{E^2}{4r} = \\frac{16^2}{4 \\times 4} = \\frac{256}{16} = 16\\,\\text{W}$.',
        ],
        answer: 'E = 16 V, r = 4 Ω, RL = 4 Ω, Pmax = 16 W',
      },
      {
        id: 'ch15_we2',
        title: 'Norton Conversion & Load Current',
        problem:
          'Convert the Thévenin source $E = 20\\,\\text{V}$, $r = 5\\,\\Omega$ into its Norton equivalent and calculate the current flowing through a $15\\,\\Omega$ load resistor.',
        given: ['E = 20 V', 'r = 5 Ω', 'RL = 15 Ω'],
        steps: [
          'Short-circuit current: $I_{SC} = \\frac{E}{r} = \\frac{20}{5} = 4\\,\\text{A}$.',
          'Parallel resistance remains $r = 5\\,\\Omega$.',
          'Apply the current-divider rule with $R_L = 15\\,\\Omega$: $I_L = I_{SC} \\cdot \\frac{r}{r + R_L} = 4 \\times \\frac{5}{5 + 15} = 1\\,\\text{A}$.',
        ],
        answer: 'IN = 4 A in parallel with 5 Ω; IL = 1 A',
      },
    ],
    flashcards: [
      {
        id: 'ch15_fc1',
        chapterNumber: 15,
        category: 'law',
        front: 'State Kirchhoff’s current law (KCL).',
        back: 'At any junction in a network, the sum of currents flowing toward the junction equals the sum flowing away ($\\sum I_{\\text{in}} = \\sum I_{\\text{out}}$).',
      },
      {
        id: 'ch15_fc2',
        chapterNumber: 15,
        category: 'law',
        front: 'How are inactive sources replaced in the Superposition theorem?',
        back: 'Ideal voltage sources become short circuits; ideal current sources become open circuits (retaining internal resistance if present).',
      },
      {
        id: 'ch15_fc3',
        chapterNumber: 15,
        category: 'definition',
        front: 'Define the two parameters of a Thévenin equivalent circuit.',
        back: 'Open-circuit terminal voltage $E$ (or $V_{th}$) in series with the dead-network resistance $r$ (or $R_{th}$).',
      },
      {
        id: 'ch15_fc4',
        chapterNumber: 15,
        category: 'formula',
        front: 'What is the Norton-to-Thévenin conversion formula?',
        back: '$E = I_{SC}\\,r$ and $r_{Th} = r_N$ (same resistance, moved from parallel to series).',
      },
      {
        id: 'ch15_fc5',
        chapterNumber: 15,
        category: 'formula',
        front: 'State the maximum power transfer condition and efficiency.',
        back: '$R_L = r$, yielding $P_{\\max} = E^2 / (4r)$ at exactly 50% efficiency.',
      },
    ],
    quiz: [
      {
        id: 'ch15_q1',
        chapterNumber: 15,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'When applying the superposition theorem, an inactive ideal current source is replaced by:',
        options: ['A short circuit', 'An open circuit', 'A 1 Ω resistor', 'A capacitor'],
        correctIndex: 1,
        explanation: 'An ideal current source has infinite internal resistance, so setting its current to zero leaves an open circuit.',
      },
      {
        id: 'ch15_q2',
        chapterNumber: 15,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A source has a Thévenin e.m.f. of 18 V and internal resistance of 3 Ω. Calculate the maximum power that can be delivered to a purely resistive load (in W).',
        correctValue: 27,
        tolerancePercent: 2,
        unit: 'W',
        hint: 'Use Pmax = E² / (4r).',
        explanation: 'With RL = 3 Ω, Pmax = 18² / (4 × 3) = 324 / 12 = 27 W.',
      },
      {
        id: 'ch15_q3',
        chapterNumber: 15,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A Norton equivalent circuit has ISC = 6 A in parallel with r = 4 Ω. What is the open-circuit voltage of its Thévenin equivalent (in V)?',
        correctValue: 24,
        tolerancePercent: 2,
        unit: 'V',
        explanation: 'E = ISC × r = 6 × 4 = 24 V.',
      },
      {
        id: 'ch15_q4',
        chapterNumber: 15,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'At maximum power transfer from a linear d.c. source to a matched load, the efficiency is:',
        options: ['25%', '50%', '70.7%', '100%'],
        correctIndex: 1,
        explanation: 'When RL = r, equal power is dissipated inside the source and in the load, so efficiency = RL / (r + RL) = 50%.',
      },
      {
        id: 'ch15_q5',
        chapterNumber: 15,
        type: 'circuit',
        difficulty: 'medium',
        prompt: 'Complete the divider network by attaching load resistor RL = 4 Ω so that it extracts maximum power (16 W) from the 24 V divider.',
        starterCircuit: buildCh15Circuit({
          id: 'ch15_q5_c',
          name: 'Ch 15 Quiz Circuit',
          rlValue: 4,
          includeRl: false,
        }),
        goals: [
          {
            id: 'q5g1',
            description: 'Load resistor RL is connected',
            kind: 'component_present',
            componentLabel: 'RL',
            componentType: 'resistor',
          },
          {
            id: 'q5g2',
            description: 'RL dissipates 16 W',
            kind: 'component_power',
            componentLabel: 'RL',
            targetValue: 16,
            tolerancePercent: 5,
            unit: 'W',
          },
        ],
        explanation: 'Rth = 6 || 12 = 4 Ω and Vth = 16 V, so connecting RL = 4 Ω achieves Pmax = 16² / 16 = 16 W.',
      },
    ],
  },

  // ==================== CHAPTER 16 ====================
  {
    number: 16,
    partNumber: 3,
    title: 'Alternating voltages and currents',
    subtitle: 'Generation, period, frequency, r.m.s., mean values, form factor & phase',
    summary:
      'Introduces sinusoidal a.c. quantities generated by rotating coils, defining frequency, period, peak, r.m.s. (effective), mean, form factor, peak factor, and angular phase representation.',
    learningObjectives: [
      'Relate frequency $f$, periodic time $T$, and angular velocity $\\omega$.',
      'Calculate instantaneous, peak, average, and r.m.s. values of sinusoidal waveforms.',
      'Determine form factor and peak factor for standard alternating waveforms.',
      'Interpret phase shift (leading/lagging) and add sinusoids using phasors.',
    ],
    estimatedMinutes: 50,
    presetIds: ['rc_low_pass_filter'],
    visualizerId: 'phasor_sine',
    labIds: ['lab_ch16_ac_waveforms'],
    sections: [
      {
        id: 'ch16_s1',
        title: 'Periodic Time, Frequency & Angular Velocity',
        body: 'An alternating quantity reverses direction periodically. The **periodic time** $T$ is the duration of one complete cycle in seconds, while the **frequency** $f$ is the number of cycles per second in hertz (Hz). Since one cycle equals $2\\pi$ radians, angular velocity is $\\omega = 2\\pi f$.',
        formulas: [
          {
            id: 'ch16_f1',
            name: 'Frequency & Angular Velocity',
            latex: 'f = \\frac{1}{T}, \\qquad \\omega = 2\\pi f',
            unit: 'Hz, rad/s',
          },
          {
            id: 'ch16_f2',
            name: 'General Sinusoid',
            latex: 'v(t) = V_m \\sin(\\omega t \\pm \\phi)',
            unit: 'V',
          },
        ],
      },
      {
        id: 'ch16_s2',
        title: 'Mean, R.M.S., Form Factor & Peak Factor',
        body: 'The **r.m.s. (effective)** value produces the same heating effect in a resistor as an equivalent direct current. For a pure sine wave, r.m.s. is $0.7071\\,V_m$ and half-cycle average is $0.637\\,V_m$. Form factor and peak factor quantify waveform shape.',
        formulas: [
          {
            id: 'ch16_f3',
            name: 'Sinusoidal R.M.S. & Average',
            latex: 'V_{\\text{rms}} = \\frac{V_m}{\\sqrt{2}} \\approx 0.707\\,V_m, \\qquad V_{\\text{avg}} = \\frac{2V_m}{\\pi} \\approx 0.637\\,V_m',
          },
          {
            id: 'ch16_f4',
            name: 'Form Factor & Peak Factor',
            latex: 'k_f = \\frac{V_{\\text{rms}}}{V_{\\text{avg}}} = 1.11, \\qquad k_p = \\frac{V_m}{V_{\\text{rms}}} = 1.414',
            note: 'Values shown are for a pure sine wave.',
          },
        ],
        visualizerId: 'phasor_sine',
      },
      {
        id: 'ch16_s3',
        title: 'Phase Difference & Combination of Waveforms',
        body: 'If $v_2 = V_m \\sin(\\omega t + \\phi)$, then $v_2$ **leads** $v_1 = V_m \\sin(\\omega t)$ by angle $\\phi$; a minus sign denotes **lagging**. Sinusoids of identical frequency may be combined by converting to horizontal/vertical components (phasor addition).',
        keyTakeaways: [
          'Always specify whether a voltage is peak ($V_m$), peak-to-peak ($2V_m$), or r.m.s. ($V$).',
          'Standard mains ratings (e.g. 230 V, 50 Hz) are always quoted as r.m.s. values.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch16_we1',
        title: 'Decoding a Sinusoidal Voltage Equation',
        problem:
          'An alternating voltage is given by $v(t) = 325 \\sin(314.16\\,t - 0.524)\\,\\text{V}$. Find its peak value, r.m.s. value, frequency, period, and phase shift in degrees.',
        given: ['Vm = 325 V', 'ω = 314.16 rad/s', 'φ = −0.524 rad'],
        steps: [
          'Peak value: $V_m = 325\\,\\text{V}$.',
          'R.m.s. value: $V_{\\text{rms}} = \\frac{325}{\\sqrt{2}} \\approx 229.8\\,\\text{V} \\approx 230\\,\\text{V}$.',
          'Frequency: $f = \\frac{\\omega}{2\\pi} = \\frac{314.16}{6.2832} = 50\\,\\text{Hz}$.',
          'Period: $T = \\frac{1}{50} = 0.02\\,\\text{s} = 20\\,\\text{ms}$.',
          'Phase: $-0.524 \\times \\frac{180^\\circ}{\\pi} \\approx -30^\\circ$ (lagging by 30°).',
        ],
        answer: 'Vm = 325 V, Vrms ≈ 230 V, f = 50 Hz, T = 20 ms, phase = −30° (lagging)',
      },
      {
        id: 'ch16_we2',
        title: 'Phasor Addition of Two Currents',
        problem:
          'Two in-quadrature currents $i_1 = 6\\sin(\\omega t)\\,\\text{A}$ and $i_2 = 8\\sin(\\omega t + 90^\\circ)\\,\\text{A}$ meet at a node. Find the resultant current magnitude and phase angle.',
        given: ['I1 = 6 ∠0° A', 'I2 = 8 ∠90° A'],
        steps: [
          'Resolve into components: $I_H = 6\\,\\text{A}$, $I_V = 8\\,\\text{A}$.',
          'Resultant amplitude: $I_R = \\sqrt{6^2 + 8^2} = \\sqrt{100} = 10\\,\\text{A}$.',
          'Phase angle: $\\phi = \\arctan(8/6) = 53.13^\\circ$ leading.',
        ],
        answer: 'iR = 10 sin(ωt + 53.13°) A',
      },
    ],
    flashcards: [
      {
        id: 'ch16_fc1',
        chapterNumber: 16,
        category: 'formula',
        front: 'What is the r.m.s. value of a sine wave with peak $V_m$?',
        back: '$V_{\\text{rms}} = V_m / \\sqrt{2} \\approx 0.7071\\,V_m$.',
      },
      {
        id: 'ch16_fc2',
        chapterNumber: 16,
        category: 'definition',
        front: 'Define form factor of an alternating waveform.',
        back: 'Ratio of r.m.s. value to average (mean) value over a half-cycle ($1.11$ for a sine wave).',
      },
      {
        id: 'ch16_fc3',
        chapterNumber: 16,
        category: 'formula',
        front: 'Calculate the periodic time of a 50 Hz mains waveform.',
        back: '$T = 1 / 50 = 0.02\\,\\text{s} = 20\\,\\text{ms}$.',
      },
      {
        id: 'ch16_fc4',
        chapterNumber: 16,
        category: 'definition',
        front: 'Define peak (crest) factor.',
        back: 'Ratio of maximum (peak) value to r.m.s. value ($\\sqrt{2} \\approx 1.414$ for a sine wave).',
      },
      {
        id: 'ch16_fc5',
        chapterNumber: 16,
        category: 'practical',
        front: 'Why are a.c. mains voltages quoted as r.m.s. rather than peak?',
        back: 'Because the r.m.s. value directly gives the equivalent d.c. voltage that produces the same resistive heating power.',
      },
    ],
    quiz: [
      {
        id: 'ch16_q1',
        chapterNumber: 16,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A sinusoidal voltage has an r.m.s. value of 230 V. Calculate its peak voltage (in V).',
        correctValue: 325.27,
        tolerancePercent: 2,
        unit: 'V',
        explanation: 'Vm = √2 × Vrms = 1.4142 × 230 ≈ 325.3 V.',
      },
      {
        id: 'ch16_q2',
        chapterNumber: 16,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'What is the form factor of a pure sinusoidal waveform?',
        options: ['0.637', '0.707', '1.11', '1.414'],
        correctIndex: 2,
        explanation: 'Form factor = Vrms / Vavg = 0.7071 / 0.6366 = 1.11.',
      },
      {
        id: 'ch16_q3',
        chapterNumber: 16,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Find the periodic time of a 250 Hz sine wave (in ms).',
        correctValue: 4,
        tolerancePercent: 2,
        unit: 'ms',
        explanation: 'T = 1 / 250 = 0.004 s = 4 ms.',
      },
      {
        id: 'ch16_q4',
        chapterNumber: 16,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Two in-phase sinusoidal voltages of equal frequency 10 V rms and 24 V rms are shifted by 90°. Their resultant rms sum is:',
        options: ['14 V', '26 V', '34 V', '17 V'],
        correctIndex: 1,
        explanation: '√(10² + 24²) = √(100 + 576) = √676 = 26 V.',
      },
    ],
  },

  // ==================== CHAPTER 17 ====================
  {
    number: 17,
    partNumber: 3,
    title: 'Single-phase series a.c. circuits',
    subtitle: 'Reactance, impedance, RL/RC/RLC series circuits, resonance & power factor',
    summary:
      'Analyses single-phase resistive, inductive, and capacitive elements in series, introducing complex impedance, phasor diagrams, series resonance, Q-factor, active/reactive/apparent power, and power factor.',
    learningObjectives: [
      'Calculate inductive reactance $X_L$ and capacitive reactance $X_C$ at any frequency.',
      'Determine total impedance $Z$, current $I$, and phase angle $\\phi$ for series RL, RC, and RLC circuits.',
      'Find resonant frequency $f_r$, Q-factor, and bandwidth of a series RLC circuit.',
      'Distinguish between active power ($P$), reactive power ($Q$), apparent power ($S$), and power factor.',
    ],
    estimatedMinutes: 60,
    presetIds: ['series_rlc_resonance'],
    visualizerId: 'phasor_sine',
    labIds: ['lab_ch17_series_ac'],
    sections: [
      {
        id: 'ch17_s1',
        title: 'Pure R, L and C Behaviour in A.C.',
        body: 'In a pure resistor, current and voltage are **in phase**. In a pure inductor, current **lags** voltage by 90° (remember **CIVIL**: in $C$, $I$ leads $V$; in $L$, $V$ leads $I$). In a pure capacitor, current **leads** voltage by 90°.',
        formulas: [
          {
            id: 'ch17_f1',
            name: 'Inductive & Capacitive Reactance',
            latex: 'X_L = 2\\pi f L, \\qquad X_C = \\frac{1}{2\\pi f C}',
            unit: 'Ω',
          },
        ],
        visualizerId: 'phasor_sine',
      },
      {
        id: 'ch17_s2',
        title: 'Series RLC Impedance & Phasor Triangle',
        body: 'Because $V_L$ and $V_C$ act in exact phase opposition (180° apart), the net reactive voltage is $|V_L - V_C|$ and the series impedance combines resistance and net reactance orthogonally.',
        formulas: [
          {
            id: 'ch17_f2',
            name: 'Series RLC Impedance',
            latex: 'Z = \\sqrt{R^2 + (X_L - X_C)^2}, \\qquad \\phi = \\tan^{-1}\\!\\left(\\frac{X_L - X_C}{R}\\right)',
            unit: 'Ω, °',
          },
        ],
      },
      {
        id: 'ch17_s3',
        title: 'Series Resonance & Q-Factor',
        body: 'Series resonance occurs when $X_L = X_C$. Total impedance falls to its minimum value $Z = R$, current peaks at $I = V/R$, and the phase angle is zero (unity power factor). The quality factor $Q$ measures voltage magnification across $L$ and $C$.',
        formulas: [
          {
            id: 'ch17_f3',
            name: 'Resonant Frequency & Q-Factor',
            latex: 'f_r = \\frac{1}{2\\pi\\sqrt{LC}}, \\qquad Q = \\frac{2\\pi f_r L}{R} = \\frac{1}{R}\\sqrt{\\frac{L}{C}}',
          },
        ],
      },
      {
        id: 'ch17_s4',
        title: 'Power Triangle & Power Factor',
        body: 'Only resistance consumes net real (active) power $P$ (W). Reactance exchanges reactive power $Q$ (var) with the source. Their vector sum is apparent power $S$ (VA).',
        formulas: [
          {
            id: 'ch17_f4',
            name: 'Power Triangle Equations',
            latex: 'S = VI,\\quad P = VI\\cos\\phi,\\quad Q = VI\\sin\\phi,\\quad \\text{p.f.} = \\frac{P}{S} = \\cos\\phi',
          },
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch17_we1',
        title: 'Series RLC Impedance & Power Factor',
        problem:
          'A series circuit has $R = 30\\,\\Omega$, $X_L = 70\\,\\Omega$, and $X_C = 30\\,\\Omega$ connected to a 200 V, 50 Hz r.m.s. supply. Find $Z$, $I$, phase angle $\\phi$, and active power $P$.',
        given: ['R = 30 Ω', 'XL = 70 Ω', 'XC = 30 Ω', 'V = 200 V'],
        steps: [
          'Net reactance: $X = X_L - X_C = 70 - 30 = 40\\,\\Omega$ (inductive).',
          'Impedance: $Z = \\sqrt{30^2 + 40^2} = 50\\,\\Omega$.',
          'Current: $I = V / Z = 200 / 50 = 4\\,\\text{A}$.',
          'Phase angle: $\\phi = \\arctan(40/30) = 53.13^\\circ$ lagging; $\\cos\\phi = 0.6$.',
          'Active power: $P = VI\\cos\\phi = 200 \\times 4 \\times 0.6 = 480\\,\\text{W}$ (check: $I^2 R = 16 \\times 30 = 480\\,\\text{W}$).',
        ],
        answer: 'Z = 50 Ω, I = 4 A, φ = 53.13° lagging, P = 480 W',
      },
      {
        id: 'ch17_we2',
        title: 'Resonant Frequency & Voltage Magnification',
        problem:
          'A coil of $R = 10\\,\\Omega$, $L = 100\\,\\text{mH}$ is in series with $C = 10\\,\\mu\\text{F}$ on a 50 V supply. Find $f_r$, resonant current, and capacitor voltage at resonance.',
        given: ['R = 10 Ω', 'L = 0.1 H', 'C = 10 µF', 'V = 50 V'],
        steps: [
          '$f_r = \\frac{1}{2\\pi\\sqrt{0.1 \\times 10^{-5}}} = \\frac{1}{2\\pi(0.001)} \\approx 159.15\\,\\text{Hz}$.',
          'At resonance $Z = R = 10\\,\\Omega$, so $I_r = 50 / 10 = 5\\,\\text{A}$.',
          '$X_L = 2\\pi(159.15)(0.1) = 100\\,\\Omega \\implies V_C = V_L = I_r X_L = 5 \\times 100 = 500\\,\\text{V}$ ($Q = 10$).',
        ],
        answer: 'fr ≈ 159.2 Hz, Ir = 5 A, VC = VL = 500 V (Q = 10)',
      },
    ],
    flashcards: [
      {
        id: 'ch17_fc1',
        chapterNumber: 17,
        category: 'symbol',
        front: 'What does the mnemonic CIVIL represent?',
        back: 'In a **C**apacitor, **I** leads **V**; in an **L** (inductor), **V** leads **I** (both by 90° for ideal components).',
      },
      {
        id: 'ch17_fc2',
        chapterNumber: 17,
        category: 'formula',
        front: 'State the formula for series resonant frequency.',
        back: '$f_r = \\frac{1}{2\\pi\\sqrt{LC}}$ Hz.',
      },
      {
        id: 'ch17_fc3',
        chapterNumber: 17,
        category: 'definition',
        front: 'What is power factor in a single-phase sinusoidal circuit?',
        back: 'Power factor = $\\cos\\phi = P/S = R/Z$ (ratio of active power in W to apparent power in VA).',
      },
      {
        id: 'ch17_fc4',
        chapterNumber: 17,
        category: 'formula',
        front: 'How do $X_L$ and $X_C$ vary as frequency increases?',
        back: '$X_L = 2\\pi f L$ increases linearly; $X_C = 1/(2\\pi f C)$ decreases inversely.',
      },
      {
        id: 'ch17_fc5',
        chapterNumber: 17,
        category: 'practical',
        front: 'What are the SI units of active, reactive, and apparent power?',
        back: 'Watts (W) for active $P$, volt-amperes reactive (var) for reactive $Q$, and volt-amperes (VA) for apparent $S$.',
      },
    ],
    quiz: [
      {
        id: 'ch17_q1',
        chapterNumber: 17,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A series circuit has R = 6 Ω, XL = 14 Ω, and XC = 6 Ω. Find its total impedance (in Ω).',
        correctValue: 10,
        tolerancePercent: 2,
        unit: 'Ω',
        explanation: 'Z = √(6² + (14 − 6)²) = √(36 + 64) = 10 Ω.',
      },
      {
        id: 'ch17_q2',
        chapterNumber: 17,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Calculate the Q-factor at resonance for R = 20 Ω, L = 100 mH, and C = 10 µF.',
        correctValue: 5,
        tolerancePercent: 2,
        unit: '',
        hint: 'Q = (1/R)√(L/C).',
        explanation: 'Q = (1/20)√(0.1 / 1e-5) = (1/20) × 100 = 5.',
      },
      {
        id: 'ch17_q3',
        chapterNumber: 17,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'At series resonance, the supply current and supply voltage are:',
        options: ['90° out of phase', 'In phase (unity power factor)', '180° out of phase', '45° out of phase'],
        correctIndex: 1,
        explanation: 'Since XL = XC, net reactance is zero and Z = R, so phase angle φ = 0°.',
      },
      {
        id: 'ch17_q4',
        chapterNumber: 17,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A single-phase load draws 10 A from a 240 V supply at 0.85 lagging power factor. Calculate the active power consumed (in W).',
        correctValue: 2040,
        tolerancePercent: 2,
        unit: 'W',
        explanation: 'P = VI cosφ = 240 × 10 × 0.85 = 2040 W.',
      },
    ],
  },

  // ==================== CHAPTER 18 ====================
  {
    number: 18,
    partNumber: 3,
    title: 'Single-phase parallel a.c. circuits',
    subtitle: 'Branch currents, admittance, parallel resonance & power-factor improvement',
    summary:
      'Extends sinusoidal steady-state analysis to parallel networks where supply voltage is common across all branches. Covers current phasor summation, parallel resonance (rejector circuits), and shunt capacitor power-factor correction.',
    learningObjectives: [
      'Calculate individual branch currents and total supply current in parallel RL, RC, and RLC circuits.',
      'Use admittance, conductance, and susceptance ($Y = G + jB$) to simplify parallel networks.',
      'Analyse parallel resonance and calculate dynamic resistance $R_D = L/(CR)$.',
      'Size shunt capacitors to improve lagging industrial power factor toward unity.',
    ],
    estimatedMinutes: 55,
    presetIds: ['parallel_rlc_resonance'],
    visualizerId: 'phasor_sine',
    labIds: ['lab_ch18_parallel_ac'],
    sections: [
      {
        id: 'ch18_s1',
        title: 'Parallel Branch Currents & Phasor Summation',
        body: 'In a parallel a.c. circuit, the supply voltage $V$ serves as the horizontal reference phasor. Branch currents add vectorially according to Kirchhoff’s current law: the active (in-phase) components sum arithmetically, while lagging inductive and leading capacitive components oppose each other.',
        formulas: [
          {
            id: 'ch18_f1',
            name: 'Parallel RLC Total Current',
            latex: 'I = \\sqrt{I_R^2 + (I_L - I_C)^2}, \\qquad Z = \\frac{V}{I}',
            unit: 'A, Ω',
          },
        ],
      },
      {
        id: 'ch18_s2',
        title: 'Parallel Resonance (Rejector Circuit)',
        body: 'When a practical coil ($R, L$) is placed in parallel with a capacitor $C$, resonance occurs when the reactive component of coil current equals $I_C$. Total supply current drops to a **minimum** (purely in phase with $V$), while large circulating current bounces between $L$ and $C$.',
        formulas: [
          {
            id: 'ch18_f2',
            name: 'Parallel Resonance & Dynamic Resistance',
            latex: 'f_r = \\frac{1}{2\\pi}\\sqrt{\\frac{1}{LC} - \\frac{R^2}{L^2}}, \\qquad R_D = \\frac{L}{CR}',
            unit: 'Hz, Ω',
          },
        ],
      },
      {
        id: 'ch18_s3',
        title: 'Power-Factor Improvement',
        body: 'Inductive loads (motors, transformers, welding sets) draw excessive lagging current for the same real power, increasing $I^2 R$ cable losses and electricity tariffs. Connecting a shunt capacitor supplies leading reactive power $Q_C = P(\\tan\\phi_1 - \\tan\\phi_2)$ to reduce line current.',
        formulas: [
          {
            id: 'ch18_f3',
            name: 'Power-Factor Correction Capacitance',
            latex: 'C = \\frac{I_C}{2\\pi f V} = \\frac{P(\\tan\\phi_1 - \\tan\\phi_2)}{2\\pi f V^2}',
            unit: 'F',
          },
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch18_we1',
        title: 'Parallel Resonance of a Practical Coil & Capacitor',
        problem:
          'A coil with $R = 20\\,\\Omega$, $L = 0.2\\,\\text{H}$ is connected in parallel with $C = 50\\,\\mu\\text{F}$ across a 200 V supply. Find the dynamic resistance $R_D$ and minimum supply current at resonance.',
        given: ['R = 20 Ω', 'L = 0.2 H', 'C = 50 µF', 'V = 200 V'],
        steps: [
          'Dynamic resistance: $R_D = \\frac{L}{CR} = \\frac{0.2}{50 \\times 10^{-6} \\times 20} = \\frac{0.2}{0.001} = 200\\,\\Omega$.',
          'Supply current at resonance: $I_r = \\frac{V}{R_D} = \\frac{200}{200} = 1.0\\,\\text{A}$ (in phase with supply).',
        ],
        answer: 'RD = 200 Ω, Ir = 1.0 A',
      },
      {
        id: 'ch18_we2',
        title: 'Shunt Capacitor for Power-Factor Improvement',
        problem:
          'A 10 kW, 240 V, 50 Hz single-phase load operates at 0.75 lagging power factor. Determine the shunt capacitor kVAR rating needed to raise power factor to 0.95 lagging.',
        given: ['P = 10 kW', 'cosφ1 = 0.75', 'cosφ2 = 0.95'],
        steps: [
          '$\\phi_1 = \\arccos(0.75) = 41.41^\\circ \\implies \\tan\\phi_1 = 0.8819$.',
          '$\\phi_2 = \\arccos(0.95) = 18.19^\\circ \\implies \\tan\\phi_2 = 0.3287$.',
          'Required capacitor reactive power: $Q_C = P(\\tan\\phi_1 - \\tan\\phi_2) = 10(0.8819 - 0.3287) = 5.53\\,\\text{kvar}$.',
        ],
        answer: 'QC ≈ 5.53 kvar',
      },
    ],
    flashcards: [
      {
        id: 'ch18_fc1',
        chapterNumber: 18,
        category: 'definition',
        front: 'Why is a parallel resonant RLC circuit called a rejector circuit?',
        back: 'Because its impedance is maximum ($R_D = L/(CR)$) and total supply current is minimum at resonance, rejecting signals at $f_r$.',
      },
      {
        id: 'ch18_fc2',
        chapterNumber: 18,
        category: 'formula',
        front: 'Give the dynamic resistance formula at parallel resonance.',
        back: '$R_D = \\frac{L}{CR}$ Ω.',
      },
      {
        id: 'ch18_fc3',
        chapterNumber: 18,
        category: 'practical',
        front: 'What component is normally placed in parallel with industrial motors to improve power factor?',
        back: 'A shunt power capacitor bank supplying leading reactive current to offset lagging magnetising current.',
      },
      {
        id: 'ch18_fc4',
        chapterNumber: 18,
        category: 'definition',
        front: 'Does power-factor correction change the real power $P$ consumed by the load?',
        back: 'No — the motor still takes the same real power $P$ (kW), while apparent power $S$ (kVA) and supply current $I$ decrease.',
      },
      {
        id: 'ch18_fc5',
        chapterNumber: 18,
        category: 'formula',
        front: 'Write the current magnitude formula for an ideal parallel RLC circuit.',
        back: '$I = \\sqrt{I_R^2 + (I_L - I_C)^2}$ A.',
      },
    ],
    quiz: [
      {
        id: 'ch18_q1',
        chapterNumber: 18,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'An ideal parallel RLC circuit draws IR = 6 A, IL = 14 A, and IC = 6 A. Calculate the total supply current (in A).',
        correctValue: 10,
        tolerancePercent: 2,
        unit: 'A',
        explanation: 'I = √(6² + (14 − 6)²) = √(36 + 64) = 10 A.',
      },
      {
        id: 'ch18_q2',
        chapterNumber: 18,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A coil has R = 10 Ω, L = 0.05 H in parallel with C = 25 µF. Find the dynamic resistance RD at parallel resonance (in Ω).',
        correctValue: 200,
        tolerancePercent: 2,
        unit: 'Ω',
        explanation: 'RD = L / (C·R) = 0.05 / (25e-6 × 10) = 200 Ω.',
      },
      {
        id: 'ch18_q3',
        chapterNumber: 18,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'At parallel resonance, the line current drawn from the supply is:',
        options: ['Maximum', 'Minimum and in phase with voltage', 'Zero for a practical coil', '90° lagging'],
        correctIndex: 1,
        explanation: 'Reactive currents cancel at resonance leaving only the small in-phase loss current V / RD.',
      },
      {
        id: 'ch18_q4',
        chapterNumber: 18,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Power-factor improvement of an inductive load is normally achieved by connecting:',
        options: ['A series resistor', 'A shunt capacitor', 'A series inductor', 'A shunt resistor'],
        correctIndex: 1,
        explanation: 'A parallel capacitor draws leading current that cancels the lagging component of load current.',
      },
    ],
  },

  // ==================== CHAPTER 19 ====================
  {
    number: 19,
    partNumber: 3,
    title: 'Filter networks',
    subtitle: 'Low-pass, high-pass, band-pass and band-stop frequency-selective networks',
    summary:
      'Explores passive two-port filter networks that selectively pass desired frequency bands and attenuate unwanted signals using RC, RL, and RLC combinations, characterised by cut-off frequency $f_c$ and decibel attenuation.',
    learningObjectives: [
      'Identify passband, stopband, cut-off frequency ($-3\\,\\text{dB}$), and roll-off rate.',
      'Analyse and design basic RC and RL low-pass and high-pass filter sections.',
      'Distinguish between band-pass (acceptor) and band-stop (rejector/notch) filters.',
      'Express voltage gain and attenuation ratios in decibels (dB).',
    ],
    estimatedMinutes: 45,
    presetIds: ['rc_low_pass_filter'],
    labIds: ['lab_ch19_filters'],
    sections: [
      {
        id: 'ch19_s1',
        title: 'Decibels & the Four Basic Filter Classes',
        body: 'Filters separate wanted signals from noise or interference. The **low-pass** filter transmits frequencies below $f_c$; the **high-pass** filter transmits above $f_c$; the **band-pass** filter passes a window between $f_1$ and $f_2$; and the **band-stop (notch)** filter rejects a narrow band such as 50 Hz mains hum.',
        formulas: [
          {
            id: 'ch19_f1',
            name: 'Voltage Gain in Decibels',
            latex: 'A_v\\,(\\text{dB}) = 20\\log_{10}\\!\\left(\\frac{V_{\\text{out}}}{V_{\\text{in}}}\\right)',
            unit: 'dB',
            note: 'At the cut-off frequency, Vout/Vin = 1/√2 ≈ 0.707, giving −3.01 dB.',
          },
        ],
      },
      {
        id: 'ch19_s2',
        title: 'Low-Pass & High-Pass RC Filters',
        body: 'Swapping the positions of $R$ and $C$ transforms a first-order low-pass filter (output across $C$) into a high-pass filter (output across $R$). Both share the same −3 dB corner frequency $f_c = 1/(2\\pi RC)$ and roll off at $20\\,\\text{dB/decade}$ ($6\\,\\text{dB/octave}$) deep in the stopband.',
        formulas: [
          {
            id: 'ch19_f2',
            name: 'RC Cut-Off Frequency',
            latex: 'f_c = \\frac{1}{2\\pi R C}',
            unit: 'Hz',
          },
          {
            id: 'ch19_f3',
            name: 'Transfer Magnitudes',
            latex: '\\left|\\frac{V_{\\text{out}}}{V_{\\text{in}}}\\right|_{\\text{LP}} = \\frac{1}{\\sqrt{1 + (f/f_c)^2}}, \\qquad \\left|\\frac{V_{\\text{out}}}{V_{\\text{in}}}\\right|_{\\text{HP}} = \\frac{1}{\\sqrt{1 + (f_c/f)^2}}',
          },
        ],
      },
      {
        id: 'ch19_s3',
        title: 'Band-Pass & Band-Stop (Notch) Filters',
        body: 'A series RLC resonant circuit taking output across $R$ creates a **band-pass** filter centred at $f_r$. Taking output across $L$ and $C$ together creates a **band-stop (notch)** filter that suppresses $f_r$. Bandwidth between the −3 dB points is $BW = f_2 - f_1 = f_r / Q$.',
        formulas: [
          {
            id: 'ch19_f4',
            name: 'Bandwidth & Selectivity',
            latex: 'BW = f_2 - f_1 = \\frac{f_r}{Q}',
            unit: 'Hz',
          },
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch19_we1',
        title: 'Designing an Audio RC Low-Pass Filter',
        problem:
          'An RC low-pass filter uses $R = 1.59\\,\\text{k}\\Omega$ and $C = 1\\,\\mu\\text{F}$. Calculate its cut-off frequency and the output voltage magnitude at 1 kHz for a 10 V input.',
        given: ['R = 1590 Ω', 'C = 1 µF', 'Vin = 10 V', 'f = 1000 Hz'],
        steps: [
          'Cut-off frequency: $f_c = \\frac{1}{2\\pi \\times 1590 \\times 10^{-6}} \\approx 100.1\\,\\text{Hz}$.',
          'At 1 kHz ($f/f_c \\approx 10$): $|V_{\\text{out}}| = \\frac{10}{\\sqrt{1 + 10^2}} = \\frac{10}{\\sqrt{101}} \\approx 0.995\\,\\text{V}$.',
          'Attenuation in dB: $20\\log_{10}(0.0995) \\approx -20.0\\,\\text{dB}$ (confirming 20 dB/decade roll-off).',
        ],
        answer: 'fc ≈ 100 Hz; Vout ≈ 0.995 V (−20 dB) at 1 kHz',
      },
      {
        id: 'ch19_we2',
        title: 'Band-Pass Filter Bandwidth',
        problem:
          'A radio band-pass filter resonates at $f_r = 455\\,\\text{kHz}$ with a quality factor $Q = 50$. Calculate its −3 dB bandwidth and approximate upper and lower cut-off frequencies.',
        given: ['fr = 455 kHz', 'Q = 50'],
        steps: [
          '$BW = f_r / Q = 455 / 50 = 9.1\\,\\text{kHz}$.',
          'For high $Q$, cut-offs are symmetric: $f_1 \\approx 455 - 4.55 = 450.45\\,\\text{kHz}$, $f_2 \\approx 455 + 4.55 = 459.55\\,\\text{kHz}$.',
        ],
        answer: 'BW = 9.1 kHz (f1 ≈ 450.45 kHz, f2 ≈ 459.55 kHz)',
      },
    ],
    flashcards: [
      {
        id: 'ch19_fc1',
        chapterNumber: 19,
        category: 'formula',
        front: 'What is the cut-off frequency formula for a first-order RC filter?',
        back: '$f_c = \\frac{1}{2\\pi R C}$ Hz.',
      },
      {
        id: 'ch19_fc2',
        chapterNumber: 19,
        category: 'definition',
        front: 'By how many dB does output drop at the cut-off frequency $f_c$?',
        back: 'Approximately $-3\\,\\text{dB}$ (voltage drops to $0.707$ of passband level, power drops by half).',
      },
      {
        id: 'ch19_fc3',
        chapterNumber: 19,
        category: 'formula',
        front: 'State the stopband roll-off rate of a first-order passive filter.',
        back: '$20\\,\\text{dB/decade}$ (or $6\\,\\text{dB/octave}$).',
      },
      {
        id: 'ch19_fc4',
        chapterNumber: 19,
        category: 'definition',
        front: 'Which filter type suppresses a narrow band like 50 Hz mains hum?',
        back: 'A band-stop (rejector or notch) filter.',
      },
      {
        id: 'ch19_fc5',
        chapterNumber: 19,
        category: 'formula',
        front: 'How is bandwidth related to resonant frequency and Q-factor?',
        back: '$BW = f_r / Q$.',
      },
    ],
    quiz: [
      {
        id: 'ch19_q1',
        chapterNumber: 19,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Calculate the −3 dB cut-off frequency of an RC filter with R = 10 kΩ and C = 15.9 nF (in Hz).',
        correctValue: 1001,
        tolerancePercent: 3,
        unit: 'Hz',
        explanation: 'fc = 1 / (2π × 10000 × 15.9e-9) ≈ 1001 Hz (≈ 1 kHz).',
      },
      {
        id: 'ch19_q2',
        chapterNumber: 19,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'At the cut-off frequency of a low-pass RC filter, output voltage is what fraction of input voltage?',
        options: ['0.500', '0.637', '0.707', '0.900'],
        correctIndex: 2,
        explanation: '1/√2 ≈ 0.7071 corresponds to −3 dB (half power).',
      },
      {
        id: 'ch19_q3',
        chapterNumber: 19,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'Convert a voltage gain ratio of Vout/Vin = 0.1 into decibels (dB).',
        correctValue: -20,
        tolerancePercent: 2,
        unit: 'dB',
        explanation: '20 log10(0.1) = 20 × (−1) = −20 dB.',
      },
      {
        id: 'ch19_q4',
        chapterNumber: 19,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'In an RC high-pass filter, the output voltage is taken across:',
        options: ['The capacitor', 'The resistor', 'The input source', 'An inductor'],
        correctIndex: 1,
        explanation: 'High frequencies experience low XC, so nearly all input voltage develops across R.',
      },
    ],
  },

  // ==================== CHAPTER 20 ====================
  {
    number: 20,
    partNumber: 3,
    title: 'D.c. transients',
    subtitle: 'RC charging/discharging and RL current growth/decay exponential responses',
    summary:
      'Analyses the time-domain behaviour of capacitors and inductors immediately after switching d.c. supplies on or off, using time constants $\\tau = RC$ and $\\tau = L/R$.',
    learningObjectives: [
      'Define time constant $\\tau$ for RC and RL circuits and recall the 63.2%, 36.8%, and $5\\tau$ rules.',
      'Calculate instantaneous capacitor voltage and current during charging and discharging.',
      'Calculate instantaneous inductor current and voltage during growth and decay.',
      'Explain practical safety measures for inductive kickback when breaking RL circuits.',
    ],
    estimatedMinutes: 50,
    presetIds: ['rc_charging'],
    labIds: ['lab_ch20_rc_transient'],
    sections: [
      {
        id: 'ch20_s1',
        title: 'RC Charging & Discharging Curves',
        body: 'Capacitor voltage cannot change instantaneously because doing so requires infinite current. When switched across a d.c. source $V$ through resistor $R$, capacitor voltage rises exponentially with time constant $\\tau = RC$. During discharge through $R$, voltage decays from $V$ toward zero at the same rate.',
        formulas: [
          {
            id: 'ch20_f1',
            name: 'RC Charging Equations',
            latex: 'v_C(t) = V\\left(1 - e^{-t/RC}\\right), \\qquad i(t) = \\frac{V}{R}\\,e^{-t/RC}',
            note: 'Time constant τ = RC (s). Steady state ≈ 5τ (99.3%).',
          },
          {
            id: 'ch20_f2',
            name: 'RC Discharging Equation',
            latex: 'v_C(t) = V\\,e^{-t/RC}',
          },
        ],
      },
      {
        id: 'ch20_s2',
        title: 'RL Current Growth & Decay',
        body: 'Inductor current cannot jump instantaneously because changing flux induces an opposing back-e.m.f. ($v_L = L\\,di/dt$). Current grows toward $I_0 = V/R$ with time constant $\\tau = L/R$, reaching 63.2% of final value after $1\\tau$.',
        formulas: [
          {
            id: 'ch20_f3',
            name: 'RL Growth & Time Constant',
            latex: 'i(t) = \\frac{V}{R}\\left(1 - e^{-Rt/L}\\right), \\qquad \\tau = \\frac{L}{R}',
            unit: 'A, s',
          },
        ],
        callout: {
          kind: 'warning',
          title: 'Inductive Switching Surges',
          content:
            'Opening a switch on an energised relay or motor field forces $di/dt$ very large, generating dangerous voltage spikes unless a freewheeling (flyback) diode or discharge resistor provides a decay path.',
        },
      },
      {
        id: 'ch20_s3',
        title: 'Universal Exponential Milestones',
        body: 'All first-order RC and RL transients share identical fractional values at integer multiples of $\\tau$: at $t = 1\\tau$, rising curves reach **63.2%** (falling curves **36.8%**); at $2\\tau$, **86.5%** (13.5%); at $3\\tau$, **95.0%** (5.0%); and at $5\\tau$, **99.3%** (0.7%, considered steady state).',
      },
    ],
    workedExamples: [
      {
        id: 'ch20_we1',
        title: 'RC Charging Voltage After 20 ms',
        problem:
          'A $10\\,\\mu\\text{F}$ capacitor is charged from a 100 V d.c. supply via a $2\\,\\text{k}\\Omega$ resistor. Find the time constant, initial charging current, and capacitor voltage at $t = 20\\,\\text{ms}$.',
        given: ['C = 10 µF', 'R = 2 kΩ', 'V = 100 V', 't = 20 ms'],
        steps: [
          'Time constant: $\\tau = RC = 2000 \\times 10 \\times 10^{-6} = 0.02\\,\\text{s} = 20\\,\\text{ms}$.',
          'Initial current ($t = 0^+$): $I_0 = V / R = 100 / 2000 = 0.05\\,\\text{A} = 50\\,\\text{mA}$.',
          'Since $t = 1\\tau$: $v_C(20\\,\\text{ms}) = 100(1 - e^{-1}) = 100(0.6321) = 63.21\\,\\text{V}$.',
        ],
        answer: 'τ = 20 ms, I0 = 50 mA, vC(20 ms) = 63.2 V',
      },
      {
        id: 'ch20_we2',
        title: 'Time to Reach Steady State in an RL Coil',
        problem:
          'A solenoid has resistance $R = 40\\,\\Omega$ and inductance $L = 0.8\\,\\text{H}$ connected to 120 V d.c. Find its time constant, final steady current, and time to effectively reach steady state ($5\\tau$).',
        given: ['R = 40 Ω', 'L = 0.8 H', 'V = 120 V'],
        steps: [
          'Time constant: $\\tau = L / R = 0.8 / 40 = 0.02\\,\\text{s} = 20\\,\\text{ms}$.',
          'Final steady current: $I = V / R = 120 / 40 = 3.0\\,\\text{A}$.',
          'Steady-state time: $5\\tau = 5 \\times 20\\,\\text{ms} = 100\\,\\text{ms} = 0.1\\,\\text{s}$.',
        ],
        answer: 'τ = 20 ms, I = 3.0 A, steady state ≈ 100 ms',
      },
    ],
    flashcards: [
      {
        id: 'ch20_fc1',
        chapterNumber: 20,
        category: 'formula',
        front: 'Write the time constant formulas for RC and RL circuits.',
        back: '$\\tau_{RC} = RC$ and $\\tau_{RL} = L/R$ (both in seconds).',
      },
      {
        id: 'ch20_fc2',
        chapterNumber: 20,
        category: 'definition',
        front: 'What fraction of final value is reached after exactly $1\\tau$ during charging?',
        back: '63.2% ($1 - e^{-1} = 0.6321$).',
      },
      {
        id: 'ch20_fc3',
        chapterNumber: 20,
        category: 'definition',
        front: 'How many time constants are assumed for a transient to reach steady state?',
        back: '$5\\tau$ (99.3% complete).',
      },
      {
        id: 'ch20_fc4',
        chapterNumber: 20,
        category: 'practical',
        front: 'Why is a flyback diode placed across a d.c. relay coil?',
        back: 'To provide a safe circulating decay path for inductive current when the switch opens, preventing high-voltage arcing.',
      },
      {
        id: 'ch20_fc5',
        chapterNumber: 20,
        category: 'definition',
        front: 'How does an initially uncharged capacitor behave at $t = 0^+$?',
        back: 'Like a short circuit ($v_C = 0$, current limited only by $R$).',
      },
    ],
    quiz: [
      {
        id: 'ch20_q1',
        chapterNumber: 20,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'Calculate the time constant of a 47 kΩ resistor and 100 µF capacitor (in seconds).',
        correctValue: 4.7,
        tolerancePercent: 2,
        unit: 's',
        explanation: 'τ = R × C = 47000 × 100e-6 = 4.7 s.',
      },
      {
        id: 'ch20_q2',
        chapterNumber: 20,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A capacitor charged to 50 V discharges through a resistor. What voltage remains after 1 time constant τ (in V)?',
        correctValue: 18.4,
        tolerancePercent: 2,
        unit: 'V',
        explanation: 'vC(τ) = 50 × e⁻¹ = 50 × 0.3679 ≈ 18.4 V.',
      },
      {
        id: 'ch20_q3',
        chapterNumber: 20,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'Find the time constant of an inductor with L = 0.5 H and R = 25 Ω (in ms).',
        correctValue: 20,
        tolerancePercent: 2,
        unit: 'ms',
        explanation: 'τ = L / R = 0.5 / 25 = 0.02 s = 20 ms.',
      },
      {
        id: 'ch20_q4',
        chapterNumber: 20,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'In steady-state d.c. after 5τ, a fully charged ideal capacitor acts as:',
        options: ['A short circuit', 'An open circuit', 'A 1 Ω resistor', 'A voltage source equal to 0 V'],
        correctIndex: 1,
        explanation: 'Charging current decays exponentially to zero, leaving an open circuit at steady state.',
      },
    ],
  },

  // ==================== CHAPTER 21 ====================
  {
    number: 21,
    partNumber: 3,
    title: 'Operational amplifiers',
    subtitle: 'Inverting, non-inverting, follower, summing, comparator, integrator, differential & DAC/ADC',
    summary:
      'Covers ideal op-amp rules, virtual-earth analysis, and the essential analogue building blocks used in instrumentation, signal conditioning, audio mixing, filtering, and data conversion.',
    learningObjectives: [
      'Apply the two ideal op-amp golden rules under negative feedback.',
      'Derive and apply gain formulas for inverting, non-inverting, voltage-follower, summing, and differential amplifiers.',
      'Explain comparator, integrator, and differentiator circuits in signal processing.',
      'Describe binary-weighted / R-2R DACs and successive-approximation / flash ADCs.',
    ],
    estimatedMinutes: 60,
    presetIds: ['opamp_inverting', 'opamp_non_inverting', 'opamp_summing'],
    labIds: ['lab_ch21_opamp_inv'],
    sections: [
      {
        id: 'ch21_s1',
        title: 'Ideal Op-Amp Rules & Linear Topologies',
        body: 'An ideal operational amplifier has infinite open-loop gain, infinite input impedance, zero output impedance, and infinite bandwidth. With **negative feedback**, two golden rules hold: (1) zero current enters either input ($i_+ = i_- = 0$), and (2) the output drives $v_-$ equal to $v_+$ (**virtual short / virtual earth**).',
        formulas: [
          {
            id: 'ch21_f1',
            name: 'Inverting & Non-Inverting Gain',
            latex: 'A_{v,\\text{inv}} = -\\frac{R_f}{R_{\\text{in}}}, \\qquad A_{v,\\text{non-inv}} = 1 + \\frac{R_f}{R_1}',
          },
          {
            id: 'ch21_f2',
            name: 'Voltage Follower (Buffer)',
            latex: 'V_{\\text{out}} = V_{\\text{in}} \\quad (A_v = 1)',
            note: 'Provides impedance matching with very high Rin and very low Rout.',
          },
        ],
      },
      {
        id: 'ch21_s2',
        title: 'Summing & Differential Amplifiers',
        body: 'Feeding multiple resistors into the virtual-earth inverting node produces a weighted **summing amplifier** (audio mixer). Applying signals to both inputs creates a **differential amplifier** that amplifies voltage difference while rejecting common-mode noise (measured by **CMRR**).',
        formulas: [
          {
            id: 'ch21_f3',
            name: 'Summing Amplifier Output',
            latex: 'V_{\\text{out}} = -R_f\\left(\\frac{V_1}{R_1} + \\frac{V_2}{R_2} + \\cdots + \\frac{V_n}{R_n}\\right)',
          },
          {
            id: 'ch21_f4',
            name: 'Balanced Differential Amplifier',
            latex: 'V_{\\text{out}} = \\frac{R_f}{R_1}(V_2 - V_1)',
            note: 'When matched resistor pairs are used.',
          },
        ],
      },
      {
        id: 'ch21_s3',
        title: 'Comparator, Integrator & Differentiator',
        body: 'Without feedback, an op-amp acts as a **comparator**, snapping to $+V_{\\text{sat}}$ when $V_+ > V_-$ and $-V_{\\text{sat}}$ otherwise. Replacing $R_f$ with a capacitor forms an **integrator** ($V_{\\text{out}} = -\\frac{1}{RC}\\int V_{\\text{in}}\\,dt$); swapping $R$ and $C$ creates a **differentiator**.',
        callout: {
          kind: 'tip',
          title: 'Saturation Limit',
          content:
            'No matter what ideal gain formula predicts, $V_{\\text{out}}$ can never exceed the power supply rails ($\\pm V_{\\text{rail}}$).',
        },
      },
      {
        id: 'ch21_s4',
        title: 'Digital-to-Analogue (DAC) & Analogue-to-Digital (ADC) Conversion',
        body: 'A **summing amplifier** with binary-weighted resistors (or an $R$–$2R$ ladder) converts digital words into stepped analogue voltages (**DAC**). **ADCs** reverse this process: flash converters use comparator banks for ultra-high speed, while successive-approximation (SAR) converters balance speed and resolution.',
        keyTakeaways: [
          'An $n$-bit DAC resolves $2^n$ discrete output levels with step size $\\Delta V = V_{\\text{ref}} / 2^n$.',
          'Practical op-amps have finite slew rate (V/µs) and gain-bandwidth product (GBW).',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch21_we1',
        title: 'Inverting & Non-Inverting Amplifier Gain',
        problem:
          'An op-amp has $R_{\\text{in}} = 2\\,\\text{k}\\Omega$ and $R_f = 10\\,\\text{k}\\Omega$ with $\\pm 15\\,\\text{V}$ supply rails. Find $V_{\\text{out}}$ for $+1\\,\\text{V}$ input in (a) inverting mode, and (b) non-inverting mode.',
        given: ['Rin = 2 kΩ', 'Rf = 10 kΩ', 'Vin = +1 V', 'Vrail = ±15 V'],
        steps: [
          '(a) Inverting: $V_{\\text{out}} = -(10/2)(1) = -5.0\\,\\text{V}$.',
          '(b) Non-inverting: $V_{\\text{out}} = (1 + 10/2)(1) = +6.0\\,\\text{V}$.',
          'Both lie safely inside the $\\pm 15\\,\\text{V}$ rails (no clipping).',
        ],
        answer: '(a) −5.0 V; (b) +6.0 V',
      },
      {
        id: 'ch21_we2',
        title: 'Two-Input Summing Amplifier',
        problem:
          'An inverting summing amplifier has $R_f = 20\\,\\text{k}\\Omega$, $R_1 = 10\\,\\text{k}\\Omega$ ($V_1 = +2\\,\\text{V}$), and $R_2 = 20\\,\\text{k}\\Omega$ ($V_2 = +3\\,\\text{V}$). Calculate $V_{\\text{out}}$.',
        given: ['Rf = 20 kΩ', 'R1 = 10 kΩ, V1 = 2 V', 'R2 = 20 kΩ, V2 = 3 V'],
        steps: [
          '$I_1 = 2 / 10\\,\\text{k}\\Omega = 0.2\\,\\text{mA}$, $I_2 = 3 / 20\\,\\text{k}\\Omega = 0.15\\,\\text{mA}$.',
          'Total feedback current: $I_f = 0.2 + 0.15 = 0.35\\,\\text{mA}$.',
          '$V_{\\text{out}} = -I_f R_f = -0.35\\,\\text{mA} \\times 20\\,\\text{k}\\Omega = -7.0\\,\\text{V}$.',
        ],
        answer: 'Vout = −7.0 V',
      },
    ],
    flashcards: [
      {
        id: 'ch21_fc1',
        chapterNumber: 21,
        category: 'formula',
        front: 'State the closed-loop gain of a non-inverting op-amp.',
        back: '$A_v = 1 + \\frac{R_f}{R_1}$ (always $\\ge 1$, zero phase inversion).',
      },
      {
        id: 'ch21_fc2',
        chapterNumber: 21,
        category: 'definition',
        front: 'What is the "virtual earth" concept?',
        back: 'In an inverting amplifier with $v_+$ grounded and negative feedback active, high open-loop gain holds $v_- \\approx 0\\,\\text{V}$ even though it is not physically shorted to ground.',
      },
      {
        id: 'ch21_fc3',
        chapterNumber: 21,
        category: 'practical',
        front: 'What is the main purpose of a voltage follower (unity-gain buffer)?',
        back: 'Impedance transformation — preventing a heavy load from loading down a high-impedance sensor or divider.',
      },
      {
        id: 'ch21_fc4',
        chapterNumber: 21,
        category: 'definition',
        front: 'How do you convert an inverting amplifier into an integrator?',
        back: 'Replace the feedback resistor $R_f$ with a capacitor $C$.',
      },
      {
        id: 'ch21_fc5',
        chapterNumber: 21,
        category: 'definition',
        front: 'Why is an R–2R ladder preferred over binary-weighted resistors in DACs?',
        back: 'It uses only two matched resistance values ($R$ and $2R$) regardless of bit depth, making IC fabrication far more accurate.',
      },
    ],
    quiz: [
      {
        id: 'ch21_q1',
        chapterNumber: 21,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'An inverting op-amp has Rin = 4 kΩ, Rf = 20 kΩ, and Vin = +1.5 V. What is Vout (in V)?',
        correctValue: -7.5,
        tolerancePercent: 2,
        unit: 'V',
        explanation: 'Vout = −(Rf / Rin) × Vin = −(20 / 4) × 1.5 = −7.5 V.',
      },
      {
        id: 'ch21_q2',
        chapterNumber: 21,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A non-inverting amplifier has R1 = 2 kΩ and Rf = 18 kΩ. Calculate its voltage gain.',
        correctValue: 10,
        tolerancePercent: 2,
        unit: '',
        explanation: 'Av = 1 + Rf / R1 = 1 + 18 / 2 = 10.',
      },
      {
        id: 'ch21_q3',
        chapterNumber: 21,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Which ADC architecture offers the fastest conversion speed by using $2^n - 1$ comparators in parallel?',
        options: ['Dual-slope', 'Successive approximation', 'Flash (parallel) ADC', 'Delta-sigma'],
        correctIndex: 2,
        explanation: 'A flash ADC compares the input against all reference thresholds simultaneously in a single clock cycle.',
      },
      {
        id: 'ch21_q4',
        chapterNumber: 21,
        type: 'circuit',
        difficulty: 'hard',
        prompt: 'Add feedback resistor Rf = 10 kΩ to regulate the open-loop inverting op-amp to an output of −5.0 V.',
        starterCircuit: buildCh21Circuit({
          id: 'ch21_q4_c',
          name: 'Ch 21 Quiz Op-Amp',
          vin: 1,
          rin: 2000,
          rf: 10000,
          includeRf: false,
        }),
        goals: [
          {
            id: 'q4g1',
            description: 'Feedback resistor Rf is present',
            kind: 'component_present',
            componentLabel: 'Rf',
            componentType: 'resistor',
          },
          {
            id: 'q4g2',
            description: 'Output voltage across RL equals −5.0 V',
            kind: 'component_voltage',
            componentLabel: 'RL',
            targetValue: -5,
            tolerancePercent: 5,
            unit: 'V',
          },
        ],
        explanation: 'Closing the feedback loop with Rf = 10 kΩ gives Av = −10k/2k = −5, so +1 V input yields −5.0 V output.',
      },
    ],
  },
];
