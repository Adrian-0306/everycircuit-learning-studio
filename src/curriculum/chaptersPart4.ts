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
): CircuitComponent {
  return { id, type, label, x, y, rotation, params };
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
  extra?: Pick<CircuitDocument, 'stepSize' | 'timeScale'>,
): CircuitDocument {
  return { id, name, description, components, wires, ...extra };
}

// ---------------------------------------------------------------------------
// Ch 23 Circuit: Balanced 3-Phase Star (Wye) System with 3×100Ω loads (zero crossings)
// ---------------------------------------------------------------------------
function buildCh23Circuit(opts: {
  id: string;
  name: string;
  includeRc?: boolean;
  phaseC?: number;
  brokenLineC?: boolean;
}): CircuitDocument {
  const va = makeComp('va', 'ac_voltage', 'VA', 4, 8, 0, {
    amplitude: 20,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const vb = makeComp('vb', 'ac_voltage', 'VB', 4, 15, 0, {
    amplitude: 20,
    frequency: 50,
    phase: -120,
    offset: 0,
    waveform: 0,
  });
  const vc = makeComp('vc', 'ac_voltage', 'VC', 4, 22, 0, {
    amplitude: 20,
    frequency: 50,
    phase: opts.phaseC ?? 120,
    offset: 0,
    waveform: 0,
  });
  const gnd = makeComp('gnd', 'ground', 'GND', 2, 25, 0);
  const ra = makeComp('ra', 'resistor', 'RA', 12, 6, 0, { resistance: 100 });
  const rb = makeComp('rb', 'resistor', 'RB', 12, 13, 0, { resistance: 100 });

  const components: CircuitComponent[] = [va, vb, vc, gnd, ra, rb];
  const wires: Wire[] = [
    wirePins('wn1', va, 'n', vb, 'n', [
      { x: 2, y: 10 },
      { x: 2, y: 17 },
    ]),
    wirePins('wn2', vb, 'n', vc, 'n', [
      { x: 2, y: 17 },
      { x: 2, y: 24 },
    ]),
    wirePins('wg', vc, 'n', gnd, 'gnd', [{ x: 2, y: 24 }]),
    wirePins('wa', va, 'p', ra, 'a'),
    wirePins('wb', vb, 'p', rb, 'a'),
    wirePins('ws1', ra, 'b', rb, 'b', [
      { x: 16, y: 6 },
      { x: 16, y: 13 },
    ]),
    wirePins('ws2', rb, 'b', vc, 'n', [
      { x: 16, y: 13 },
      { x: 16, y: 24 },
    ]),
  ];

  if (opts.includeRc !== false) {
    const rc = makeComp('rc', 'resistor', 'RC', 12, 20, 0, { resistance: 100 });
    components.push(rc);
    if (!opts.brokenLineC) {
      wires.push(wirePins('wc', vc, 'p', rc, 'a'));
    }
    wires.push(wirePins('ws3', rc, 'b', vc, 'n', [{ x: 16, y: 20 }, { x: 16, y: 24 }]));
  }

  return makeDoc(
    opts.id,
    opts.name,
    'Balanced three-phase star-connected (Y) 50 Hz source feeding three 100 Ω loads.',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

// ---------------------------------------------------------------------------
// Ch 24 Circuit: Single-Phase Step-Down Transformer (20 V peak -> 10 V peak, ratio=0.5)
// ---------------------------------------------------------------------------
function buildCh24Circuit(opts: {
  id: string;
  name: string;
  ratio: number;
  includeLoad?: boolean;
  disconnectedSec?: boolean;
}): CircuitDocument {
  const v1 = makeComp('v1', 'ac_voltage', 'V1', 4, 8, 0, {
    amplitude: 20,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const gnd1 = makeComp('gnd1', 'ground', 'GND1', 4, 11, 0);
  const t1 = makeComp('t1', 'transformer', 'T1', 12, 8, 0, { ratio: opts.ratio });
  const gnd2 = makeComp('gnd2', 'ground', 'GND2', 16, 11, 0);

  const components: CircuitComponent[] = [v1, gnd1, t1, gnd2];
  const wires: Wire[] = [
    wirePins('w1', v1, 'p', t1, 'p1'),
    wirePins('w2', v1, 'n', t1, 'p2'),
    wirePins('w3', t1, 's2', gnd2, 'gnd'),
  ];

  if (opts.includeLoad !== false) {
    const rl = makeComp('rl', 'resistor', 'RL', 20, 8, 90, { resistance: 100 });
    components.push(rl);
    if (!opts.disconnectedSec) {
      wires.push(wirePins('w4', t1, 's1', rl, 'a'));
    }
    wires.push(wirePins('w5', gnd2, 'gnd', rl, 'b'));
  }

  return makeDoc(
    opts.id,
    opts.name,
    'Ideal single-phase step-down transformer coupling a 20 V peak primary to load RL.',
    components,
    wires,
    { stepSize: 0.0005 },
  );
}

// ---------------------------------------------------------------------------
// PART 4 METADATA
// ---------------------------------------------------------------------------
export const PART_4_META: PartMeta = {
  number: 4,
  title: 'Electrical Power Technology & Machines',
  subtitle: 'Chapters 22–26: Generation, three-phase systems, transformers, d.c. & induction motors',
  chapterNumbers: [22, 23, 24, 25, 26],
  description:
    'Applies electrical theory to industrial power engineering: modern and renewable electricity generation, balanced three-phase star/delta networks, power transformers, d.c. machines, and three-phase induction motors.',
  revisionTestId: 'rev_test_6',
};

// ---------------------------------------------------------------------------
// PART 4 CHAPTER LABS (3-mode: explore, build, troubleshoot)
// ---------------------------------------------------------------------------
export const LABS_PART_4: LabChallenge[] = [
  {
    id: 'lab_ch23_three_phase',
    chapterNumber: 23,
    title: 'Balanced Three-Phase Star (Y) System',
    subtitle: 'Observe three 120°-displaced phase voltages driving equal resistive loads',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'In a balanced star-connected three-phase system, phase voltages are equal in magnitude and separated by $120^\\circ$. Line voltage is $V_L = \\sqrt{3}\\,V_p$, line current equals phase current ($I_L = I_p$), and the neutral current sums to zero.',
    modes: {
      explore: {
        title: 'Inspect Balanced Phase Loads',
        objective: 'Run the 3-phase 50 Hz star system and verify each 100 Ω phase load receives 20 V peak.',
        instructions: [
          'Check phase angles of `VA` (0°), `VB` (−120°), and `VC` (+120°).',
          'Run the simulation and inspect peak voltage across `RA`, `RB`, and `RC`.',
          'Confirm every branch matches the 20 V peak phase voltage.',
        ],
        hints: ['All three loads are identical (100 Ω), making the system balanced.'],
        starterCircuit: buildCh23Circuit({ id: 'ch23_exp', name: '3-Phase Star Balanced' }),
        solutionCircuit: buildCh23Circuit({ id: 'ch23_exp_sol', name: '3-Phase Star Balanced' }),
        goals: [
          {
            id: 'g1',
            description: 'Phase load RA peak voltage is ~20 V',
            kind: 'peak_voltage',
            componentLabel: 'RA',
            targetValue: 20,
            tolerancePercent: 10,
            unit: 'V',
          },
          {
            id: 'g2',
            description: 'Phase load RC peak voltage is ~20 V',
            kind: 'peak_voltage',
            componentLabel: 'RC',
            targetValue: 20,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Complete the Third Phase Branch',
        objective: 'Add load resistor RC (100 Ω) to balance the three-phase star network.',
        instructions: [
          'Place resistor `RC` (`100 Ω`) between `VC` positive pin and the right-hand star point.',
          'Verify all three loads (`RA`, `RB`, `RC`) now receive equal 20 V peak voltage.',
        ],
        hints: ['Connect RC pin a to VC pin p, and RC pin b to the star-point bus.'],
        starterCircuit: buildCh23Circuit({
          id: 'ch23_bld',
          name: '3-Phase Unbalanced Starter',
          includeRc: false,
        }),
        solutionCircuit: buildCh23Circuit({
          id: 'ch23_bld_sol',
          name: '3-Phase Balanced Solution',
          includeRc: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Phase load RC is connected',
            kind: 'component_present',
            componentLabel: 'RC',
            componentType: 'resistor',
          },
          {
            id: 'g2',
            description: 'RC peak voltage reaches ~20 V',
            kind: 'peak_voltage',
            componentLabel: 'RC',
            targetValue: 20,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Restore Dropped Phase C Line',
        objective: 'Repair the single-phasing fault leaving RC unpowered.',
        instructions: [
          'Notice `RA` and `RB` operate normally while `RC` reads 0 V.',
          'Reconnect the open wire from `VC` positive terminal to `RC` pin a.',
        ],
        hints: ['Wire VC pin p directly to RC pin a.'],
        starterCircuit: buildCh23Circuit({
          id: 'ch23_trb',
          name: '3-Phase Faulty Line C',
          brokenLineC: true,
        }),
        solutionCircuit: buildCh23Circuit({
          id: 'ch23_trb_sol',
          name: '3-Phase Repaired',
          brokenLineC: false,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Phase load RC restored to ~20 V peak',
            kind: 'peak_voltage',
            componentLabel: 'RC',
            targetValue: 20,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
    },
  },
  {
    id: 'lab_ch24_transformer',
    chapterNumber: 24,
    title: 'Single-Phase Step-Down Transformer',
    subtitle: 'Verify the turns-ratio relationship $V_2/V_1 = N_2/N_1$',
    difficulty: 'beginner',
    estimatedMinutes: 12,
    theoryRecap:
      'An ideal transformer links primary and secondary windings magnetically without electrical contact. Voltage scales with turns ratio: $V_2 / V_1 = N_2 / N_1$, while current scales inversely: $I_1 / I_2 = N_2 / N_1$.',
    modes: {
      explore: {
        title: 'Verify 2:1 Step-Down Action',
        objective: 'Observe a 20 V peak primary stepping down to 10 V peak across secondary load `RL`.',
        instructions: [
          'Confirm transformer `T1` turns ratio ($N_s/N_p$) is set to `0.5`.',
          'Run the simulation and measure peak voltage across `RL`.',
          'Verify $V_2 = 0.5 \\times 20 = 10\\,\\text{V}$ peak.',
        ],
        hints: ['Try changing ratio to 2.0 temporarily to observe 40 V step-up action.'],
        starterCircuit: buildCh24Circuit({ id: 'ch24_exp', name: 'Transformer 2:1 Step-Down', ratio: 0.5 }),
        solutionCircuit: buildCh24Circuit({
          id: 'ch24_exp_sol',
          name: 'Transformer 2:1 Step-Down',
          ratio: 0.5,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Secondary load RL receives ~10 V peak',
            kind: 'peak_voltage',
            componentLabel: 'RL',
            targetValue: 10,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Connect the Secondary Load',
        objective: 'Attach load resistor RL (100 Ω) across the transformer secondary winding.',
        instructions: [
          'Place resistor `RL` (`100 Ω`) between `T1` pin `s1` and the secondary ground (`s2`).',
          'Confirm peak voltage across `RL` equals 10 V.',
        ],
        hints: ['Keep GND2 connected to s2 so the isolated secondary has a defined reference.'],
        starterCircuit: buildCh24Circuit({
          id: 'ch24_bld',
          name: 'Transformer No Load',
          ratio: 0.5,
          includeLoad: false,
        }),
        solutionCircuit: buildCh24Circuit({
          id: 'ch24_bld_sol',
          name: 'Transformer Loaded',
          ratio: 0.5,
          includeLoad: true,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Load resistor RL is connected',
            kind: 'component_present',
            componentLabel: 'RL',
            componentType: 'resistor',
          },
          {
            id: 'g2',
            description: 'Secondary load RL voltage is ~10 V peak',
            kind: 'peak_voltage',
            componentLabel: 'RL',
            targetValue: 10,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Fix Wrong Turns Ratio & Open Secondary',
        objective: 'Repair the secondary circuit to deliver 10 V peak (not 40 V or 0 V) to RL.',
        instructions: [
          'Check the connection from `T1` pin `s1` to `RL` pin `a`.',
          'Inspect `T1` turns ratio — it is currently set to `2.0` (step-up instead of step-down).',
          'Reconnect the wire and set `T1` ratio to `0.5`.',
        ],
        hints: ['Ns / Np = 10 V / 20 V = 0.5.'],
        starterCircuit: buildCh24Circuit({
          id: 'ch24_trb',
          name: 'Transformer Faulty',
          ratio: 2.0,
          disconnectedSec: true,
        }),
        solutionCircuit: buildCh24Circuit({
          id: 'ch24_trb_sol',
          name: 'Transformer Repaired',
          ratio: 0.5,
          disconnectedSec: false,
        }),
        goals: [
          {
            id: 'g1',
            description: 'Secondary load RL restored to ~10 V peak',
            kind: 'peak_voltage',
            componentLabel: 'RL',
            targetValue: 10,
            tolerancePercent: 10,
            unit: 'V',
          },
        ],
      },
    },
  },
];

// ---------------------------------------------------------------------------
// CHAPTERS 22–26
// ---------------------------------------------------------------------------
export const CHAPTERS_PART_4: Chapter[] = [
  // ==================== CHAPTER 22 ====================
  {
    number: 22,
    partNumber: 4,
    title: 'Ways of generating electricity — the present and the future',
    subtitle: 'Fossil, nuclear, hydro, wind, solar PV, tidal, biomass & smart-grid integration',
    summary:
      'Surveys conventional thermal and nuclear power stations alongside renewable generation technologies (hydro, wind, solar PV, geothermal, tidal, wave, and fuel cells), highlighting energy conversion efficiency, emissions, and grid-balancing challenges.',
    learningObjectives: [
      'Trace energy conversion chains inside coal, gas (CCGT), nuclear, and hydroelectric stations.',
      'Explain working principles of wind turbines, solar photovoltaic arrays, tidal barrages, and biomass plants.',
      'Compare baseload, dispatchable, and intermittent renewable resources.',
      'Describe the role of HVDC interconnectors, pumped-hydro, and battery storage in future smart grids.',
    ],
    estimatedMinutes: 40,
    presetIds: ['series_rlc_resonance'],
    sections: [
      {
        id: 'ch22_s1',
        title: 'Conventional Thermal & Nuclear Stations',
        body: 'Thermal plants burn coal, oil, or natural gas to raise high-pressure steam that spins turbines coupled to synchronous generators. **Combined-cycle gas turbines (CCGT)** recover exhaust heat to drive a second steam turbine, lifting overall efficiency to ~55–60%. Nuclear stations substitute controlled **fission** heat for combustion.',
        formulas: [
          {
            id: 'ch22_f1',
            name: 'Overall Generation Efficiency',
            latex: '\\eta = \\frac{\\text{Electrical Energy Output}}{\\text{Primary Fuel Energy Input}} \\times 100\\%',
            unit: '%',
          },
        ],
      },
      {
        id: 'ch22_s2',
        title: 'Hydro, Wind & Solar Photovoltaic Generation',
        body: '**Hydroelectric** stations convert gravitational potential energy ($P = \\rho g Q H \\eta$) cleanly and dispatchably. **Wind turbines** extract kinetic energy from airflow ($P \\propto \\frac{1}{2}\\rho A v^3$, limited by the **Betz limit** of 59.3%). **Solar PV** cells convert photons directly to d.c. electricity via the photovoltaic effect in semiconductor junctions.',
        formulas: [
          {
            id: 'ch22_f2',
            name: 'Hydroelectric Output Power',
            latex: 'P = \\rho g Q H \\eta',
            unit: 'W',
            note: 'ρ = water density (1000 kg/m³), Q = flow rate (m³/s), H = head (m).',
          },
          {
            id: 'ch22_f3',
            name: 'Available Wind Power',
            latex: 'P_{\\text{wind}} = \\frac{1}{2}\\rho A v^3 C_p',
            unit: 'W',
            note: 'Power scales with the cube of wind speed v; theoretical max Cp = 0.593.',
          },
        ],
      },
      {
        id: 'ch22_s3',
        title: 'Emerging Sources, Storage & the Smart Grid',
        body: 'Because wind and solar output fluctuates with weather, modern power systems integrate **pumped-storage hydro**, grid-scale **lithium-ion/flow batteries**, **hydrogen fuel cells**, **tidal/wave** converters, and **HVDC transmission** to balance supply and demand second-by-second while lowering carbon intensity.',
        keyTakeaways: [
          'Doubling wind speed increases available wind power by a factor of $2^3 = 8$.',
          'Smart grids combine real-time metering, demand-side response, and distributed inverter-based resources.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch22_we1',
        title: 'Hydroelectric Station Power Output',
        problem:
          'A hydroelectric plant operates with a water head of 50 m and a flow rate of $20\\,\\text{m}^3/\\text{s}$ at 85% overall efficiency. Estimate its electrical output power (take $g = 9.81\\,\\text{m/s}^2$).',
        given: ['ρ = 1000 kg/m³', 'g = 9.81 m/s²', 'Q = 20 m³/s', 'H = 50 m', 'η = 0.85'],
        steps: [
          '$P = \\rho g Q H \\eta = 1000 \\times 9.81 \\times 20 \\times 50 \\times 0.85$.',
          '$P = 8,338,500\\,\\text{W} \\approx 8.34\\,\\text{MW}$.',
        ],
        answer: 'P ≈ 8.34 MW',
      },
      {
        id: 'ch22_we2',
        title: 'Wind Turbine Power Scaling',
        problem:
          'A wind turbine generates 400 kW at a wind speed of 8 m/s. Assuming constant power coefficient $C_p$, what output would it theoretically produce at 12 m/s (below rated cut-out)?',
        given: ['P1 = 400 kW', 'v1 = 8 m/s', 'v2 = 12 m/s'],
        steps: [
          'Wind power scales with $v^3$: $P_2 = P_1 (v_2 / v_1)^3$.',
          '$P_2 = 400 \\times (12/8)^3 = 400 \\times (1.5)^3 = 400 \\times 3.375 = 1350\\,\\text{kW} = 1.35\\,\\text{MW}$.',
        ],
        answer: 'P2 = 1.35 MW',
      },
    ],
    flashcards: [
      {
        id: 'ch22_fc1',
        chapterNumber: 22,
        category: 'definition',
        front: 'What is the Betz limit for wind turbines?',
        back: 'The theoretical maximum fraction of kinetic wind power extractable by any rotor: 16/27 ≈ **59.3%**.',
      },
      {
        id: 'ch22_fc2',
        chapterNumber: 22,
        category: 'formula',
        front: 'Give the hydroelectric station power formula.',
        back: '$P = \\rho g Q H \\eta$ (watts).',
      },
      {
        id: 'ch22_fc3',
        chapterNumber: 22,
        category: 'practical',
        front: 'Why do solar PV arrays require inverters to feed the mains grid?',
        back: 'Because solar PV generates direct current (d.c.), whereas public utility grids distribute synchronised alternating current (a.c.).',
      },
      {
        id: 'ch22_fc4',
        chapterNumber: 22,
        category: 'definition',
        front: 'Why is pumped-storage hydro important in renewable grids?',
        back: 'It stores surplus off-peak electricity as gravitational potential energy and dispatches megawatts in seconds during peak demand.',
      },
      {
        id: 'ch22_fc5',
        chapterNumber: 22,
        category: 'definition',
        front: 'What does CCGT stand for and why is it more efficient?',
        back: 'Combined-Cycle Gas Turbine — waste exhaust heat from the gas turbine boils steam to run a secondary steam turbine (~55–60% efficiency).',
      },
    ],
    quiz: [
      {
        id: 'ch22_q1',
        chapterNumber: 22,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'If wind speed doubles (assuming constant air density and Cp), the available power in the wind increases by a factor of:',
        options: ['2', '4', '6', '8'],
        correctIndex: 3,
        explanation: 'Wind power is proportional to v³, so 2³ = 8 times greater.',
      },
      {
        id: 'ch22_q2',
        chapterNumber: 22,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Calculate the power output of a hydro plant with head H = 40 m, flow Q = 10 m³/s, and efficiency 80% (in MW, g = 9.81 m/s²).',
        correctValue: 3.14,
        tolerancePercent: 3,
        unit: 'MW',
        explanation: 'P = 1000 × 9.81 × 10 × 40 × 0.8 = 3,139,200 W ≈ 3.14 MW.',
      },
      {
        id: 'ch22_q3',
        chapterNumber: 22,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Which power plant type produces direct current (d.c.) natively without a rotating generator?',
        options: ['Nuclear fission', 'Solar photovoltaic', 'Hydroelectric', 'Tidal barrage'],
        correctIndex: 1,
        explanation: 'Solar PV panels convert sunlight directly into d.c. electrical power via semiconductor junctions.',
      },
      {
        id: 'ch22_q4',
        chapterNumber: 22,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Approximately what is the Betz theoretical maximum power coefficient for a wind turbine?',
        options: ['35.0%', '48.2%', '59.3%', '85.0%'],
        correctIndex: 2,
        explanation: 'Albert Betz proved no open-flow rotor can capture more than 16/27 (59.3%) of the wind’s kinetic energy.',
      },
    ],
  },

  // ==================== CHAPTER 23 ====================
  {
    number: 23,
    partNumber: 4,
    title: 'Three-phase systems',
    subtitle: 'Star (Y) and delta (Δ) connections, line/phase relationships, power & two-wattmeter method',
    summary:
      'Explains why electrical power grids worldwide operate on balanced three-phase supplies. Derives star and delta line/phase voltage and current equations, three-phase power formulas, and the two-wattmeter measurement technique.',
    learningObjectives: [
      'Distinguish between star (wye) and delta (mesh) connections and identify neutral availability.',
      'Apply $V_L = \\sqrt{3}\\,V_p$ (star) and $I_L = \\sqrt{3}\\,I_p$ (delta) accurately.',
      'Calculate three-phase active, reactive, and apparent power for balanced loads.',
      'Compute power and power factor from two-wattmeter readings ($P = W_1 + W_2$).',
    ],
    estimatedMinutes: 55,
    presetIds: ['three_phase_star'],
    visualizerId: 'three_phase',
    labIds: ['lab_ch23_three_phase'],
    sections: [
      {
        id: 'ch23_s1',
        title: 'Three-Phase Generation & Star (Y) Connection',
        body: 'Three identical stator windings displaced mechanically by $120^\\circ$ generate equal voltages separated by $120^\\circ$ electrically. In a **star (wye)** connection, the three common ends form the **neutral**, giving access to two voltages (e.g. 230 V single-phase, 400 V three-phase).',
        formulas: [
          {
            id: 'ch23_f1',
            name: 'Balanced Star (Y) Relations',
            latex: 'V_L = \\sqrt{3}\\,V_p, \\qquad I_L = I_p',
            note: 'For balanced loads, neutral current IN = 0.',
          },
        ],
        visualizerId: 'three_phase',
      },
      {
        id: 'ch23_s2',
        title: 'Delta (Δ) Connection',
        body: 'In a **delta (mesh)** connection, windings connect end-to-end in a closed triangle with no neutral wire. Each winding sees the full line voltage while line currents split between adjacent phases.',
        formulas: [
          {
            id: 'ch23_f2',
            name: 'Balanced Delta (Δ) Relations',
            latex: 'V_L = V_p, \\qquad I_L = \\sqrt{3}\\,I_p',
          },
        ],
      },
      {
        id: 'ch23_s3',
        title: 'Three-Phase Power & Two-Wattmeter Method',
        body: 'For any balanced load — whether connected in star or delta — total power is identical in terms of line quantities. Total power in any three-wire three-phase load (even unbalanced) can be measured with just two wattmeters.',
        formulas: [
          {
            id: 'ch23_f3',
            name: 'Three-Phase Active & Apparent Power',
            latex: 'P = \\sqrt{3}\\,V_L I_L \\cos\\phi, \\qquad S = \\sqrt{3}\\,V_L I_L',
            unit: 'W, VA',
          },
          {
            id: 'ch23_f4',
            name: 'Two-Wattmeter Method',
            latex: 'P = W_1 + W_2, \\qquad \\tan\\phi = \\sqrt{3}\\,\\frac{W_1 - W_2}{W_1 + W_2}',
          },
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch23_we1',
        title: 'Star-Connected Balanced Resistive Load',
        problem:
          'Three identical $20\\,\\Omega$ resistors are connected in star to a 400 V, 50 Hz three-phase supply. Find phase voltage, line current, and total power dissipated.',
        given: ['VL = 400 V', 'Rp = 20 Ω (star)'],
        steps: [
          'Phase voltage: $V_p = V_L / \\sqrt{3} = 400 / 1.732 = 230.9\\,\\text{V}$.',
          'Phase (and line) current: $I_L = I_p = 230.9 / 20 = 11.55\\,\\text{A}$.',
          'Total power: $P = \\sqrt{3}\\,V_L I_L \\cos\\phi = 1.732 \\times 400 \\times 11.55 \\times 1 = 8.0\\,\\text{kW}$.',
        ],
        answer: 'Vp ≈ 231 V, IL ≈ 11.55 A, P = 8.0 kW',
      },
      {
        id: 'ch23_we2',
        title: 'Delta vs. Star Power Comparison',
        problem:
          'If the same three $20\\,\\Omega$ resistors are reconnected in delta across the same 400 V supply, find the new phase current, line current, and total power.',
        given: ['VL = 400 V', 'Rp = 20 Ω (delta)'],
        steps: [
          '$V_p = V_L = 400\\,\\text{V} \\implies I_p = 400 / 20 = 20\\,\\text{A}$.',
          '$I_L = \\sqrt{3}\\,I_p = 1.732 \\times 20 = 34.64\\,\\text{A}$.',
          'Total power: $P = 3 I_p^2 R_p = 3 \\times 20^2 \\times 20 = 24.0\\,\\text{kW}$ (exactly **3×** the star power).',
        ],
        answer: 'Ip = 20 A, IL ≈ 34.6 A, P = 24 kW (3× star value)',
      },
    ],
    flashcards: [
      {
        id: 'ch23_fc1',
        chapterNumber: 23,
        category: 'formula',
        front: 'What are the voltage and current relationships in a balanced star (Y) load?',
        back: '$V_L = \\sqrt{3}\\,V_p$ and $I_L = I_p$.',
      },
      {
        id: 'ch23_fc2',
        chapterNumber: 23,
        category: 'formula',
        front: 'What are the voltage and current relationships in a balanced delta (Δ) load?',
        back: '$V_L = V_p$ and $I_L = \\sqrt{3}\\,I_p$.',
      },
      {
        id: 'ch23_fc3',
        chapterNumber: 23,
        category: 'practical',
        front: 'Why does a star-delta starter reduce motor starting current?',
        back: 'Starting in star applies $V_L / \\sqrt{3}$ per winding, cutting starting line current and torque to **one-third** of their delta values.',
      },
      {
        id: 'ch23_fc4',
        chapterNumber: 23,
        category: 'formula',
        front: 'State the balanced three-phase active power equation.',
        back: '$P = \\sqrt{3}\\,V_L I_L \\cos\\phi$ (watts).',
      },
      {
        id: 'ch23_fc5',
        chapterNumber: 23,
        category: 'definition',
        front: 'What is the phase displacement between voltages in a balanced three-phase supply?',
        back: '$120^\\circ$ electrical between consecutive phases.',
      },
    ],
    quiz: [
      {
        id: 'ch23_q1',
        chapterNumber: 23,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A balanced star-connected supply has a phase voltage of 230 V. Calculate its line-to-line voltage (in V).',
        correctValue: 398.4,
        tolerancePercent: 2,
        unit: 'V',
        explanation: 'VL = √3 × Vp = 1.732 × 230 ≈ 398.4 V (nominally 400 V).',
      },
      {
        id: 'ch23_q2',
        chapterNumber: 23,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A 400 V three-phase motor draws 15 A line current at 0.8 lagging power factor. Calculate input power (in kW).',
        correctValue: 8.31,
        tolerancePercent: 2,
        unit: 'kW',
        explanation: 'P = √3 × 400 × 15 × 0.8 = 8313.8 W ≈ 8.31 kW.',
      },
      {
        id: 'ch23_q3',
        chapterNumber: 23,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'In the two-wattmeter method, W1 = 6.5 kW and W2 = 3.5 kW. What is the total power absorbed by the load (in kW)?',
        correctValue: 10,
        tolerancePercent: 2,
        unit: 'kW',
        explanation: 'Total power P = W1 + W2 = 6.5 + 3.5 = 10 kW.',
      },
      {
        id: 'ch23_q4',
        chapterNumber: 23,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Switching the same three impedances from star (Y) to delta (Δ) on a fixed 3-phase supply multiplies total power by:',
        options: ['1/3', '√3', '3', '9'],
        correctIndex: 2,
        explanation: 'Each impedance sees √3 times higher voltage in delta, so power per phase triples.',
      },
    ],
  },

  // ==================== CHAPTER 24 ====================
  {
    number: 24,
    partNumber: 4,
    title: 'Transformers',
    subtitle: 'E.m.f. equation, turns ratio, equivalent circuit, regulation, losses & efficiency',
    summary:
      'Covers the construction and operating principles of single-phase and three-phase transformers: magnetic flux linkage, e.m.f. equation, core (iron) vs. copper losses, maximum efficiency condition, voltage regulation, and auto-transformers.',
    learningObjectives: [
      'Apply the transformer e.m.f. equation $E = 4.44 f \\Phi_m N$ and turns-ratio formulas.',
      'Calculate primary/secondary voltages, currents, and reflected impedance.',
      'Evaluate transformer efficiency and voltage regulation using iron and copper loss data.',
      'Recognise isolating, auto-, current (CT), and voltage (VT) transformers.',
    ],
    estimatedMinutes: 55,
    presetIds: ['step_down_transformer'],
    visualizerId: 'transformer_machine',
    labIds: ['lab_ch24_transformer'],
    sections: [
      {
        id: 'ch24_s1',
        title: 'Principle of Operation & Turns Ratio',
        body: 'A transformer transfers a.c. energy between electrically isolated windings through a shared alternating magnetic flux in a laminated silicon-steel core. Lamination breaks up eddy currents to minimise heat loss.',
        formulas: [
          {
            id: 'ch24_f1',
            name: 'Ideal Transformer Ratios',
            latex: '\\frac{V_1}{V_2} = \\frac{N_1}{N_2} = \\frac{I_2}{I_1}',
          },
          {
            id: 'ch24_f2',
            name: 'Transformer E.M.F. Equation',
            latex: 'E = 4.44\\,f\\,\\Phi_m\\,N',
            unit: 'V',
            note: 'Φm is peak magnetic flux in webers (Wb).',
          },
        ],
        visualizerId: 'transformer_machine',
      },
      {
        id: 'ch24_s2',
        title: 'Losses, Efficiency & Maximum Efficiency',
        body: 'Practical transformers suffer two main losses: **iron (core) losses** ($P_i$, hysteresis + eddy current, nearly constant at all loads) and **copper ($I^2 R$) losses** ($P_c$, proportional to load squared). Maximum efficiency occurs when **variable copper loss equals constant iron loss** ($P_c = P_i$).',
        formulas: [
          {
            id: 'ch24_f3',
            name: 'Transformer Efficiency',
            latex: '\\eta = \\frac{\\text{Output Power}}{\\text{Output Power} + P_i + P_c} \\times 100\\%',
            unit: '%',
          },
        ],
      },
      {
        id: 'ch24_s3',
        title: 'Voltage Regulation, Impedance Matching & Auto-Transformers',
        body: '**Voltage regulation** measures the drop in secondary voltage from no-load to full-load as a percentage of no-load voltage. A transformer also reflects secondary load impedance back to the primary by $(N_1/N_2)^2$ for audio/RF matching.',
        formulas: [
          {
            id: 'ch24_f4',
            name: 'Reflected Impedance',
            latex: 'R_1 = R_L\\left(\\frac{N_1}{N_2}\\right)^2',
            unit: 'Ω',
          },
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch24_we1',
        title: 'Step-Down Transformer Turns & Currents',
        problem:
          'An ideal 20 kVA, 4000/400 V single-phase transformer feeds a rated resistive load. Find the turns ratio and full-load primary and secondary currents.',
        given: ['S = 20 kVA', 'V1 = 4000 V', 'V2 = 400 V'],
        steps: [
          'Turns ratio: $N_1 / N_2 = V_1 / V_2 = 4000 / 400 = 10:1$ ($N_2/N_1 = 0.1$).',
          'Primary current: $I_1 = S / V_1 = 20000 / 4000 = 5\\,\\text{A}$.',
          'Secondary current: $I_2 = S / V_2 = 20000 / 400 = 50\\,\\text{A}$.',
        ],
        answer: 'Turns ratio 10:1, I1 = 5 A, I2 = 50 A',
      },
      {
        id: 'ch24_we2',
        title: 'Full-Load Efficiency Calculation',
        problem:
          'A 100 kVA transformer has iron loss 1.2 kW and full-load copper loss 1.8 kW. Find its full-load efficiency at 0.85 lagging power factor.',
        given: ['S = 100 kVA', 'cosφ = 0.85', 'Pi = 1.2 kW', 'Pc = 1.8 kW'],
        steps: [
          'Output power: $P_{\\text{out}} = 100 \\times 0.85 = 85\\,\\text{kW}$.',
          'Total losses: $1.2 + 1.8 = 3.0\\,\\text{kW}$.',
          'Efficiency: $\\eta = \\frac{85}{85 + 3} \\times 100\\% = 96.59\\%$.',
        ],
        answer: 'η ≈ 96.6%',
      },
    ],
    flashcards: [
      {
        id: 'ch24_fc1',
        chapterNumber: 24,
        category: 'formula',
        front: 'Write the transformer e.m.f. equation.',
        back: '$E = 4.44\\,f\\,\\Phi_m\\,N$ volts.',
      },
      {
        id: 'ch24_fc2',
        chapterNumber: 24,
        category: 'definition',
        front: 'At what condition does a transformer achieve maximum efficiency?',
        back: 'When variable copper loss equals constant iron (core) loss: $P_c = P_i$.',
      },
      {
        id: 'ch24_fc3',
        chapterNumber: 24,
        category: 'practical',
        front: 'Why are transformer cores built from thin insulated laminations?',
        back: 'To increase electrical resistance in the core cross-section and drastically reduce **eddy-current** losses.',
      },
      {
        id: 'ch24_fc4',
        chapterNumber: 24,
        category: 'formula',
        front: 'How does an 8 Ω speaker reflect through a 10:1 step-down transformer?',
        back: '$R_1 = 8 \\times (10)^2 = 800\\,\\Omega$.',
      },
      {
        id: 'ch24_fc5',
        chapterNumber: 24,
        category: 'practical',
        front: 'Why must a transformer never be connected to a d.c. supply?',
        back: 'With $f = 0$, there is no changing flux or opposing back-e.m.f.; only low winding resistance limits current, quickly burning out the coil.',
      },
    ],
    quiz: [
      {
        id: 'ch24_q1',
        chapterNumber: 24,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'An ideal transformer has 800 primary turns and 200 secondary turns. If V1 = 240 V, find V2 (in V).',
        correctValue: 60,
        tolerancePercent: 2,
        unit: 'V',
        explanation: 'V2 = V1 × (N2 / N1) = 240 × (200 / 800) = 60 V.',
      },
      {
        id: 'ch24_q2',
        chapterNumber: 24,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A 50 kVA transformer operates at 0.8 power factor with iron loss 0.5 kW and copper loss 0.7 kW. Find efficiency (in %).',
        correctValue: 97.09,
        tolerancePercent: 1,
        unit: '%',
        explanation: 'Pout = 40 kW; η = 40 / (40 + 0.5 + 0.7) × 100% = 97.09%.',
      },
      {
        id: 'ch24_q3',
        chapterNumber: 24,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Maximum efficiency of a power transformer occurs when:',
        options: ['Load is zero', 'Copper loss equals iron loss', 'Copper loss is twice iron loss', 'Power factor is zero'],
        correctIndex: 1,
        explanation: 'Differentiating efficiency with respect to load yields maximum efficiency when variable copper loss equals fixed core loss.',
      },
      {
        id: 'ch24_q4',
        chapterNumber: 24,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Calculate the primary reflected resistance of a 4 Ω loudspeaker connected across a 5:1 step-down transformer (in Ω).',
        correctValue: 100,
        tolerancePercent: 2,
        unit: 'Ω',
        explanation: 'R1 = RL × (N1/N2)² = 4 × 5² = 100 Ω.',
      },
    ],
  },

  // ==================== CHAPTER 25 ====================
  {
    number: 25,
    partNumber: 4,
    title: 'D.c. machines',
    subtitle: 'Generators & motors, commutator action, back e.m.f., speed/torque & shunt/series/compound types',
    summary:
      'Examines direct-current generators and motors: armature construction, commutator rectification, generated/back e.m.f., torque-speed characteristics of shunt, series, and compound machines, losses, and speed control.',
    learningObjectives: [
      'Apply the generated e.m.f. equation $E = V + I_a R_a$ (generator) and $E = V - I_a R_a$ (motor).',
      'Relate speed $n$, flux $\\Phi$, and back e.m.f. $E \\propto \\Phi n$, and torque $T \\propto \\Phi I_a$.',
      'Compare shunt, series, and compound d.c. motor torque–speed characteristics and applications.',
      'Calculate efficiency and explain why starters limit inrush current in d.c. motors.',
    ],
    estimatedMinutes: 50,
    presetIds: ['step_down_transformer'],
    visualizerId: 'transformer_machine',
    sections: [
      {
        id: 'ch25_s1',
        title: 'Armature E.M.F. & Back E.M.F.',
        body: 'Inside any rotating d.c. machine, armature conductors cut magnetic field flux, inducing an alternating e.m.f. that the **split-ring commutator and brushes** rectify externally. In a motor, this induced voltage opposes supply voltage and is called **back e.m.f. ($E$)**.',
        formulas: [
          {
            id: 'ch25_f1',
            name: 'Generator & Motor Armature Equations',
            latex: 'E_{\\text{gen}} = V + I_a R_a, \\qquad E_{\\text{motor}} = V - I_a R_a',
            unit: 'V',
          },
          {
            id: 'ch25_f2',
            name: 'Speed & Torque Proportionalities',
            latex: 'E \\propto \\Phi\\,n, \\qquad T \\propto \\Phi\\,I_a',
          },
        ],
        visualizerId: 'transformer_machine',
      },
      {
        id: 'ch25_s2',
        title: 'Shunt, Series & Compound D.C. Motors',
        body: '**Shunt motors** hold nearly constant speed from no-load to full-load (lathes, pumps, conveyors). **Series motors** deliver huge starting torque ($T \\propto I_a^2$ before saturation) for cranes and traction, **but must never run unloaded** or speed climbs destructively. **Compound motors** combine both traits.',
        callout: {
          kind: 'warning',
          title: 'Never Run a Series Motor Off-Load!',
          content:
            'If load disappears on a series motor, $I_a$ and flux $\\Phi$ plummet together, forcing speed ($n \\propto E/\\Phi$) toward mechanical runaway.',
        },
      },
      {
        id: 'ch25_s3',
        title: 'Starting & Speed Control',
        body: 'At standstill ($n = 0$), back e.m.f. $E = 0$, so starting current $V/R_a$ would be dangerously huge without a **face-plate starter resistor** or electronic PWM controller. Speed is raised either by increasing armature voltage or **weakening the field flux**.',
      },
    ],
    workedExamples: [
      {
        id: 'ch25_we1',
        title: 'D.C. Shunt Motor Back E.M.F. & Power',
        problem:
          'A 240 V d.c. shunt motor has armature resistance $R_a = 0.4\\,\\Omega$ and draws an armature current of 25 A. Calculate the back e.m.f. and gross mechanical power developed.',
        given: ['V = 240 V', 'Ra = 0.4 Ω', 'Ia = 25 A'],
        steps: [
          'Back e.m.f.: $E = V - I_a R_a = 240 - (25 \\times 0.4) = 230\\,\\text{V}$.',
          'Mechanical power developed: $P_m = E \\cdot I_a = 230 \\times 25 = 5750\\,\\text{W} = 5.75\\,\\text{kW}$.',
        ],
        answer: 'E = 230 V, Pm = 5.75 kW',
      },
      {
        id: 'ch25_we2',
        title: 'Motor Speed Under Field Weakening',
        problem:
          'If the motor above runs at 1200 rev/min with $E_1 = 230\\,\\text{V}$ and flux is reduced by 20% while $E_2$ stays 230 V, estimate the new speed.',
        given: ['n1 = 1200 rpm', 'Φ2 = 0.8 Φ1', 'E2 ≈ E1'],
        steps: [
          'Since $n \\propto E / \\Phi$, $n_2 = n_1 (\\Phi_1 / \\Phi_2) = 1200 / 0.8 = 1500\\,\\text{rev/min}$.',
        ],
        answer: 'n2 = 1500 rev/min',
      },
    ],
    flashcards: [
      {
        id: 'ch25_fc1',
        chapterNumber: 25,
        category: 'formula',
        front: 'Write the armature back-e.m.f. equation of a d.c. motor.',
        back: '$E = V - I_a R_a$ (always less than supply voltage $V$).',
      },
      {
        id: 'ch25_fc2',
        chapterNumber: 25,
        category: 'practical',
        front: 'Why is a series-wound d.c. motor dangerous to run with no load?',
        back: 'At zero load, current and field flux fall toward zero, driving speed ($n \\propto E/\\Phi$) into destructive overspeed.',
      },
      {
        id: 'ch25_fc3',
        chapterNumber: 25,
        category: 'definition',
        front: 'What role does the commutator perform in a d.c. machine?',
        back: 'It acts as a mechanical rectifier/inverter, switching coil connections so external terminals carry unidirectional d.c.',
      },
      {
        id: 'ch25_fc4',
        chapterNumber: 25,
        category: 'formula',
        front: 'What is the gross mechanical power developed inside a d.c. motor armature?',
        back: '$P_m = E \\cdot I_a$ watts (also equals $2\\pi n T$).',
      },
      {
        id: 'ch25_fc5',
        chapterNumber: 25,
        category: 'practical',
        front: 'Why do large d.c. motors require starters during start-up?',
        back: 'At standstill $E = 0$, so without series starting resistance or soft PWM ramp, $I_a = V/R_a$ would overheat the armature.',
      },
    ],
    quiz: [
      {
        id: 'ch25_q1',
        chapterNumber: 25,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A 220 V d.c. motor has Ra = 0.5 Ω and draws Ia = 20 A. Calculate its back e.m.f. (in V).',
        correctValue: 210,
        tolerancePercent: 2,
        unit: 'V',
        explanation: 'E = V − IaRa = 220 − (20 × 0.5) = 210 V.',
      },
      {
        id: 'ch25_q2',
        chapterNumber: 25,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Which d.c. motor type produces the highest starting torque and is used for electric traction and cranes?',
        options: ['Shunt motor', 'Series motor', 'Separately excited motor', 'Stepper motor'],
        correctIndex: 1,
        explanation: 'Because field flux rises with armature current in a series motor, starting torque varies roughly as Ia².',
      },
      {
        id: 'ch25_q3',
        chapterNumber: 25,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'For the 210 V back-e.m.f. motor drawing Ia = 20 A, find gross mechanical power developed (in kW).',
        correctValue: 4.2,
        tolerancePercent: 2,
        unit: 'kW',
        explanation: 'Pm = E × Ia = 210 × 20 = 4200 W = 4.2 kW.',
      },
      {
        id: 'ch25_q4',
        chapterNumber: 25,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Reducing field flux on a running d.c. shunt motor (at constant supply voltage) causes motor speed to:',
        options: ['Stop immediately', 'Decrease', 'Increase', 'Stay strictly unchanged'],
        correctIndex: 2,
        explanation: 'Because n ∝ E/Φ, weakening field flux causes the motor to spin faster.',
      },
    ],
  },

  // ==================== CHAPTER 26 ====================
  {
    number: 26,
    partNumber: 4,
    title: 'Three-phase induction motors',
    subtitle: 'Rotating magnetic field, synchronous speed, slip, rotor frequency, torque & starting methods',
    summary:
      'Introduces the workhorse of modern industry: the three-phase squirrel-cage and wound-rotor induction motor. Covers rotating magnetic field production, synchronous speed, slip, rotor current frequency, power flow, and starting techniques.',
    learningObjectives: [
      'Calculate synchronous speed $n_s = f / p$ (rev/s) or $N_s = 120f / P$ (rev/min).',
      'Compute fractional and percentage slip $s$, actual rotor speed, and rotor frequency $f_r = s f$.',
      'Distinguish between squirrel-cage and slip-ring (wound-rotor) induction motors.',
      'Compare direct-on-line (DOL), star-delta, autotransformer, and VFD starting methods.',
    ],
    estimatedMinutes: 50,
    presetIds: ['three_phase_star'],
    visualizerId: 'transformer_machine',
    sections: [
      {
        id: 'ch26_s1',
        title: 'Rotating Magnetic Field & Synchronous Speed',
        body: 'Applying balanced three-phase currents to a three-phase stator winding creates a magnetic field of constant magnitude rotating smoothly at **synchronous speed** $n_s$. It cuts the rotor bars, inducing currents whose interaction with the field drags the rotor behind the field.',
        formulas: [
          {
            id: 'ch26_f1',
            name: 'Synchronous Speed',
            latex: 'n_s = \\frac{f}{p}\\;(\\text{rev/s}), \\qquad N_s = \\frac{120\\,f}{P}\\;(\\text{rev/min})',
            note: 'p = pole pairs, P = total poles (e.g. 4-pole, 50 Hz -> 1500 rpm).',
          },
        ],
        visualizerId: 'transformer_machine',
      },
      {
        id: 'ch26_s2',
        title: 'Slip & Rotor Current Frequency',
        body: 'An induction motor can **never** run at exact synchronous speed because relative motion would drop to zero and no rotor current would be induced. The speed lag is quantified as **slip ($s$)**, typically 2–5% at full load.',
        formulas: [
          {
            id: 'ch26_f2',
            name: 'Percentage Slip & Rotor Frequency',
            latex: 's = \\frac{n_s - n_r}{n_s} \\times 100\\%, \\qquad f_r = s\\,f',
          },
        ],
      },
      {
        id: 'ch26_s3',
        title: 'Squirrel-Cage vs. Wound-Rotor & Starting',
        body: '**Squirrel-cage** motors are rugged, brushless, low-cost, and dominant in industrial drives. **Wound-rotor (slip-ring)** motors permit external rotor resistance for high starting torque and limited speed control. Common starters include **DOL** (small motors), **star-delta** (cuts starting current to 1/3), and **VFDs** (smooth variable-speed control).',
        keyTakeaways: [
          'Swapping any two of the three stator supply phases immediately reverses motor rotation.',
          'Rotor copper loss equals $s \\times P_2$ (slip times air-gap power transferred to the rotor).',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch26_we1',
        title: '4-Pole Induction Motor Speed, Slip & Rotor Frequency',
        problem:
          'A 4-pole, 50 Hz three-phase induction motor runs at 1440 rev/min under full load. Find its synchronous speed, percentage slip, and rotor current frequency.',
        given: ['P = 4 poles', 'f = 50 Hz', 'Nr = 1440 rpm'],
        steps: [
          'Synchronous speed: $N_s = 120 \\times 50 / 4 = 1500\\,\\text{rev/min}$.',
          'Percentage slip: $s = \\frac{1500 - 1440}{1500} \\times 100\\% = 4\\%$ ($0.04$).',
          'Rotor frequency: $f_r = s \\cdot f = 0.04 \\times 50 = 2.0\\,\\text{Hz}$.',
        ],
        answer: 'Ns = 1500 rev/min, slip = 4%, fr = 2.0 Hz',
      },
      {
        id: 'ch26_we2',
        title: '6-Pole Motor at 60 Hz',
        problem:
          'Calculate the rotor speed of a 6-pole, 60 Hz induction motor operating at 3% slip.',
        given: ['P = 6 poles', 'f = 60 Hz', 's = 0.03'],
        steps: [
          '$N_s = 120 \\times 60 / 6 = 1200\\,\\text{rev/min}$.',
          '$N_r = N_s (1 - s) = 1200 \\times (1 - 0.03) = 1164\\,\\text{rev/min}$.',
        ],
        answer: 'Nr = 1164 rev/min',
      },
    ],
    flashcards: [
      {
        id: 'ch26_fc1',
        chapterNumber: 26,
        category: 'formula',
        front: 'Calculate synchronous speed of a 4-pole, 50 Hz motor.',
        back: '$N_s = 120(50)/4 = 1500\\,\\text{rev/min}$ (25 rev/s).',
      },
      {
        id: 'ch26_fc2',
        chapterNumber: 26,
        category: 'definition',
        front: 'Why can an induction motor never rotate at synchronous speed?',
        back: 'At $n_r = n_s$, relative cutting speed is zero, induced rotor e.m.f. and current vanish, and no torque can be produced.',
      },
      {
        id: 'ch26_fc3',
        chapterNumber: 26,
        category: 'formula',
        front: 'What is the frequency of induced rotor currents at slip $s$?',
        back: '$f_r = s\\,f$ (e.g. 2 Hz at 4% slip on 50 Hz mains).',
      },
      {
        id: 'ch26_fc4',
        chapterNumber: 26,
        category: 'practical',
        front: 'How do you reverse the rotation direction of a three-phase induction motor?',
        back: 'Swap any **two** of the three supply phase connections at the motor terminal box.',
      },
      {
        id: 'ch26_fc5',
        chapterNumber: 26,
        category: 'practical',
        front: 'What does a Variable Frequency Drive (VFD) adjust to control induction motor speed smoothly?',
        back: 'Both stator supply frequency $f$ and voltage $V$ (maintaining roughly constant $V/f$ flux ratio).',
      },
    ],
    quiz: [
      {
        id: 'ch26_q1',
        chapterNumber: 26,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'Calculate the synchronous speed of a 2-pole, 50 Hz induction motor (in rev/min).',
        correctValue: 3000,
        tolerancePercent: 1,
        unit: 'rev/min',
        explanation: 'Ns = 120f / P = 120 × 50 / 2 = 3000 rev/min.',
      },
      {
        id: 'ch26_q2',
        chapterNumber: 26,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A 4-pole, 50 Hz motor rotates at 1425 rev/min. Calculate its percentage slip (in %).',
        correctValue: 5,
        tolerancePercent: 2,
        unit: '%',
        explanation: 's = (1500 − 1425) / 1500 × 100% = 5%.',
      },
      {
        id: 'ch26_q3',
        chapterNumber: 26,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'At 5% slip on a 50 Hz supply, what is the induced rotor current frequency (in Hz)?',
        correctValue: 2.5,
        tolerancePercent: 2,
        unit: 'Hz',
        explanation: 'fr = s × f = 0.05 × 50 = 2.5 Hz.',
      },
      {
        id: 'ch26_q4',
        chapterNumber: 26,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'To reverse the direction of rotation of a three-phase induction motor, you should:',
        options: [
          'Reverse all three supply phases',
          'Swap any two supply phases',
          'Add a series capacitor',
          'Disconnect the earth wire',
        ],
        correctIndex: 1,
        explanation: 'Swapping any two phases reverses the phase sequence and the rotation direction of the stator magnetic field.',
      },
    ],
  },
];
