import { getPresetCircuit } from './presets';
import type { Chapter, LabChallenge, PartMeta } from './types';

function modifyParam(
  presetId: string,
  label: string,
  paramKey: string,
  value: number,
  nameSuffix?: string,
) {
  const doc = getPresetCircuit(presetId);
  const comp = doc.components.find((c) => c.label === label);
  if (!comp) {
    throw new Error(`Component "${label}" not found in preset "${presetId}"`);
  }
  comp.params[paramKey] = value;
  if (nameSuffix) {
    doc.name = `${doc.name} — ${nameSuffix}`;
  }
  return doc;
}

export const PART_2_META: PartMeta = {
  number: 2,
  title: 'Basic electrical and electronic principles',
  subtitle: 'Chapters 3–14 · SI Units, DC Circuits, Magnetism, Meters, Diodes & Transistors',
  chapterNumbers: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  description:
    'Build rock-solid electrical fundamentals from SI units and Ohm’s law through network analysis, capacitance, magnetic circuits, measurement instruments, diodes, and transistors.',
  revisionTestId: 'rev_test_1',
};

export const LABS_PART_2: LabChallenge[] = [
  // Ch 3 Lab
  {
    id: 'lab_ch3_units_power',
    chapterNumber: 3,
    title: 'SI Units, Charge & Power',
    subtitle: 'Observe and tune milliampere current and milliwatt dissipation',
    difficulty: 'beginner',
    estimatedMinutes: 10,
    theoryRecap:
      'Power connects electrical energy rate to voltage and current: $P = VI = I^2R = V^2/R$. In electronic circuits, $1\\,\\text{V}$ across $1\\,\\text{k}\\Omega$ draws $1\\,\\text{mA}$ and dissipates $1\\,\\text{mW}$.',
    modes: {
      explore: {
        title: 'Observe Engineering Units',
        objective: 'Run the 10 V / 1 kΩ circuit and verify the current and power in SI subunits.',
        instructions: [
          'Press Play and inspect the live current on AM1 and power on R1.',
          'Confirm that 10 V / 1 kΩ = 10 mA (0.01 A) and P = 100 mW (0.1 W).',
        ],
        hints: ['Click R1 to view its live V, I, and P telemetry in the Inspector.'],
        starterCircuit: getPresetCircuit('ohms_law'),
        solutionCircuit: getPresetCircuit('ohms_law'),
        goals: [
          {
            id: 'l3-e1',
            description: 'Current through R1 is 10 mA (9–11 mA)',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.009,
            max: 0.011,
            unit: 'A',
          },
          {
            id: 'l3-e2',
            description: 'Power dissipated in R1 is 0.1 W (90–110 mW)',
            kind: 'component_power',
            componentLabel: 'R1',
            min: 0.09,
            max: 0.11,
            unit: 'W',
          },
        ],
      },
      build: {
        title: 'Target 200 mW Dissipation',
        objective: 'Adjust R1 so the 10 V source delivers 20 mA and dissipates 200 mW.',
        instructions: [
          'Use $R = V / I$ to calculate the required resistance for $I = 20\\,\\text{mA}$.',
          'Select R1 and adjust its resistance using the knob or text input.',
        ],
        hints: ['10 V ÷ 0.02 A = 500 Ω.'],
        starterCircuit: modifyParam('ohms_law', 'R1', 'resistance', 2000, 'Build'),
        solutionCircuit: modifyParam('ohms_law', 'R1', 'resistance', 500, 'Solution'),
        goals: [
          {
            id: 'l3-b1',
            description: 'Current through R1 is 20 mA (18–22 mA)',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.018,
            max: 0.022,
            unit: 'A',
          },
          {
            id: 'l3-b2',
            description: 'Power in R1 is 0.2 W (0.18–0.22 W)',
            kind: 'component_power',
            componentLabel: 'R1',
            min: 0.18,
            max: 0.22,
            unit: 'W',
          },
        ],
      },
      troubleshoot: {
        title: 'Prefix Error Fault',
        objective: 'A technician fitted a resistor one decade too high (10 kΩ instead of 1 kΩ). Restore 10 mA.',
        instructions: [
          'Measure the current through R1—only 1 mA flows because of the wrong SI multiplier.',
          'Correct R1 back to the nominal resistance for 10 mA at 10 V.',
        ],
        hints: ['10 kΩ is 10× larger than 1 kΩ, reducing current by 10×.'],
        starterCircuit: modifyParam('ohms_law', 'R1', 'resistance', 10000, 'Faulted'),
        solutionCircuit: getPresetCircuit('ohms_law'),
        goals: [
          {
            id: 'l3-t1',
            description: 'Restore current in R1 to 10 mA (9–11 mA)',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.009,
            max: 0.011,
            unit: 'A',
          },
        ],
      },
    },
  },

  // Ch 4 Lab
  {
    id: 'lab_ch4_ohms_law',
    chapterNumber: 4,
    title: "Ohm's Law & Safe Power Rating",
    subtitle: 'Verify linearity of V = IR and fix an over-dissipation fault',
    difficulty: 'beginner',
    estimatedMinutes: 10,
    theoryRecap:
      'For a fixed resistance at constant temperature, current is directly proportional to voltage ($I = V/R$), while dissipated heat grows quadratically with voltage or current ($P = I^2R = V^2/R$).',
    modes: {
      explore: {
        title: 'Verify V = I × R',
        objective: 'Observe the voltage and current across R1 in a standard DC loop.',
        instructions: [
          'Confirm V(R1) matches the source V1 = 10 V.',
          'Verify I(R1) = 10 V / 1 kΩ = 10 mA.',
        ],
        hints: ['Check AM1 directly on the canvas or click R1 for exact readings.'],
        starterCircuit: getPresetCircuit('ohms_law'),
        solutionCircuit: getPresetCircuit('ohms_law'),
        goals: [
          {
            id: 'l4-e1',
            description: 'Voltage across R1 is 10 V (9.5–10.5 V)',
            kind: 'component_voltage',
            componentLabel: 'R1',
            min: 9.5,
            max: 10.5,
            unit: 'V',
          },
          {
            id: 'l4-e2',
            description: 'Current through R1 is 10 mA (9–11 mA)',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.009,
            max: 0.011,
            unit: 'A',
          },
        ],
      },
      build: {
        title: 'Set Current to 24 mA',
        objective: 'With V1 = 12 V, choose R1 to produce 24 mA exactly.',
        instructions: [
          'Calculate $R = 12\\,\\text{V} / 0.024\\,\\text{A}$.',
          'Update R1 to achieve a current between 22 mA and 26 mA.',
        ],
        hints: ['12 / 0.024 = 500 Ω.'],
        starterCircuit: modifyParam('ohms_law', 'V1', 'voltage', 12, 'Build 12V'),
        solutionCircuit: (() => {
          const d = modifyParam('ohms_law', 'V1', 'voltage', 12, 'Solution');
          const r = d.components.find((c) => c.label === 'R1');
          if (r) r.params.resistance = 500;
          return d;
        })(),
        goals: [
          {
            id: 'l4-b1',
            description: 'Current through R1 is 24 mA (22–26 mA)',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.022,
            max: 0.026,
            unit: 'A',
          },
        ],
      },
      troubleshoot: {
        title: 'Overheating Resistor Fault',
        objective: 'A 100 Ω resistor was fitted instead of 1 kΩ, drawing 100 mA (1 W!). Fix it.',
        instructions: [
          'Inspect R1 to see its excessive current (100 mA) and power (1 W).',
          'Replace R1 with the correct value to limit current to 10 mA and power to ≤ 0.12 W.',
        ],
        hints: ['Increase R1 from 100 Ω to 1000 Ω (1 kΩ).'],
        starterCircuit: modifyParam('ohms_law', 'R1', 'resistance', 100, 'Overcurrent'),
        solutionCircuit: getPresetCircuit('ohms_law'),
        goals: [
          {
            id: 'l4-t1',
            description: 'Current in R1 restored to 9–11 mA',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.009,
            max: 0.011,
            unit: 'A',
          },
          {
            id: 'l4-t2',
            description: 'Power in R1 safely ≤ 0.12 W',
            kind: 'component_power',
            componentLabel: 'R1',
            min: 0.05,
            max: 0.12,
            unit: 'W',
          },
        ],
      },
    },
  },

  // Ch 6 Lab
  {
    id: 'lab_ch6_battery_ir',
    chapterNumber: 6,
    title: 'Battery EMF & Internal Resistance',
    subtitle: 'Measure terminal voltage droop under load',
    difficulty: 'beginner',
    estimatedMinutes: 12,
    theoryRecap:
      'Every practical cell has internal resistance $r$ in series with its EMF $E$, so terminal voltage falls with load current: $V = E - Ir$.',
    modes: {
      explore: {
        title: 'Inspect Terminal Voltage Droop',
        objective: 'Measure the 2 V drop lost inside the 2 Ω internal resistance at 1 A.',
        instructions: [
          'Read VM1 across the 10 Ω load RL.',
          'Verify $V_L = 12 - (1)(2) = 10\\,\\text{V}$.',
        ],
        hints: ['Notice V(r1) = 2 V and V(RL) = 10 V sum to E1 = 12 V.'],
        starterCircuit: getPresetCircuit('battery_internal_resistance'),
        solutionCircuit: getPresetCircuit('battery_internal_resistance'),
        goals: [
          {
            id: 'l6-e1',
            description: 'Terminal voltage across RL is 10 V (9.5–10.5 V)',
            kind: 'component_voltage',
            componentLabel: 'RL',
            min: 9.5,
            max: 10.5,
            unit: 'V',
          },
          {
            id: 'l6-e2',
            description: 'Load current is 1 A (0.95–1.05 A)',
            kind: 'component_current',
            componentLabel: 'RL',
            min: 0.95,
            max: 1.05,
            unit: 'A',
          },
        ],
      },
      build: {
        title: 'Load Regulation Target (9 V)',
        objective: 'Adjust load RL so the battery terminal voltage drops to 9.0 V.',
        instructions: [
          'With $E = 12\\,\\text{V}$ and $r = 2\\,\\Omega$, find $R_L$ so $V_L = 9\\,\\text{V}$.',
          'Update RL accordingly.',
        ],
        hints: ['The internal drop must be 3 V, so I = 3 V / 2 Ω = 1.5 A, giving RL = 9 V / 1.5 A = 6 Ω.'],
        starterCircuit: getPresetCircuit('battery_internal_resistance'),
        solutionCircuit: modifyParam('battery_internal_resistance', 'RL', 'resistance', 6, 'Solution'),
        goals: [
          {
            id: 'l6-b1',
            description: 'Terminal voltage V(RL) is 9 V (8.7–9.3 V)',
            kind: 'component_voltage',
            componentLabel: 'RL',
            min: 8.7,
            max: 9.3,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Aging High-Resistance Cell',
        objective: 'Sulfation raised internal resistance r1 to 10 Ω, sagging output to 6 V. Replace the cell model.',
        instructions: [
          'Check V(RL) and notice it has slumped to 6 V under load.',
          'Restore internal resistance r1 to a healthy 2 Ω.',
        ],
        hints: ['Select r1 and change it from 10 Ω to 2 Ω.'],
        starterCircuit: modifyParam('battery_internal_resistance', 'r1', 'resistance', 10, 'Faulted'),
        solutionCircuit: getPresetCircuit('battery_internal_resistance'),
        goals: [
          {
            id: 'l6-t1',
            description: 'Restore terminal voltage V(RL) to 10 V (9.5–10.5 V)',
            kind: 'component_voltage',
            componentLabel: 'RL',
            min: 9.5,
            max: 10.5,
            unit: 'V',
          },
        ],
      },
    },
  },

  // Ch 7 Lab
  {
    id: 'lab_ch7_series_parallel',
    chapterNumber: 7,
    title: 'Series–Parallel DC Networks',
    subtitle: 'Analyze voltage division and diagnose an open parallel branch',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'Reduce parallel groups first ($R_p = \\frac{R_2 R_3}{R_2 + R_3}$), add series elements, then solve total current and branch voltages.',
    modes: {
      explore: {
        title: 'Verify Equal Voltage Split',
        objective: 'Observe how R1 (100 Ω) and R2‖R3 (100 Ω) divide the 24 V supply equally.',
        instructions: [
          'Inspect V(R1) and V(R2) — both should read 12 V.',
          'Verify I(R1) = 120 mA splits equally into 60 mA through R2 and R3.',
        ],
        hints: ['Two 200 Ω resistors in parallel equal 100 Ω.'],
        starterCircuit: getPresetCircuit('series_parallel_dc'),
        solutionCircuit: getPresetCircuit('series_parallel_dc'),
        goals: [
          {
            id: 'l7-e1',
            description: 'V(R1) is 12 V (11.5–12.5 V)',
            kind: 'component_voltage',
            componentLabel: 'R1',
            min: 11.5,
            max: 12.5,
            unit: 'V',
          },
          {
            id: 'l7-e2',
            description: 'V(R2) is 12 V (11.5–12.5 V)',
            kind: 'component_voltage',
            componentLabel: 'R2',
            min: 11.5,
            max: 12.5,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Set Parallel Bus to 8 V',
        objective: 'Adjust series resistor R1 so the parallel pair (R2‖R3 = 100 Ω) sits at 8 V.',
        instructions: [
          'For $V_{\\text{par}} = 8\\,\\text{V}$ out of $24\\,\\text{V}$, the voltage across R1 must be $16\\,\\text{V}$.',
          'Set R1 to twice the parallel equivalent resistance.',
        ],
        hints: ['R1 = 2 × 100 Ω = 200 Ω gives I = 80 mA and V(R2) = 8 V.'],
        starterCircuit: getPresetCircuit('series_parallel_dc'),
        solutionCircuit: modifyParam('series_parallel_dc', 'R1', 'resistance', 200, 'Solution'),
        goals: [
          {
            id: 'l7-b1',
            description: 'Parallel branch voltage V(R2) is 8 V (7.5–8.5 V)',
            kind: 'component_voltage',
            componentLabel: 'R2',
            min: 7.5,
            max: 8.5,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Open Parallel Branch Fault',
        objective: 'R3 has failed open (200 kΩ), pushing V(R2) up to 16 V. Repair R3.',
        instructions: [
          'Measure I(R1) (drops to 80 mA) and V(R2) (rises to 16 V).',
          'Replace R3 with a healthy 200 Ω resistor to restore balance.',
        ],
        hints: ['Select R3 and change it from 200 kΩ back to 200 Ω.'],
        starterCircuit: modifyParam('series_parallel_dc', 'R3', 'resistance', 200000, 'Open R3'),
        solutionCircuit: getPresetCircuit('series_parallel_dc'),
        goals: [
          {
            id: 'l7-t1',
            description: 'V(R2) restored to 12 V (11.5–12.5 V)',
            kind: 'component_voltage',
            componentLabel: 'R2',
            min: 11.5,
            max: 12.5,
            unit: 'V',
          },
          {
            id: 'l7-t2',
            description: 'Total current I(R1) restored to 120 mA (110–130 mA)',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.11,
            max: 0.13,
            unit: 'A',
          },
        ],
      },
    },
  },

  // Ch 8 Lab
  {
    id: 'lab_ch8_rc_capacitor',
    chapterNumber: 8,
    title: 'Capacitor Charging & Stored Energy',
    subtitle: 'Charge an RC network and troubleshoot an open switch',
    difficulty: 'beginner',
    estimatedMinutes: 12,
    theoryRecap:
      'A capacitor charges exponentially toward the supply voltage with time constant $\\tau = RC$, storing energy $W = \\frac{1}{2}CV^2$.',
    modes: {
      explore: {
        title: 'Observe RC Charging Curve',
        objective: 'Watch V(C1) climb toward 5 V on the oscilloscope.',
        instructions: [
          'Run the simulation and observe the exponential rise of V(C1).',
          'Notice how charging current I(R1) decays toward zero as C1 fills up.',
        ],
        hints: ['Try clicking Reset to replay the initial t = 0 transient.'],
        starterCircuit: getPresetCircuit('rc_charging'),
        solutionCircuit: getPresetCircuit('rc_charging'),
        goals: [
          {
            id: 'l8-e1',
            description: 'C1 charges above 2.5 V (up to 5 V)',
            kind: 'component_voltage',
            componentLabel: 'C1',
            min: 2.5,
            max: 5.1,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Increase Stored Energy 4×',
        objective: 'Since $W = \\frac{1}{2}CV^2$, double the supply voltage V1 to 10 V to quadruple stored energy.',
        instructions: [
          'Select source V1 and increase it from 5 V to 10 V.',
          'Observe C1 charging past 6 V (10 V steady state).',
        ],
        hints: ['Set V1 = 10 V.'],
        starterCircuit: getPresetCircuit('rc_charging'),
        solutionCircuit: modifyParam('rc_charging', 'V1', 'voltage', 10, 'Solution'),
        goals: [
          {
            id: 'l8-b1',
            description: 'V(C1) rises above 5.8 V (toward 10 V)',
            kind: 'component_voltage',
            componentLabel: 'C1',
            min: 5.8,
            max: 10.2,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Dead Charging Circuit',
        objective: 'The capacitor stays at 0 V even with power applied. Find and fix the fault.',
        instructions: [
          'Check the switch state in the charging path.',
          'Close SW1 to charge C1 toward 5 V.',
        ],
        hints: ['Click SW1 on the canvas or set its State to Closed (1) in the Inspector.'],
        starterCircuit: modifyParam('rc_charging', 'SW1', 'closed', 0, 'Open SW1'),
        solutionCircuit: getPresetCircuit('rc_charging'),
        goals: [
          {
            id: 'l8-t1',
            description: 'C1 charges above 2.5 V (2.5–5.1 V)',
            kind: 'component_voltage',
            componentLabel: 'C1',
            min: 2.5,
            max: 5.1,
            unit: 'V',
          },
        ],
      },
    },
  },

  // Ch 12 Lab
  {
    id: 'lab_ch12_wheatstone',
    chapterNumber: 12,
    title: 'Wheatstone Bridge Balancing',
    subtitle: 'Achieve null detection (0 V) across the bridge voltmeter',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'At balance, no current flows through the center detector and $R_1/R_3 = R_2/R_4$, allowing precision measurement of unknown resistance $R_x$.',
    modes: {
      explore: {
        title: 'Verify Bridge Balance',
        objective: 'Confirm the balanced bridge reads 0 V on VM1.',
        instructions: [
          'Check the ratio $R_1/R_3 = 1/2$ and $R_2/R_4 = 2/4 = 1/2$.',
          'Confirm VM1 reads 0 V and V(R3) = 6.67 V.',
        ],
        hints: ['Both left and right midpoints sit at 6.67 V above ground.'],
        starterCircuit: getPresetCircuit('wheatstone_bridge'),
        solutionCircuit: getPresetCircuit('wheatstone_bridge'),
        goals: [
          {
            id: 'l12-e1',
            description: 'Bridge differential voltage V(VM1) ≈ 0 V (±0.1 V)',
            kind: 'component_voltage',
            componentLabel: 'VM1',
            min: -0.1,
            max: 0.1,
            unit: 'V',
          },
          {
            id: 'l12-e2',
            description: 'V(R3) is ~6.67 V (6.3–7.0 V)',
            kind: 'component_voltage',
            componentLabel: 'R3',
            min: 6.3,
            max: 7.0,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Determine Unknown R4',
        objective: 'The bridge is out of balance with R4 = 1 kΩ. Adjust R4 to null VM1.',
        instructions: [
          'Use $R_4 = \\frac{R_2 R_3}{R_1}$ with $R_1 = 1\\,\\text{k}\\Omega$, $R_2 = 2\\,\\text{k}\\Omega$, $R_3 = 2\\,\\text{k}\\Omega$.',
          'Tune R4 until VM1 reads 0 V.',
        ],
        hints: ['R4 = (2000 × 2000) / 1000 = 4000 Ω (4 kΩ).'],
        starterCircuit: modifyParam('wheatstone_bridge', 'R4', 'resistance', 1000, 'Unbalanced'),
        solutionCircuit: getPresetCircuit('wheatstone_bridge'),
        goals: [
          {
            id: 'l12-b1',
            description: 'Null VM1 within ±0.1 V',
            kind: 'component_voltage',
            componentLabel: 'VM1',
            min: -0.1,
            max: 0.1,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Drifted Reference Arm',
        objective: 'R3 has drifted to 4 kΩ, creating a +1.33 V imbalance. Restore balance by fixing R3.',
        instructions: [
          'Observe the non-zero reading on VM1.',
          'Correct R3 so the bridge returns to null (0 V).',
        ],
        hints: ['Set R3 back to 2 kΩ so R1/R3 = R2/R4 = 0.5.'],
        starterCircuit: modifyParam('wheatstone_bridge', 'R3', 'resistance', 4000, 'Drifted R3'),
        solutionCircuit: getPresetCircuit('wheatstone_bridge'),
        goals: [
          {
            id: 'l12-t1',
            description: 'Restore VM1 to 0 V (±0.1 V)',
            kind: 'component_voltage',
            componentLabel: 'VM1',
            min: -0.1,
            max: 0.1,
            unit: 'V',
          },
        ],
      },
    },
  },

  // Ch 13 Lab
  {
    id: 'lab_ch13_diode_zener',
    chapterNumber: 13,
    title: 'Zener Diode Voltage Regulation',
    subtitle: 'Clamp a 12 V supply to a stable reference voltage',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'In reverse breakdown, a Zener diode holds an almost constant voltage $V_Z$ across its terminals while the series resistor absorbs $V_{\\text{in}} - V_Z$.',
    modes: {
      explore: {
        title: 'Inspect 5.1 V Clamping',
        objective: 'Observe the regulated 5.1 V across RL and the series resistor current.',
        instructions: [
          'Verify V(RL) stays tightly clamped near 5.1 V.',
          'Check I(R1) ≈ (12 - 5.1) / 220 Ω ≈ 31.4 mA.',
        ],
        hints: ['Try changing V1 slightly to see V(RL) remain steady.'],
        starterCircuit: getPresetCircuit('zener_regulator'),
        solutionCircuit: getPresetCircuit('zener_regulator'),
        goals: [
          {
            id: 'l13-e1',
            description: 'Regulated load voltage V(RL) is 5.1 V (4.8–5.4 V)',
            kind: 'component_voltage',
            componentLabel: 'RL',
            min: 4.8,
            max: 5.4,
            unit: 'V',
          },
          {
            id: 'l13-e2',
            description: 'Series current I(R1) is ~31 mA (27–36 mA)',
            kind: 'component_current',
            componentLabel: 'R1',
            min: 0.027,
            max: 0.036,
            unit: 'A',
          },
        ],
      },
      build: {
        title: 'Re-Design for a 6.2 V Rail',
        objective: 'Change the Zener diode breakdown voltage so the regulator outputs 6.2 V.',
        instructions: [
          'Select ZD1 and set its Zener Voltage (vz) to 6.2 V.',
          'Confirm V(RL) clamps between 5.8 V and 6.5 V.',
        ],
        hints: ['Adjust ZD1 parameter "Zener Voltage" from 3.3 V to 6.2 V.'],
        starterCircuit: modifyParam('zener_regulator', 'ZD1', 'vz', 3.3, 'Build'),
        solutionCircuit: modifyParam('zener_regulator', 'ZD1', 'vz', 6.2, 'Solution'),
        goals: [
          {
            id: 'l13-b1',
            description: 'Regulated output V(RL) is 6.2 V (5.8–6.5 V)',
            kind: 'component_voltage',
            componentLabel: 'RL',
            min: 5.8,
            max: 6.5,
            unit: 'V',
          },
        ],
      },
      troubleshoot: {
        title: 'Starved Zener Fault',
        objective: 'Output collapsed to ~1.1 V because R1 is far too large (10 kΩ). Restore regulation.',
        instructions: [
          'Measure V(RL) and notice the Zener is not even reaching breakdown.',
          'Change R1 back to 220 Ω so adequate bias current flows.',
        ],
        hints: ['At 10 kΩ, the divider caps voltage around 1.1 V. Set R1 = 220 Ω.'],
        starterCircuit: modifyParam('zener_regulator', 'R1', 'resistance', 10000, 'Starved'),
        solutionCircuit: getPresetCircuit('zener_regulator'),
        goals: [
          {
            id: 'l13-t1',
            description: 'Restore V(RL) to 5.1 V (4.8–5.4 V)',
            kind: 'component_voltage',
            componentLabel: 'RL',
            min: 4.8,
            max: 5.4,
            unit: 'V',
          },
        ],
      },
    },
  },

  // Ch 14 Lab
  {
    id: 'lab_ch14_bjt_switch',
    chapterNumber: 14,
    title: 'NPN Transistor Switching',
    subtitle: 'Drive an LED load into saturation and diagnose base starvation',
    difficulty: 'intermediate',
    estimatedMinutes: 15,
    theoryRecap:
      'In a BJT switch, a small base current $I_B$ controls a much larger collector current $I_C \\le \\beta I_B$. When $\\beta I_B > I_{C,\\text{sat}}$, the transistor saturates with low $V_{CE}$.',
    modes: {
      explore: {
        title: 'Observe Saturated BJT Switch',
        objective: 'Toggle SW1 and watch Q1 switch the collector LED cleanly ON and OFF.',
        instructions: [
          'With SW1 closed, verify LED1 conducts ~12–13 mA.',
          'Toggle SW1 open to cut off Q1 and turn LED1 off.',
        ],
        hints: ['Check V(Q1.C) dropping close to 0 V when saturated.'],
        starterCircuit: getPresetCircuit('npn_bjt_switch'),
        solutionCircuit: getPresetCircuit('npn_bjt_switch'),
        goals: [
          {
            id: 'l14-e1',
            description: 'LED1 current is 8–18 mA (ON)',
            kind: 'component_current',
            componentLabel: 'LED1',
            min: 0.008,
            max: 0.018,
            unit: 'A',
          },
          {
            id: 'l14-e2',
            description: 'LED1 forward voltage is 1.5–2.6 V',
            kind: 'component_voltage',
            componentLabel: 'LED1',
            min: 1.5,
            max: 2.6,
            unit: 'V',
          },
        ],
      },
      build: {
        title: 'Brighten the Collector LED',
        objective: 'RC is set to 1 kΩ, dimming the LED (~3 mA). Adjust RC to drive 10–18 mA.',
        instructions: [
          'Estimate $R_C \\approx \\frac{5 - 2.1}{0.013} \\approx 220\\,\\Omega$.',
          'Update RC to brighten LED1 into the target current window.',
        ],
        hints: ['Set RC = 220 Ω.'],
        starterCircuit: modifyParam('npn_bjt_switch', 'RC', 'resistance', 1000, 'Dim LED'),
        solutionCircuit: getPresetCircuit('npn_bjt_switch'),
        goals: [
          {
            id: 'l14-b1',
            description: 'LED1 current reaches 10–18 mA',
            kind: 'component_current',
            componentLabel: 'LED1',
            min: 0.01,
            max: 0.018,
            unit: 'A',
          },
        ],
      },
      troubleshoot: {
        title: 'Insufficient Base Drive',
        objective: 'LED1 barely glows because RB was replaced with 1 MΩ. Restore full saturation.',
        instructions: [
          'Notice how little base current flows through RB = 1 MΩ (~4.3 µA).',
          'Change RB back to 10 kΩ so Q1 saturates cleanly.',
        ],
        hints: ['Set RB from 1 MΩ down to 10 kΩ.'],
        starterCircuit: modifyParam('npn_bjt_switch', 'RB', 'resistance', 1000000, 'Weak Drive'),
        solutionCircuit: getPresetCircuit('npn_bjt_switch'),
        goals: [
          {
            id: 'l14-t1',
            description: 'Restore LED1 current to 10–18 mA',
            kind: 'component_current',
            componentLabel: 'LED1',
            min: 0.01,
            max: 0.018,
            unit: 'A',
          },
        ],
      },
    },
  },
];

export const CHAPTERS_PART_2: Chapter[] = [
  // =========================================================================
  // Chapter 3: Units associated with basic electrical quantities
  // =========================================================================
  {
    number: 3,
    partNumber: 2,
    title: 'Units associated with basic electrical quantities',
    subtitle: 'SI base units, prefixes, charge, work, power, EMF, resistance & conductance',
    summary:
      'Establish the coherent SI unit system for electrical engineering—converting prefixes cleanly and linking charge, current, force, work, energy, power, voltage, resistance, and conductance.',
    learningObjectives: [
      'Convert fluently between SI prefixes from pico ($10^{-12}$) to giga ($10^{9}$).',
      'Calculate electric charge $Q = It$, work $W = Fs = Pt$, and electrical power $P = W/t$.',
      'Distinguish between electromotive force (e.m.f.), potential difference (p.d.), resistance, and conductance.',
    ],
    estimatedMinutes: 35,
    presetIds: ['ohms_law'],
    labIds: ['lab_ch3_units_power'],
    sections: [
      {
        id: 'ch3-s1',
        title: '3.1 SI Units & Engineering Prefixes',
        body:
          'The International System of Units (**SI**) keeps every fundamental electrical equation free of awkward conversion constants. Base units include the **metre (m)**, **kilogram (kg)**, **second (s)**, **ampere (A)**, and **kelvin (K)**. Prefixes jump in factors of $10^3$: **p** ($10^{-12}$), **n** ($10^{-9}$), **µ** ($10^{-6}$), **m** ($10^{-3}$), **k** ($10^{3}$), **M** ($10^{6}$), and **G** ($10^{9}$).',
        formulas: [
          {
            id: 'ch3-f-prefix',
            name: 'Charge & Current',
            latex: 'Q = I t \\quad [\\text{C} = \\text{A}\\cdot\\text{s}]',
            variables: 'Q = charge (C), I = current (A), t = time (s)',
            unit: 'C',
          },
        ],
        keyTakeaways: [
          'Always convert values to base SI units (V, A, Ω, s, m) before substituting into multi-term formulas.',
          'One ampere equals one coulomb of charge passing a point every second.',
        ],
      },
      {
        id: 'ch3-s2',
        title: '3.2 Force, Work, Energy & Power',
        body:
          '**Force** ($F = ma$, in newtons) acting through a displacement $s$ performs **work** ($W = Fs$, in joules). **Energy** is the capacity to do work and shares the **joule (J)**—though utility bills commonly use the **kilowatt-hour** ($1\\,\\text{kWh} = 3.6\\,\\text{MJ}$). **Power** is the rate of transferring energy ($P = W/t$, in watts).',
        formulas: [
          {
            id: 'ch3-f-work',
            name: 'Work & Power',
            latex: 'W = F s = P t, \\qquad P = \\frac{W}{t}',
            unit: 'J / W',
          },
        ],
        keyTakeaways: [
          '$1\\,\\text{W} = 1\\,\\text{J/s}$ and $1\\,\\text{kWh} = 1000\\,\\text{W} \\times 3600\\,\\text{s} = 3.6\\,\\text{MJ}$.',
          'Energy is conserved: input electrical power equals useful output power plus losses.',
        ],
        presetId: 'ohms_law',
      },
      {
        id: 'ch3-s3',
        title: '3.3 E.m.f., Potential Difference, Resistance & Conductance',
        body:
          'A **potential difference (p.d.)** of $1\\,\\text{V}$ means $1\\,\\text{J}$ of energy is converted per coulomb of charge moving between two points ($V = W/Q$). **Electromotive force (e.m.f.)** is the source voltage driving charge around the circuit. **Resistance ($R$, Ω)** opposes current flow, whereas its reciprocal **conductance ($G = 1/R$, siemens S)** measures how readily a path conducts.',
        formulas: [
          {
            id: 'ch3-f-g',
            name: 'Potential Difference & Conductance',
            latex: 'V = \\frac{W}{Q}, \\qquad G = \\frac{1}{R}',
            unit: 'V / S',
          },
        ],
        keyTakeaways: [
          'A $250\\,\\Omega$ resistor has a conductance of $G = 1/250 = 4\\,\\text{mS}$.',
          'Efficiency is dimensionless: $\\eta = \\frac{P_{\\text{out}}}{P_{\\text{in}}} \\times 100\\%$.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch3-ex1',
        title: 'Charge & Energy Delivered to a Heater',
        problem:
          'A $12\\,\\text{V}$ heater draws $2.5\\,\\text{A}$ for $4\\,\\text{minutes}$. Calculate the charge transferred and total energy consumed.',
        given: ['$V = 12\\,\\text{V}$', '$I = 2.5\\,\\text{A}$', '$t = 4 \\times 60 = 240\\,\\text{s}$'],
        steps: [
          'Charge: $Q = It = 2.5 \\times 240 = 600\\,\\text{C}$.',
          'Power: $P = VI = 12 \\times 2.5 = 30\\,\\text{W}$.',
          'Energy: $W = Pt = 30 \\times 240 = 7200\\,\\text{J} = 7.2\\,\\text{kJ}$.',
        ],
        answer: '$Q = 600\\,\\text{C},\\; W = 7.2\\,\\text{kJ}$',
      },
      {
        id: 'ch3-ex2',
        title: 'Converting Conductance & Prefix Scaling',
        problem: 'Calculate the resistance of a component with conductance $G = 2.5\\,\\text{mS}$.',
        given: ['$G = 2.5 \\times 10^{-3}\\,\\text{S}$'],
        steps: [
          'Use $R = 1/G$.',
          'Substitute in SI units: $R = \\frac{1}{2.5 \\times 10^{-3}} = 400\\,\\Omega$.',
        ],
        answer: '$R = 400\\,\\Omega$',
      },
    ],
    flashcards: [
      { id: 'ch3-fc1', chapterNumber: 3, front: 'SI unit of electric charge and its base definition?', back: 'Coulomb (C) = ampere-second ($1\\,\\text{C} = 1\\,\\text{A}\\cdot\\text{s}$).', category: 'definition' },
      { id: 'ch3-fc2', chapterNumber: 3, front: 'SI unit of conductance?', back: 'Siemens (S), equal to $\\Omega^{-1}$ ($G = 1/R$).', category: 'symbol' },
      { id: 'ch3-fc3', chapterNumber: 3, front: 'How many joules are in $1\\,\\text{kWh}$?', back: '$3.6\\,\\text{MJ}$ ($3.6 \\times 10^6\\,\\text{J}$).', category: 'formula' },
      { id: 'ch3-fc4', chapterNumber: 3, front: 'Write the powers of ten for `p`, `n`, `µ`, `m`, `k`, `M`, `G`.', back: '$10^{-12}, 10^{-9}, 10^{-6}, 10^{-3}, 10^3, 10^6, 10^9$.', category: 'symbol' },
      { id: 'ch3-fc5', chapterNumber: 3, front: 'What is $1\\,\\text{volt}$ in terms of energy and charge?', back: '$1\\,\\text{joule per coulomb}$ ($1\\,\\text{V} = 1\\,\\text{J/C}$).', category: 'definition' },
    ],
    quiz: [
      {
        id: 'ch3-q1',
        chapterNumber: 3,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A constant current of $400\\,\\text{mA}$ flows for $2\\,\\text{minutes}$. How much charge is transferred?',
        correctValue: 48,
        tolerancePercent: 1,
        unit: 'C',
        hint: 'Convert 400 mA to 0.4 A and 2 min to 120 s.',
        explanation: '$Q = It = 0.4 \\times 120 = 48\\,\\text{C}$.',
      },
      {
        id: 'ch3-q2',
        chapterNumber: 3,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Which SI unit is equivalent to $\\text{J/s}$?',
        options: ['Coulomb', 'Watt', 'Siemens', 'Ohm'],
        correctIndex: 1,
        explanation: 'Power is the rate of energy transfer: $1\\,\\text{W} = 1\\,\\text{J/s}$.',
      },
      {
        id: 'ch3-q3',
        chapterNumber: 3,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Calculate the conductance (in mS) of a $200\\,\\Omega$ resistor.',
        correctValue: 5,
        tolerancePercent: 1,
        unit: 'mS',
        explanation: '$G = 1/200 = 0.005\\,\\text{S} = 5\\,\\text{mS}$.',
      },
      {
        id: 'ch3-q4',
        chapterNumber: 3,
        type: 'circuit',
        difficulty: 'easy',
        prompt: 'In the Ohm’s law circuit, adjust **R1** so the power dissipated equals **$0.2\\,\\text{W}$** ($200\\,\\text{mW}$) at $10\\,\\text{V}$.',
        presetId: 'ohms_law',
        starterCircuit: getPresetCircuit('ohms_law'),
        hint: 'Use R = V² / P = 100 / 0.2 = 500 Ω.',
        goals: [
          { id: 'ch3-g1', description: 'P(R1) is 0.2 W (0.18–0.22 W)', kind: 'component_power', componentLabel: 'R1', min: 0.18, max: 0.22, unit: 'W' },
        ],
        explanation: 'With $R_1 = 500\\,\\Omega$, $I = 20\\,\\text{mA}$ and $P = 10 \\times 0.02 = 0.2\\,\\text{W}$.',
      },
    ],
  },

  // =========================================================================
  // Chapter 4: An introduction to electric circuits
  // =========================================================================
  {
    number: 4,
    partNumber: 2,
    title: 'An introduction to electric circuits',
    subtitle: 'Symbols, meters, Ohm’s law, power dissipation, effects of current & fuses',
    summary:
      'Learn standard schematic symbols, proper ammeter/voltmeter connection, Ohm’s law calculations, electrical power and energy, conductors vs. insulators, and overcurrent protection with fuses.',
    learningObjectives: [
      'Identify standard symbols and connect ammeters in series and voltmeters in parallel.',
      'Apply Ohm’s law ($V = IR$) and power relations ($P = VI = I^2R = V^2/R$).',
      'Explain heating, magnetic, and chemical effects of electric current and size protective fuses.',
    ],
    estimatedMinutes: 35,
    presetIds: ['ohms_law', 'led_current_limiter'],
    labIds: ['lab_ch4_ohms_law'],
    sections: [
      {
        id: 'ch4-s1',
        title: '4.1 Standard Symbols & Connecting Meters',
        body:
          'Every electric circuit requires a closed conductive path from a source through a load and back. To measure without disturbing the circuit:\n- An **ammeter** has very low resistance and is connected **in series** with the branch whose current you want to measure.\n- A **voltmeter** has very high resistance and is connected **in parallel** across the two points of interest.',
        keyTakeaways: [
          'Never place an ammeter directly in parallel across a voltage source—its near-zero resistance creates a short circuit.',
          'Ideal voltmeters draw zero current; ideal ammeters drop zero voltage.',
        ],
        presetId: 'ohms_law',
      },
      {
        id: 'ch4-s2',
        title: '4.2 Ohm’s Law & Linear V–I Characteristics',
        body:
          '**Ohm’s law** states that current through a metallic conductor at constant temperature is directly proportional to the potential difference across it ($I = V/R$). Plotting $I$ against $V$ yields a straight line through the origin; steeper slope means lower resistance.',
        formulas: [
          {
            id: 'ch4-f-ohm',
            name: "Ohm's Law Triangle",
            latex: 'V = IR, \\quad I = \\frac{V}{R}, \\quad R = \\frac{V}{I}',
            unit: 'V / A / Ω',
          },
          {
            id: 'ch4-f-pwr',
            name: 'Three Forms of Power',
            latex: 'P = VI = I^2 R = \\frac{V^2}{R}',
            unit: 'W',
          },
        ],
        keyTakeaways: [
          'For constant voltage, halving resistance doubles current and **doubles** power.',
          'For constant current, doubling resistance **doubles** power ($P = I^2R$).',
        ],
      },
      {
        id: 'ch4-s3',
        title: '4.3 Main Effects of Current & Fuses',
        body:
          'Electric current produces three principal effects used daily in engineering:\n1. **Heating effect** ($I^2Rt$): kettles, filaments, and fuses.\n2. **Magnetic effect**: motors, relays, loudspeakers, and transformers.\n3. **Chemical effect**: electroplating and battery charging.\n\nA **fuse** exploits the heating effect intentionally: its thin wire melts when current exceeds its rating, isolating faults safely before cables overheat.',
        keyTakeaways: [
          'Always select a fuse rated slightly above normal full-load current (e.g. a 3 A fuse for a 2.1 A appliance).',
          'Conventional current flows from **+** to **−**; electron flow moves from **−** to **+**.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch4-ex1',
        title: 'Selecting a Fuse for a Heater',
        problem: 'A $230\\,\\text{V}$ electric heater is rated at $1.8\\,\\text{kW}$. Calculate its running current and resistance.',
        steps: [
          'Current: $I = \\frac{P}{V} = \\frac{1800}{230} \\approx 7.83\\,\\text{A}$.',
          'Resistance: $R = \\frac{V}{I} = \\frac{230}{7.83} \\approx 29.4\\,\\Omega$.',
          'Choose a standard fuse above $7.83\\,\\text{A}$ (e.g., $10\\,\\text{A}$ or $13\\,\\text{A}$ UK plug fuse).',
        ],
        answer: '$I = 7.83\\,\\text{A},\\; R = 29.4\\,\\Omega$',
      },
      {
        id: 'ch4-ex2',
        title: 'Resistor Power Rating Check',
        problem: 'Can a quarter-watt ($0.25\\,\\text{W}$) $470\\,\\Omega$ resistor safely handle $12\\,\\text{V}$?',
        steps: [
          'Compute power: $P = \\frac{V^2}{R} = \\frac{12^2}{470} = \\frac{144}{470} \\approx 0.306\\,\\text{W}$.',
          'Compare to rating: $0.306\\,\\text{W} > 0.25\\,\\text{W}$, so it will overheat.',
        ],
        answer: 'No — $0.306\\,\\text{W}$ exceeds the $0.25\\,\\text{W}$ rating; use at least a $0.5\\,\\text{W}$ part.',
      },
    ],
    flashcards: [
      { id: 'ch4-fc1', chapterNumber: 4, front: 'How must an ammeter be connected in a circuit?', back: 'In **series** with the component/branch being measured.', category: 'practical' },
      { id: 'ch4-fc2', chapterNumber: 4, front: 'How must a voltmeter be connected in a circuit?', back: 'In **parallel** across the component/terminals being measured.', category: 'practical' },
      { id: 'ch4-fc3', chapterNumber: 4, front: 'State the three equivalent DC power formulas.', back: '$P = VI$, $P = I^2R$, and $P = V^2/R$.', category: 'formula' },
      { id: 'ch4-fc4', chapterNumber: 4, front: 'Name the three main physical effects of electric current.', back: 'Heating, magnetic, and chemical effects.', category: 'definition' },
      { id: 'ch4-fc5', chapterNumber: 4, front: 'Why are fuses rated slightly above normal operating current?', back: 'To tolerate normal load (and brief inrush) while melting rapidly under fault overcurrent.', category: 'practical' },
    ],
    quiz: [
      {
        id: 'ch4-q1',
        chapterNumber: 4,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'What voltage is needed to push $15\\,\\text{mA}$ through a $680\\,\\Omega$ resistor?',
        correctValue: 10.2,
        tolerancePercent: 1.5,
        unit: 'V',
        explanation: '$V = IR = 0.015 \\times 680 = 10.2\\,\\text{V}$.',
      },
      {
        id: 'ch4-q2',
        chapterNumber: 4,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'An ideal voltmeter has which internal resistance?',
        options: ['Zero', '1 Ω', '1 kΩ', 'Infinite'],
        correctIndex: 3,
        explanation: 'High (ideally infinite) resistance prevents the voltmeter from drawing current and loading the circuit.',
      },
      {
        id: 'ch4-q3',
        chapterNumber: 4,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A $10\\,\\Omega$ resistor carries $3\\,\\text{A}$ for $5\\,\\text{s}$. How much heat energy is produced?',
        correctValue: 450,
        tolerancePercent: 1,
        unit: 'J',
        explanation: '$W = I^2 R t = 3^2 \\times 10 \\times 5 = 450\\,\\text{J}$.',
      },
      {
        id: 'ch4-q4',
        chapterNumber: 4,
        type: 'circuit',
        difficulty: 'easy',
        prompt: 'Set **R1** in this $10\\,\\text{V}$ circuit so the current is **$5\\,\\text{mA}$**.',
        presetId: 'ohms_law',
        starterCircuit: getPresetCircuit('ohms_law'),
        hint: 'R = 10 V / 0.005 A = 2000 Ω (2 kΩ).',
        goals: [
          { id: 'ch4-g1', description: 'Current through R1 is 5 mA (4.5–5.5 mA)', kind: 'component_current', componentLabel: 'R1', min: 0.0045, max: 0.0055, unit: 'A' },
        ],
        explanation: '$R = V/I = 10/0.005 = 2\\,\\text{k}\\Omega$.',
      },
    ],
  },

  // =========================================================================
  // Chapter 5: Resistance variation
  // =========================================================================
  {
    number: 5,
    partNumber: 2,
    title: 'Resistance variation',
    subtitle: 'Conductor dimensions, resistivity, temperature coefficient & resistor color codes',
    summary:
      'Explore how material resistivity, length, cross-sectional area, and temperature alter resistance, and decode standard 4-band and 5-band resistor color markings accurately.',
    learningObjectives: [
      'Calculate conductor resistance using $R = \\rho l / a$.',
      'Predict resistance shifts with temperature using $R_\\theta = R_0(1 + \\alpha_0\\theta)$.',
      'Read 4-band and 5-band resistor color codes and verify ohmic tolerance bounds.',
    ],
    estimatedMinutes: 30,
    presetIds: ['ohms_law'],
    visualizerId: 'resistor_color',
    sections: [
      {
        id: 'ch5-s1',
        title: '5.1 Resistivity & Conductor Dimensions',
        body:
          'A uniform conductor’s resistance grows linearly with its length $l$ and decreases inversely with cross-sectional area $a$. The material constant **resistivity ($\\rho$, Ω·m)** separates conductors (copper: $1.7\\times 10^{-8}\\,\\Omega\\cdot\\text{m}$) from insulators (glass, rubber: $>10^{12}\\,\\Omega\\cdot\\text{m}$).',
        formulas: [
          {
            id: 'ch5-f-rho',
            name: 'Resistance from Geometry',
            latex: 'R = \\frac{\\rho l}{a}',
            variables: 'ρ = resistivity (Ω·m), l = length (m), a = area (m²)',
            unit: 'Ω',
          },
        ],
        keyTakeaways: [
          'Doubling length doubles $R$; doubling diameter multiplies area by 4 and **quarters** $R$.',
          'Copper and aluminium dominate power cables due to low resistivity and cost.',
        ],
      },
      {
        id: 'ch5-s2',
        title: '5.2 Temperature Coefficient of Resistance',
        body:
          'Pure metals have a **positive temperature coefficient (PTC)**—their resistance increases as lattice vibrations scatter electrons at higher temperatures. Carbon and semiconductors generally exhibit a **negative temperature coefficient (NTC)**, used widely in thermistors.',
        formulas: [
          {
            id: 'ch5-f-temp',
            name: 'Temperature Variation',
            latex: 'R_\\theta = R_0(1 + \\alpha_0\\theta), \\qquad \\frac{R_1}{R_2} = \\frac{1 + \\alpha_0\\theta_1}{1 + \\alpha_0\\theta_2}',
            unit: 'Ω',
          },
        ],
        keyTakeaways: [
          'Copper has $\\alpha_0 \\approx 0.00426\\,^\\circ\\text{C}^{-1}$ (so resistance rises ~4.3% per 10 °C rise).',
          'Use the ratio form when $R_0$ at $0^\\circ\\text{C}$ is not given.',
        ],
      },
      {
        id: 'ch5-s3',
        title: '5.3 Resistor Colour Codes & Tolerances',
        body:
          'Axial-lead resistors mark value and tolerance with painted bands. On a **4-band** resistor, the first two bands are digits, the third is the power-of-ten multiplier, and the fourth is tolerance (gold = ±5%, silver = ±10%). On a **5-band** precision resistor, the first three bands are digits, the fourth is the multiplier, and the fifth is tolerance (brown = ±1%, red = ±2%).',
        visualizerId: 'resistor_color',
        keyTakeaways: [
          'Digit mnemonic (0–9): Black(0), Brown(1), Red(2), Orange(3), Yellow(4), Green(5), Blue(6), Violet(7), Grey(8), White(9).',
          'Use the interactive **Resistor Colour Code Tool** above to test 4-band and 5-band combinations.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch5-ex1',
        title: 'Resistance of a Copper Cable',
        problem: 'Find the resistance of $500\\,\\text{m}$ of copper wire with cross-sectional area $2.5\\,\\text{mm}^2$ ($\\rho = 1.7\\times 10^{-8}\\,\\Omega\\cdot\\text{m}$).',
        steps: [
          'Convert area to $\\text{m}^2$: $a = 2.5\\times 10^{-6}\\,\\text{m}^2$.',
          'Substitute: $R = \\frac{1.7\\times 10^{-8} \\times 500}{2.5\\times 10^{-6}} = 3.4\\,\\Omega$.',
        ],
        answer: '$R = 3.4\\,\\Omega$',
      },
      {
        id: 'ch5-ex2',
        title: 'Motor Winding Temperature Rise',
        problem: 'A copper coil measures $20\\,\\Omega$ at $20^\\circ\\text{C}$. Find its resistance at $70^\\circ\\text{C}$ given $\\alpha_{20} = 0.00393\\,^\\circ\\text{C}^{-1}$.',
        steps: [
          'Temperature rise $\\Delta\\theta = 70 - 20 = 50^\\circ\\text{C}$.',
          'Calculate: $R_{70} = 20\\bigl(1 + 0.00393 \\times 50\\bigr) = 20(1.1965) = 23.93\\,\\Omega$.',
        ],
        answer: '$R_{70} \\approx 23.9\\,\\Omega$',
      },
    ],
    flashcards: [
      { id: 'ch5-fc1', chapterNumber: 5, front: 'Formula linking resistivity, length, and area?', back: '$R = \\frac{\\rho l}{a}$ (Ω).', category: 'formula' },
      { id: 'ch5-fc2', chapterNumber: 5, front: 'SI unit of resistivity $\\rho$?', back: 'Ohm-metre ($\\Omega\\cdot\\text{m}$).', category: 'symbol' },
      { id: 'ch5-fc3', chapterNumber: 5, front: 'Decode a 4-band resistor: Yellow–Violet–Red–Gold.', back: '$47 \\times 10^2 = 4.7\\,\\text{k}\\Omega \\pm 5\\%$.', category: 'practical' },
      { id: 'ch5-fc4', chapterNumber: 5, front: 'How does carbon resistance change as temperature increases?', back: 'It **decreases** (negative temperature coefficient, NTC).', category: 'law' },
      { id: 'ch5-fc5', chapterNumber: 5, front: 'What happens to a wire’s resistance if its diameter is doubled (same length)?', back: 'Resistance becomes **one-quarter** (area quadruples).', category: 'practical' },
    ],
    quiz: [
      {
        id: 'ch5-q1',
        chapterNumber: 5,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'What is the nominal value of a 4-band resistor marked **Brown–Black–Orange–Gold**?',
        options: ['$1\\,\\text{k}\\Omega \\pm 5\\%$', '$10\\,\\text{k}\\Omega \\pm 5\\%$', '$100\\,\\text{k}\\Omega \\pm 5\\%$', '$10\\,\\text{k}\\Omega \\pm 10\\%$'],
        correctIndex: 1,
        explanation: 'Brown=1, Black=0, Orange=×10³, Gold=±5% → $10\\,\\text{k}\\Omega \\pm 5\\%$.',
      },
      {
        id: 'ch5-q2',
        chapterNumber: 5,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A $100\\,\\text{m}$ wire has resistance $2\\,\\Omega$. What is the resistance of $350\\,\\text{m}$ of the same wire?',
        correctValue: 7,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$R \\propto l$, so $R = 2 \\times (350/100) = 7\\,\\Omega$.',
      },
      {
        id: 'ch5-q3',
        chapterNumber: 5,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A resistor has $R_0 = 50\\,\\Omega$ and $\\alpha_0 = 0.004\\,^\\circ\\text{C}^{-1}$. Find $R$ at $50^\\circ\\text{C}$.',
        correctValue: 60,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$R_{50} = 50(1 + 0.004 \\times 50) = 50(1.2) = 60\\,\\Omega$.',
      },
      {
        id: 'ch5-q4',
        chapterNumber: 5,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Which material exhibits a **negative** temperature coefficient of resistance?',
        options: ['Copper', 'Aluminium', 'Carbon', 'Tungsten'],
        correctIndex: 2,
        explanation: 'Pure metals are PTC; carbon and most semiconductors are NTC.',
      },
    ],
  },

  // =========================================================================
  // Chapter 6: Batteries and alternative sources of energy
  // =========================================================================
  {
    number: 6,
    partNumber: 2,
    title: 'Batteries and alternative sources of energy',
    subtitle: 'Primary/secondary cells, internal resistance, cell arrays & renewables',
    summary:
      'Compare primary and secondary electrochemical cells, model terminal voltage with internal resistance, combine cells in series and parallel, and survey solar, fuel cell, wind, and hydro alternatives.',
    learningObjectives: [
      'Calculate terminal voltage $V = E - Ir$ and internal power loss $I^2r$.',
      'Combine identical cells in series (higher voltage) and parallel (higher current capacity).',
      'Contrast primary, lead-acid, NiMH, and lithium-ion cells plus alternative energy sources.',
    ],
    estimatedMinutes: 30,
    presetIds: ['battery_internal_resistance'],
    labIds: ['lab_ch6_battery_ir'],
    sections: [
      {
        id: 'ch6-s1',
        title: '6.1 EMF, Internal Resistance & Terminal Voltage',
        body:
          'An ideal voltage source maintains constant terminal voltage regardless of current. Real batteries exhibit **internal resistance ($r$)** from electrolytes and electrodes, causing terminal potential difference to droop under load: $V = E - Ir$. Measuring open-circuit voltage gives $E$; applying a known load reveals $r$.',
        formulas: [
          {
            id: 'ch6-f-bat',
            name: 'Loaded Cell Equation',
            latex: 'V = E - Ir, \\qquad I = \\frac{E}{R_L + r}',
            unit: 'V / A',
          },
        ],
        keyTakeaways: [
          'As batteries age or cool down, $r$ increases—causing large voltage sag during starter cranks.',
          'Maximum theoretical short-circuit current is $I_{sc} = E / r$.',
        ],
        presetId: 'battery_internal_resistance',
      },
      {
        id: 'ch6-s2',
        title: '6.2 Cells in Series & Parallel',
        body:
          'Connecting $n$ identical cells in **series** adds both their EMFs and internal resistances ($E_T = nE,\\; r_T = nr$). Connecting $m$ identical cells in **parallel** keeps voltage equal to one cell while dividing internal resistance ($E_T = E,\\; r_T = r/m$) and multiplying amp-hour (Ah) capacity.',
        keyTakeaways: [
          'EV battery packs combine series strings (to reach 400–800 V) with parallel modules (for range and peak current).',
        ],
      },
      {
        id: 'ch6-s3',
        title: '6.3 Secondary Cells & Alternative Energy Sources',
        body:
          '**Primary cells** (alkaline, lithium primary) are single-use; **secondary cells** (lead-acid, NiMH, lithium-ion) are rechargeable. Beyond batteries, modern energy systems rely on **photovoltaic (solar) cells**, **hydrogen fuel cells**, **wind turbines**, **hydroelectric generation**, and **tidal/geothermal** conversion.',
        keyTakeaways: [
          'Lead-acid cells deliver ~2.0 V nominal; lithium-ion cells deliver ~3.6–3.7 V nominal with high energy density.',
          'Battery capacity is rated in **Ah** (or **Wh** = Ah × nominal V).',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch6-ex1',
        title: 'Series Battery Pack Calculation',
        problem: 'Six cells, each $E = 2\\,\\text{V}$ and $r = 0.2\\,\\Omega$, are connected in series across a $10.8\\,\\Omega$ load. Find current and terminal voltage.',
        steps: [
          'Total EMF: $E_T = 6 \\times 2 = 12\\,\\text{V}$.',
          'Total internal resistance: $r_T = 6 \\times 0.2 = 1.2\\,\\Omega$.',
          'Current: $I = \\frac{12}{10.8 + 1.2} = 1.0\\,\\text{A}$.',
          'Terminal voltage: $V = 12 - 1.0(1.2) = 10.8\\,\\text{V}$.',
        ],
        answer: '$I = 1.0\\,\\text{A},\\; V = 10.8\\,\\text{V}$',
      },
      {
        id: 'ch6-ex2',
        title: 'Battery Runtime Estimate',
        problem: 'A $12\\,\\text{V}$, $60\\,\\text{Ah}$ battery powers a $72\\,\\text{W}$ lamp. Estimate its ideal runtime.',
        steps: [
          'Current draw: $I = P / V = 72 / 12 = 6\\,\\text{A}$.',
          'Runtime: $t = 60\\,\\text{Ah} / 6\\,\\text{A} = 10\\,\\text{hours}$.',
        ],
        answer: '$10\\,\\text{hours}$ (less in practice due to discharge-rate derating).',
      },
    ],
    flashcards: [
      { id: 'ch6-fc1', chapterNumber: 6, front: 'Equation relating battery terminal voltage, EMF, current, and internal resistance?', back: '$V = E - Ir$ (discharging); $V = E + Ir$ (charging).', category: 'formula' },
      { id: 'ch6-fc2', chapterNumber: 6, front: 'What happens to $E_T$ and $r_T$ for 4 identical cells in parallel?', back: '$E_T = E$ (unchanged) and $r_T = r/4$.', category: 'law' },
      { id: 'ch6-fc3', chapterNumber: 6, front: 'Nominal voltage of a single lead-acid cell vs. Li-ion cell?', back: 'Lead-acid ≈ 2.0 V; Li-ion ≈ 3.6–3.7 V.', category: 'practical' },
      { id: 'ch6-fc4', chapterNumber: 6, front: 'What does a battery rating of 50 Ah signify?', back: 'Idealy delivers 50 A for 1 h, or 5 A for 10 h.', category: 'definition' },
      { id: 'ch6-fc5', chapterNumber: 6, front: 'Difference between primary and secondary cells?', back: 'Primary cells cannot be recharged; secondary cells are reversible and rechargeable.', category: 'definition' },
    ],
    quiz: [
      {
        id: 'ch6-q1',
        chapterNumber: 6,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A $9\\,\\text{V}$ battery with $r = 1.5\\,\\Omega$ supplies $0.8\\,\\text{A}$. Find its terminal voltage.',
        correctValue: 7.8,
        tolerancePercent: 1,
        unit: 'V',
        explanation: '$V = E - Ir = 9 - (0.8)(1.5) = 7.8\\,\\text{V}$.',
      },
      {
        id: 'ch6-q2',
        chapterNumber: 6,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Three identical $1.5\\,\\text{V}$ cells with $r = 0.3\\,\\Omega$ are connected in **parallel**. The equivalent source is:',
        options: ['$4.5\\,\\text{V},\\; 0.9\\,\\Omega$', '$1.5\\,\\text{V},\\; 0.9\\,\\Omega$', '$1.5\\,\\text{V},\\; 0.1\\,\\Omega$', '$4.5\\,\\text{V},\\; 0.1\\,\\Omega$'],
        correctIndex: 2,
        explanation: 'Parallel cells share the same EMF ($1.5\\,\\text{V}$) and divide internal resistance by 3 ($0.1\\,\\Omega$).',
      },
      {
        id: 'ch6-q3',
        chapterNumber: 6,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A $12\\,\\text{V}$ battery drops to $10.5\\,\\text{V}$ when delivering $3\\,\\text{A}$. Find its internal resistance $r$.',
        correctValue: 0.5,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$r = \\frac{E - V}{I} = \\frac{12 - 10.5}{3} = 0.5\\,\\Omega$.',
      },
      {
        id: 'ch6-q4',
        chapterNumber: 6,
        type: 'circuit',
        difficulty: 'easy',
        prompt: 'Lower the load resistor **RL** in the battery circuit until the terminal voltage **V(RL)** drops to **$9\\,\\text{V}$**.',
        presetId: 'battery_internal_resistance',
        starterCircuit: getPresetCircuit('battery_internal_resistance'),
        hint: 'With E=12 V and r=2 Ω, V(RL)=9 V occurs at RL = 6 Ω.',
        goals: [
          { id: 'ch6-g1', description: 'Terminal voltage V(RL) is 8.7–9.3 V', kind: 'component_voltage', componentLabel: 'RL', min: 8.7, max: 9.3, unit: 'V' },
        ],
        explanation: 'At $R_L = 6\\,\\Omega$, $I = 12/8 = 1.5\\,\\text{A}$ and $V_L = 12 - 1.5(2) = 9\\,\\text{V}$.',
      },
    ],
  },

  // =========================================================================
  // Chapter 7: Series and parallel networks
  // =========================================================================
  {
    number: 7,
    partNumber: 2,
    title: 'Series and parallel networks',
    subtitle: 'Equivalent resistance, voltage divider, current divider & wiring lamps',
    summary:
      'Reduce series, parallel, and compound resistor networks cleanly, apply voltage-divider and current-divider rules, and analyze practical lamp and loading scenarios.',
    learningObjectives: [
      'Calculate equivalent resistance for series, parallel, and series–parallel networks.',
      'Apply voltage-divider and current-divider rules rapidly without full nodal setup.',
      'Distinguish how series vs. parallel wiring affects lamp brightness and fault tolerance.',
    ],
    estimatedMinutes: 35,
    presetIds: ['voltage_divider', 'series_parallel_dc'],
    labIds: ['lab_ch7_series_parallel'],
    sections: [
      {
        id: 'ch7-s1',
        title: '7.1 Series Networks & Voltage Division',
        body:
          'Elements in **series** share a single current path: $I$ is identical everywhere, voltages sum ($V = V_1 + V_2 + \\cdots$), and resistances add directly ($R_T = R_1 + R_2 + \\cdots$). For two series resistors, the **voltage divider** rule computes each drop immediately.',
        formulas: [
          {
            id: 'ch7-f-vdiv',
            name: 'Voltage Divider',
            latex: 'V_1 = \\left(\\frac{R_1}{R_1 + R_2}\\right)V, \\qquad V_2 = \\left(\\frac{R_2}{R_1 + R_2}\\right)V',
            unit: 'V',
          },
        ],
        keyTakeaways: [
          'The larger series resistor always drops the larger share of voltage.',
          'An open circuit anywhere in a series string stops current in **all** elements.',
        ],
        presetId: 'voltage_divider',
      },
      {
        id: 'ch7-s2',
        title: '7.2 Parallel Networks & Current Division',
        body:
          'Branches in **parallel** share the exact same voltage, while branch currents add to the total ($I = I_1 + I_2 + \\cdots$). Equivalent resistance is always **smaller** than the smallest individual branch. For two branches, the **product-over-sum** and **current-divider** formulas speed up hand analysis.',
        formulas: [
          {
            id: 'ch7-f-cdiv',
            name: 'Two-Branch Parallel & Current Divider',
            latex: 'R_T = \\frac{R_1 R_2}{R_1 + R_2}, \\qquad I_1 = \\left(\\frac{R_2}{R_1 + R_2}\\right)I',
            unit: 'Ω / A',
          },
        ],
        keyTakeaways: [
          'Notice the **opposite** numerator in current division: $R_2$ determines $I_1$ because more current takes the lower-resistance path.',
        ],
      },
      {
        id: 'ch7-s3',
        title: '7.3 Series–Parallel Reduction & Potentiometers',
        body:
          'Solve compound networks by collapsing inner parallel blocks into single equivalents, adding series elements, finding total current from the source, and then expanding backward to find individual voltages and branch currents. A **potentiometer** is simply a continuously adjustable voltage divider.',
        presetId: 'series_parallel_dc',
        keyTakeaways: [
          'Household lighting is wired in parallel so every lamp receives full mains voltage and stays lit if another fails.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch7-ex1',
        title: 'Current Divider Across Two Branches',
        problem: 'A total current of $12\\,\\text{A}$ splits between $R_1 = 4\\,\\Omega$ and $R_2 = 12\\,\\Omega$ in parallel. Find $I_1$ and $I_2$.',
        steps: [
          '$I_1 = \\frac{12}{4 + 12} \\times 12 = \\frac{12}{16} \\times 12 = 9\\,\\text{A}$.',
          '$I_2 = 12 - 9 = 3\\,\\text{A}$ (check: $V = 9\\times 4 = 36\\,\\text{V} = 3\\times 12$ ✓).',
        ],
        answer: '$I_1 = 9\\,\\text{A},\\; I_2 = 3\\,\\text{A}$',
      },
      {
        id: 'ch7-ex2',
        title: 'Series–Parallel Total Resistance',
        problem: 'Find the equivalent resistance of $10\\,\\Omega$ in series with ($20\\,\\Omega \\parallel 30\\,\\Omega$).',
        steps: [
          'Parallel block: $R_p = \\frac{20 \\times 30}{20 + 30} = \\frac{600}{50} = 12\\,\\Omega$.',
          'Add series resistor: $R_T = 10 + 12 = 22\\,\\Omega$.',
        ],
        answer: '$R_T = 22\\,\\Omega$',
      },
    ],
    flashcards: [
      { id: 'ch7-fc1', chapterNumber: 7, front: 'Product-over-sum formula for two parallel resistors?', back: '$R_T = \\frac{R_1 R_2}{R_1 + R_2}$.', category: 'formula' },
      { id: 'ch7-fc2', chapterNumber: 7, front: 'Current divider formula for branch 1 of two parallel resistors?', back: '$I_1 = \\frac{R_2}{R_1 + R_2} I_{\\text{total}}$.', category: 'formula' },
      { id: 'ch7-fc3', chapterNumber: 7, front: 'Equivalent resistance of $n$ identical resistors $R$ in parallel?', back: '$R_T = R / n$.', category: 'formula' },
      { id: 'ch7-fc4', chapterNumber: 7, front: 'What stays identical across all series elements?', back: 'Electric **current** ($I$).', category: 'law' },
      { id: 'ch7-fc5', chapterNumber: 7, front: 'What stays identical across all parallel branches?', back: 'Potential difference / **voltage** ($V$).', category: 'law' },
    ],
    quiz: [
      {
        id: 'ch7-q1',
        chapterNumber: 7,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'Find the equivalent resistance of a $6\\,\\Omega$ and a $12\\,\\Omega$ resistor in parallel.',
        correctValue: 4,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$R_T = \\frac{6 \\times 12}{6 + 12} = 4\\,\\Omega$.',
      },
      {
        id: 'ch7-q2',
        chapterNumber: 7,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A $20\\,\\text{V}$ supply feeds $R_1 = 300\\,\\Omega$ and $R_2 = 200\\,\\Omega$ in series. Find $V_{R2}$.',
        correctValue: 8,
        tolerancePercent: 1,
        unit: 'V',
        explanation: '$V_{R2} = \\frac{200}{500} \\times 20 = 8\\,\\text{V}$.',
      },
      {
        id: 'ch7-q3',
        chapterNumber: 7,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Adding another resistor in parallel with an existing network always:',
        options: ['Increases total resistance', 'Decreases total resistance', 'Leaves total resistance unchanged', 'Halves supply voltage'],
        correctIndex: 1,
        explanation: 'Adding a parallel branch creates an extra path for current, reducing total resistance.',
      },
      {
        id: 'ch7-q4',
        chapterNumber: 7,
        type: 'circuit',
        difficulty: 'medium',
        prompt: 'In the series–parallel network, change **R1** so the parallel pair drops **$8\\,\\text{V}$** instead of $12\\,\\text{V}$.',
        presetId: 'series_parallel_dc',
        starterCircuit: getPresetCircuit('series_parallel_dc'),
        hint: 'Set R1 = 200 Ω so R1 drops 16 V and R2‖R3 (100 Ω) drops 8 V.',
        goals: [
          { id: 'ch7-g1', description: 'V(R2) equals 8 V (7.5–8.5 V)', kind: 'component_voltage', componentLabel: 'R2', min: 7.5, max: 8.5, unit: 'V' },
        ],
        explanation: 'With $R_1 = 200\\,\\Omega$ and $R_{2\\parallel 3} = 100\\,\\Omega$, $V_{\\text{par}} = \\frac{100}{300}\\times 24 = 8\\,\\text{V}$.',
      },
    ],
  },

  // =========================================================================
  // Chapter 8: Capacitors and capacitance
  // =========================================================================
  {
    number: 8,
    partNumber: 2,
    title: 'Capacitors and capacitance',
    subtitle: 'Electric field, permittivity, parallel-plate geometry, combinations & energy',
    summary:
      'Analyze how capacitors store charge and energy in an electric field, compute permittivity and breakdown strength, combine series/parallel capacitors, and relate practical capacitor types.',
    learningObjectives: [
      'Relate charge, voltage, and capacitance ($Q = CV$) and compute electric field $E = V/d$.',
      'Calculate multi-plate capacitance $C = \\frac{\\varepsilon_0\\varepsilon_r A(n-1)}{d}$ and energy $W = \\frac{1}{2}CV^2$.',
      'Combine capacitors in parallel (add) and series (reciprocal sum).',
    ],
    estimatedMinutes: 35,
    presetIds: ['rc_charging'],
    labIds: ['lab_ch8_rc_capacitor'],
    sections: [
      {
        id: 'ch8-s1',
        title: '8.1 Charge, Electric Field & Permittivity',
        body:
          'A **capacitor** stores energy electrostatically in the dielectric separating two conductive plates. Applying voltage $V$ stores charge $Q = CV$. Inside the dielectric of thickness $d$, the electric field strength is $E = V/d$ (V/m) and the electric flux density is $D = Q/A$ (C/m²), linked by permittivity $\\varepsilon = \\varepsilon_0\\varepsilon_r$ where $\\varepsilon_0 = 8.85\\times 10^{-12}\\,\\text{F/m}$.',
        formulas: [
          {
            id: 'ch8-f-qcv',
            name: 'Capacitance & Field Relations',
            latex: 'C = \\frac{Q}{V}, \\quad E = \\frac{V}{d}, \\quad D = \\frac{Q}{A} = \\varepsilon_0\\varepsilon_r E',
            unit: 'F / V·m⁻¹',
          },
        ],
        keyTakeaways: [
          'Exceeding a dielectric’s **dielectric strength** (V/m) causes breakdown and permanent damage.',
        ],
      },
      {
        id: 'ch8-s2',
        title: '8.2 Parallel-Plate Geometry & Stored Energy',
        body:
          'For a capacitor with $n$ interleaved plates (giving $n - 1$ dielectric gaps), capacitance scales directly with area and relative permittivity $\\varepsilon_r$, and inversely with plate separation $d$. Stored energy rises with the **square** of voltage.',
        formulas: [
          {
            id: 'ch8-f-geom',
            name: 'Multi-Plate Capacitance & Energy',
            latex: 'C = \\frac{\\varepsilon_0\\varepsilon_r A(n-1)}{d}, \\qquad W = \\frac{1}{2}CV^2',
            unit: 'F / J',
          },
        ],
        keyTakeaways: [
          'Polarized **electrolytic** capacitors offer high µF values but must be connected with correct polarity.',
        ],
        presetId: 'rc_charging',
      },
      {
        id: 'ch8-s3',
        title: '8.3 Capacitors in Parallel & Series',
        body:
          'Capacitance combines **oppositely** to resistance: capacitors in **parallel** add directly ($C_P = C_1 + C_2 + \\cdots$) because effective plate area increases, whereas capacitors in **series** combine reciprocally ($\\frac{1}{C_S} = \\frac{1}{C_1} + \\frac{1}{C_2} + \\cdots$) because effective dielectric thickness increases.',
        formulas: [
          {
            id: 'ch8-f-comb',
            name: 'Series & Parallel Capacitance',
            latex: 'C_P = C_1 + C_2, \\qquad C_S = \\frac{C_1 C_2}{C_1 + C_2}',
            unit: 'F',
          },
        ],
        keyTakeaways: [
          'In series, every capacitor carries the **same charge $Q$**, so the smallest capacitance drops the **largest voltage**.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch8-ex1',
        title: 'Stored Charge & Energy',
        problem: 'A $100\\,\\mu\\text{F}$ capacitor is charged to $50\\,\\text{V}$. Find its stored charge and energy.',
        steps: [
          'Charge: $Q = CV = (100\\times 10^{-6})(50) = 5\\,\\text{mC}$.',
          'Energy: $W = \\frac{1}{2}CV^2 = 0.5(100\\times 10^{-6})(2500) = 0.125\\,\\text{J}$.',
        ],
        answer: '$Q = 5\\,\\text{mC},\\; W = 0.125\\,\\text{J}$',
      },
      {
        id: 'ch8-ex2',
        title: 'Series Capacitors Voltage Share',
        problem: 'A $2\\,\\mu\\text{F}$ and $6\\,\\mu\\text{F}$ capacitor are wired in series across $12\\,\\text{V}$. Find $C_T$ and the voltage across each.',
        steps: [
          'Equivalent: $C_T = \\frac{2 \\times 6}{2 + 6} = 1.5\\,\\mu\\text{F}$.',
          'Shared charge: $Q = C_T V = 1.5\\,\\mu\\text{F} \\times 12\\,\\text{V} = 18\\,\\mu\\text{C}$.',
          'Voltages: $V_1 = 18/2 = 9\\,\\text{V}$, $V_2 = 18/6 = 3\\,\\text{V}$.',
        ],
        answer: '$C_T = 1.5\\,\\mu\\text{F},\\; V_1 = 9\\,\\text{V},\\; V_2 = 3\\,\\text{V}$',
      },
    ],
    flashcards: [
      { id: 'ch8-fc1', chapterNumber: 8, front: 'Energy stored in a capacitor $C$ charged to voltage $V$?', back: '$W = \\frac{1}{2}CV^2$ (J).', category: 'formula' },
      { id: 'ch8-fc2', chapterNumber: 8, front: 'Value of permittivity of free space $\\varepsilon_0$?', back: '$8.85 \\times 10^{-12}\\,\\text{F/m}$.', category: 'symbol' },
      { id: 'ch8-fc3', chapterNumber: 8, front: 'Two $10\\,\\mu\\text{F}$ capacitors in series yield what total capacitance?', back: '$5\\,\\mu\\text{F}$.', category: 'practical' },
      { id: 'ch8-fc4', chapterNumber: 8, front: 'Why can’t a capacitor’s voltage jump instantaneously?', back: 'Because $i = C\\,dv/dt$ would require infinite current.', category: 'law' },
      { id: 'ch8-fc5', chapterNumber: 8, front: 'How do parallel capacitors combine?', back: 'They add directly: $C_T = C_1 + C_2 + \\cdots$.', category: 'formula' },
    ],
    quiz: [
      {
        id: 'ch8-q1',
        chapterNumber: 8,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'What charge (in mC) is stored on a $220\\,\\mu\\text{F}$ capacitor at $10\\,\\text{V}$?',
        correctValue: 2.2,
        tolerancePercent: 1,
        unit: 'mC',
        explanation: '$Q = CV = 220\\times 10^{-6} \\times 10 = 2.2\\,\\text{mC}$.',
      },
      {
        id: 'ch8-q2',
        chapterNumber: 8,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Calculate the energy stored in a $1000\\,\\mu\\text{F}$ capacitor charged to $20\\,\\text{V}$.',
        correctValue: 0.2,
        tolerancePercent: 1,
        unit: 'J',
        explanation: '$W = 0.5 \\times 10^{-3} \\times 20^2 = 0.2\\,\\text{J}$.',
      },
      {
        id: 'ch8-q3',
        chapterNumber: 8,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Doubling the voltage across a capacitor multiplies its stored energy by:',
        options: ['2', '4', '0.5', '1 (unchanged)'],
        correctIndex: 1,
        explanation: 'Since $W \\propto V^2$, doubling $V$ quadruples stored energy.',
      },
      {
        id: 'ch8-q4',
        chapterNumber: 8,
        type: 'circuit',
        difficulty: 'easy',
        prompt: 'Increase **V1** in the RC circuit so the capacitor charges above **$5.8\\,\\text{V}$**.',
        presetId: 'rc_charging',
        starterCircuit: getPresetCircuit('rc_charging'),
        hint: 'Raise V1 from 5 V to 10 V.',
        goals: [
          { id: 'ch8-g1', description: 'V(C1) reaches 5.8–10.2 V', kind: 'component_voltage', componentLabel: 'C1', min: 5.8, max: 10.2, unit: 'V' },
        ],
        explanation: 'Raising the step supply to $10\\,\\text{V}$ quadruples the capacitor’s steady-state stored energy.',
      },
    ],
  },

  // =========================================================================
  // Chapter 9: Magnetic circuits
  // =========================================================================
  {
    number: 9,
    partNumber: 2,
    title: 'Magnetic circuits',
    subtitle: 'Flux, flux density, MMF, magnetic field strength, permeability, B–H curves & reluctance',
    summary:
      'Analyze magnetic circuits by exact analogy with electric circuits: magnetomotive force (MMF) drives magnetic flux through reluctance determined by core length, area, and permeability.',
    learningObjectives: [
      'Calculate flux density $B = \\Phi/A$, MMF $F_m = NI$, and field strength $H = NI/l$.',
      'Relate $B$, $H$, and permeability $\\mu_0\\mu_r$ and interpret $B$–$H$ saturation curves.',
      'Compute series core + air-gap MMF using reluctance $S = l / (\\mu_0\\mu_r A)$.',
    ],
    estimatedMinutes: 35,
    presetIds: ['step_down_transformer'],
    visualizerId: 'magnetic_circuit',
    sections: [
      {
        id: 'ch9-s1',
        title: '9.1 Flux, Flux Density, MMF & Field Strength',
        body:
          'A coil of $N$ turns carrying current $I$ creates a **magnetomotive force** $F_m = NI$ (ampere-turns). Spread over a mean magnetic path length $l$, this sets up **magnetic field strength** $H = NI/l$ (A/m), producing **magnetic flux** $\\Phi$ (webers, Wb) and **flux density** $B = \\Phi/A$ (teslas, T).',
        formulas: [
          {
            id: 'ch9-f-mag',
            name: 'Core Magnetic Relations',
            latex: 'B = \\frac{\\Phi}{A}, \\quad F_m = NI, \\quad H = \\frac{NI}{l}, \\quad \\frac{B}{H} = \\mu_0\\mu_r',
            variables: 'μ₀ = 4π × 10⁻⁷ H/m',
            unit: 'T / A·m⁻¹',
          },
        ],
        visualizerId: 'magnetic_circuit',
        keyTakeaways: [
          'Explore the live toroidal core & air-gap simulator to watch flux drop dramatically as the gap widens.',
        ],
      },
      {
        id: 'ch9-s2',
        title: '9.2 Reluctance & Composite Magnetic Circuits',
        body:
          'Just as $I = V/R$, magnetic flux obeys Hopkinson’s law: $\\Phi = F_m / S$, where **reluctance** $S = \\frac{l}{\\mu_0\\mu_r A}$ (A/Wb). Because air has $\\mu_r = 1$ while steel has $\\mu_r \\approx 1000\\text{–}5000$, even a $1\\,\\text{mm}$ air gap often accounts for the **majority** of total MMF required.',
        formulas: [
          {
            id: 'ch9-f-rel',
            name: 'Magnetic Reluctance',
            latex: 'S = \\frac{F_m}{\\Phi} = \\frac{l}{\\mu_0\\mu_r A}',
            unit: 'A/Wb',
          },
        ],
        keyTakeaways: [
          'Total MMF around a series core + gap loop: $NI = H_{\\text{core}}l_{\\text{core}} + H_{\\text{gap}}l_{\\text{gap}}$.',
        ],
      },
      {
        id: 'ch9-s3',
        title: '9.3 B–H Magnetization Curves & Saturation',
        body:
          'Ferromagnetic materials do **not** have constant $\\mu_r$. As $H$ increases, magnetic domains align until the core approaches **saturation**, where large extra $H$ produces very little additional flux density $B$. Silicon steel is chosen for transformer cores to provide high permeability and narrow hysteresis loops.',
        keyTakeaways: [
          'Operating transformers slightly below the knee of the $B$–$H$ curve minimizes magnetizing current and core heating.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch9-ex1',
        title: 'Toroidal Core Flux Density',
        problem: 'A coil of $500$ turns carrying $2\\,\\text{A}$ is wound on a mean path of $0.4\\,\\text{m}$ with $\\mu_r = 800$. Find $H$ and $B$.',
        steps: [
          '$H = \\frac{NI}{l} = \\frac{500 \\times 2}{0.4} = 2500\\,\\text{A/m}$.',
          '$B = \\mu_0\\mu_r H = (4\\pi\\times 10^{-7})(800)(2500) \\approx 2.51\\,\\text{T}$.',
        ],
        answer: '$H = 2500\\,\\text{A/m},\\; B \\approx 2.51\\,\\text{T}$ (in practice a steel core would saturate earlier!).',
      },
      {
        id: 'ch9-ex2',
        title: 'Reluctance of an Air Gap',
        problem: 'Find the reluctance of a $1\\,\\text{mm}$ air gap with area $5\\times 10^{-4}\\,\\text{m}^2$.',
        steps: [
          '$S = \\frac{l}{\\mu_0 A} = \\frac{10^{-3}}{(4\\pi\\times 10^{-7})(5\\times 10^{-4})} \\approx 1.59\\times 10^6\\,\\text{A/Wb}$.',
        ],
        answer: '$S \\approx 1.59\\,\\text{MA/Wb}$',
      },
    ],
    flashcards: [
      { id: 'ch9-fc1', chapterNumber: 9, front: 'SI unit of magnetic flux $\\Phi$ and flux density $B$?', back: 'Flux: Weber (Wb). Flux density: Tesla (T = Wb/m²).', category: 'symbol' },
      { id: 'ch9-fc2', chapterNumber: 9, front: 'Value of permeability of free space $\\mu_0$?', back: '$4\\pi \\times 10^{-7}\\,\\text{H/m}$.', category: 'symbol' },
      { id: 'ch9-fc3', chapterNumber: 9, front: 'Electric-circuit analogue of magnetic reluctance $S$?', back: 'Electrical **resistance** $R$ (and MMF ↔ EMF, flux ↔ current).', category: 'definition' },
      { id: 'ch9-fc4', chapterNumber: 9, front: 'Why does a tiny air gap dominate total MMF?', back: 'Air has $\\mu_r = 1$, giving reluctance hundreds to thousands of times higher than steel per metre.', category: 'law' },
      { id: 'ch9-fc5', chapterNumber: 9, front: 'Formula for magnetic field strength $H$?', back: '$H = \\frac{NI}{l}$ (A/m).', category: 'formula' },
    ],
    quiz: [
      {
        id: 'ch9-q1',
        chapterNumber: 9,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A flux of $0.002\\,\\text{Wb}$ passes uniformly through a core area of $0.0025\\,\\text{m}^2$. Find flux density $B$.',
        correctValue: 0.8,
        tolerancePercent: 1,
        unit: 'T',
        explanation: '$B = \\Phi / A = 0.002 / 0.0025 = 0.8\\,\\text{T}$.',
      },
      {
        id: 'ch9-q2',
        chapterNumber: 9,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'Calculate the MMF produced by a $400$-turn coil carrying $1.5\\,\\text{A}$.',
        correctValue: 600,
        tolerancePercent: 1,
        unit: 'A',
        explanation: '$F_m = NI = 400 \\times 1.5 = 600\\,\\text{A·turns}$.',
      },
      {
        id: 'ch9-q3',
        chapterNumber: 9,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'In the analogy between electric and magnetic circuits, magnetic flux $\\Phi$ corresponds to:',
        options: ['Voltage', 'Current', 'Resistance', 'Conductivity'],
        correctIndex: 1,
        explanation: 'MMF corresponds to EMF, reluctance to resistance, and flux $\\Phi$ to current $I$.',
      },
      {
        id: 'ch9-q4',
        chapterNumber: 9,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Magnetic saturation occurs when:',
        options: [
          'Current drops to zero',
          'Air gap length is zero',
          'All magnetic domains align so further H adds little B',
          'Frequency drops below 50 Hz',
        ],
        correctIndex: 2,
        explanation: 'Once domains align, permeability drops sharply toward $\\mu_0$ and the $B$–$H$ curve flattens.',
      },
    ],
  },

  // =========================================================================
  // Chapter 10: Electromagnetism
  // =========================================================================
  {
    number: 10,
    partNumber: 2,
    title: 'Electromagnetism',
    subtitle: 'Magnetic fields around conductors, force F = BIl, Fleming’s left-hand rule & moving-coil principle',
    summary:
      'Connect electric currents to magnetic fields and mechanical force—mastering the screw/grip rule, $F = BIl\\sin\\theta$, Fleming’s left-hand motor rule, and the moving-coil principle.',
    learningObjectives: [
      'Determine magnetic field direction around straight conductors and solenoids.',
      'Calculate force on a current-carrying conductor using $F = BIl\\sin\\theta$.',
      'Apply Fleming’s left-hand rule to electric motors and moving-coil instruments.',
    ],
    estimatedMinutes: 30,
    presetIds: ['step_down_transformer'],
    visualizerId: 'magnetic_circuit',
    sections: [
      {
        id: 'ch10-s1',
        title: '10.1 Magnetic Field of a Current-Carrying Conductor',
        body:
          'Every electric current generates a concentric magnetic field around its conductor. With the **right-hand grip rule**, pointing your thumb along conventional current curls your fingers in the direction of magnetic flux. Coiling wire into a **solenoid** concentrates flux into a strong bar-magnet-like field inside the bore.',
        keyTakeaways: [
          'Parallel conductors carrying currents in the **same** direction attract; **opposite** currents repel.',
        ],
      },
      {
        id: 'ch10-s2',
        title: '10.2 Force on a Conductor & Fleming’s Left-Hand Rule',
        body:
          'A conductor of active length $l$ carrying current $I$ inside a magnetic field $B$ at angle $\\theta$ experiences force $F = BIl\\sin\\theta$ (maximum when perpendicular, $\\theta = 90^\\circ$). **Fleming’s left-hand rule** maps mutually perpendicular axes: **Thu**mb = **M**otion (Force), **F**irst finger = **F**ield (N→S), **Se**cond finger = **C**urrent (+→−).',
        formulas: [
          {
            id: 'ch10-f-bil',
            name: 'Lorentz Conductor Force',
            latex: 'F = B I l \\sin\\theta',
            variables: 'B = flux density (T), I = current (A), l = length in field (m)',
            unit: 'N',
          },
        ],
        visualizerId: 'magnetic_circuit',
        keyTakeaways: [
          'This force produces the torque turning DC motors, loudspeaker cones, and analogue meter pointers.',
        ],
      },
      {
        id: 'ch10-s3',
        title: '10.3 Principle of Moving-Coil Devices & Relays',
        body:
          'Placing a rectangular coil inside a radial permanent-magnet field produces a deflecting torque directly proportional to current ($T \\propto I$). Opposing hairsprings yield a **linear scale** on moving-coil ammeters and voltmeters. Electromagnetic **relays** use coil attraction on an iron armature to switch high-power circuits safely from low-power logic.',
        keyTakeaways: [
          'Moving-coil meters respond to average DC current; AC requires rectification.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch10-ex1',
        title: 'Force on an Armature Conductor',
        problem: 'A $0.25\\,\\text{m}$ conductor carries $8\\,\\text{A}$ at right angles to a $0.9\\,\\text{T}$ field. Find the force.',
        steps: [
          'Since $\\theta = 90^\\circ$, $\\sin\\theta = 1$.',
          '$F = BIl = 0.9 \\times 8 \\times 0.25 = 1.8\\,\\text{N}$.',
        ],
        answer: '$F = 1.8\\,\\text{N}$',
      },
      {
        id: 'ch10-ex2',
        title: 'Angled Conductor Force',
        problem: 'If the same conductor lies at $30^\\circ$ to the magnetic field, what is the force?',
        steps: [
          '$F = 1.8 \\times \\sin 30^\\circ = 1.8 \\times 0.5 = 0.9\\,\\text{N}$.',
        ],
        answer: '$F = 0.9\\,\\text{N}$',
      },
    ],
    flashcards: [
      { id: 'ch10-fc1', chapterNumber: 10, front: 'Equation for force on a current-carrying conductor?', back: '$F = BIl\\sin\\theta$ (N).', category: 'formula' },
      { id: 'ch10-fc2', chapterNumber: 10, front: 'What do the three fingers represent in Fleming’s Left-Hand Rule?', back: 'Thumb = Motion/Force, First = Field (N→S), Second = Current (+→−).', category: 'law' },
      { id: 'ch10-fc3', chapterNumber: 10, front: 'Do two parallel wires carrying current in the same direction attract or repel?', back: 'They **attract** each other.', category: 'law' },
      { id: 'ch10-fc4', chapterNumber: 10, front: 'Why do moving-coil meters have a linear scale?', back: 'Radial magnet field keeps force perpendicular, so deflecting torque $T \\propto I$.', category: 'practical' },
      { id: 'ch10-fc5', chapterNumber: 10, front: 'At what angle $\\theta$ is $F = BIl\\sin\\theta$ equal to zero?', back: '$0^\\circ$ or $180^\\circ$ (conductor parallel to field lines).', category: 'formula' },
    ],
    quiz: [
      {
        id: 'ch10-q1',
        chapterNumber: 10,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A $0.4\\,\\text{m}$ wire carries $5\\,\\text{A}$ perpendicular to a $0.75\\,\\text{T}$ field. Compute the force.',
        correctValue: 1.5,
        tolerancePercent: 1,
        unit: 'N',
        explanation: '$F = 0.75 \\times 5 \\times 0.4 = 1.5\\,\\text{N}$.',
      },
      {
        id: 'ch10-q2',
        chapterNumber: 10,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Fleming’s **left-hand** rule is used primarily to determine direction of:',
        options: ['Induced EMF in a generator', 'Force (motion) in a motor', 'Eddy current heating', 'Capacitor charging'],
        correctIndex: 1,
        explanation: 'Left-hand rule = Motor (force from current & field). Right-hand rule = Generator (induced EMF).',
      },
      {
        id: 'ch10-q3',
        chapterNumber: 10,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Find the current required in a $0.2\\,\\text{m}$ conductor inside a $1.0\\,\\text{T}$ field to develop $0.6\\,\\text{N}$ (at $90^\\circ$).',
        correctValue: 3,
        tolerancePercent: 1,
        unit: 'A',
        explanation: '$I = F / (Bl) = 0.6 / (1.0 \\times 0.2) = 3\\,\\text{A}$.',
      },
      {
        id: 'ch10-q4',
        chapterNumber: 10,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'What happens to a moving-coil meter if connected directly to a 50 Hz AC supply?',
        options: ['It reads RMS value accurately', 'Pointer vibrates near zero (average is zero)', 'It measures peak voltage', 'Scale becomes logarithmic'],
        correctIndex: 1,
        explanation: 'Torque reverses every half-cycle, so inertia holds the pointer near zero.',
      },
    ],
  },

  // =========================================================================
  // Chapter 11: Electromagnetic induction
  // =========================================================================
  {
    number: 11,
    partNumber: 2,
    title: 'Electromagnetic induction',
    subtitle: 'Faraday’s & Lenz’s laws, Blv, self & mutual inductance, and stored energy',
    summary:
      'Master how changing magnetic flux induces voltage—covering Faraday’s and Lenz’s laws, motional EMF ($E = Blv\\sin\\theta$), self-inductance, mutual inductance, and magnetic energy storage.',
    learningObjectives: [
      'Apply Faraday’s law ($E = -N\\,d\\Phi/dt$) and Lenz’s law (opposing polarity).',
      'Calculate motional EMF $E = Blv\\sin\\theta$ and apply Fleming’s right-hand rule.',
      'Compute self-inductance $L = N\\Phi/I = N^2/S$, energy $W = \\frac{1}{2}LI^2$, and mutual inductance $M$.',
    ],
    estimatedMinutes: 35,
    presetIds: ['rl_transient', 'step_down_transformer'],
    visualizerId: 'magnetic_circuit',
    sections: [
      {
        id: 'ch11-s1',
        title: '11.1 Faraday’s Law, Lenz’s Law & Motional EMF',
        body:
          '**Faraday’s law** states that induced EMF equals the rate of change of flux linkage ($E = -N\\frac{d\\Phi}{dt}$). The minus sign captures **Lenz’s law**: induced current always creates a flux opposing the change that produced it. For a straight conductor moving at speed $v$ across field $B$, motional EMF is $E = Blv\\sin\\theta$ (direction given by **Fleming’s right-hand rule**).',
        formulas: [
          {
            id: 'ch11-f-far',
            name: 'Induced EMF',
            latex: 'E = -N\\frac{d\\Phi}{dt}, \\qquad E = Blv\\sin\\theta',
            unit: 'V',
          },
        ],
        visualizerId: 'magnetic_circuit',
        keyTakeaways: [
          'Constant DC flux induces **zero** voltage in a stationary coil—flux must **change** with time.',
        ],
      },
      {
        id: 'ch11-s2',
        title: '11.2 Self-Inductance & Energy Stored',
        body:
          'A coil changing its own current induces a back-EMF opposing the change: $E = -L\\frac{dI}{dt}$. **Self-inductance** $L$ (henrys, H) depends on turns squared divided by reluctance ($L = N^2/S$), and stores magnetic energy $W = \\frac{1}{2}LI^2$.',
        formulas: [
          {
            id: 'ch11-f-l',
            name: 'Inductance & Magnetic Energy',
            latex: 'L = \\frac{N\\Phi}{I} = \\frac{N^2}{S}, \\qquad W = \\frac{1}{2}LI^2',
            unit: 'H / J',
          },
        ],
        presetId: 'rl_transient',
        keyTakeaways: [
          'Switching off an inductive relay coil rapidly causes a huge voltage spike ($L\\,di/dt$); add a flyback diode for protection.',
        ],
      },
      {
        id: 'ch11-s3',
        title: '11.3 Mutual Inductance & Coupling',
        body:
          'When changing current in coil 1 links flux through coil 2, it induces $E_2 = -M\\frac{dI_1}{dt}$. The **mutual inductance** is $M = k\\sqrt{L_1 L_2}$, where the coupling factor $k$ ($0 \\le k \\le 1$) approaches $1$ on a closed laminated iron transformer core.',
        formulas: [
          {
            id: 'ch11-f-m',
            name: 'Mutual Inductance',
            latex: 'E_2 = -M\\frac{dI_1}{dt}, \\qquad M = k\\sqrt{L_1 L_2}',
            unit: 'V / H',
          },
        ],
        presetId: 'step_down_transformer',
      },
    ],
    workedExamples: [
      {
        id: 'ch11-ex1',
        title: 'Inductor Energy & Induced EMF',
        problem: 'A $0.2\\,\\text{H}$ inductor carries $5\\,\\text{A}$, which falls uniformly to $0\\,\\text{A}$ in $25\\,\\text{ms}$. Find stored energy and average induced EMF.',
        steps: [
          'Stored energy: $W = \\frac{1}{2}(0.2)(5^2) = 2.5\\,\\text{J}$.',
          'Magnitude of EMF: $|E| = L\\frac{\\Delta I}{\\Delta t} = 0.2 \\times \\frac{5}{0.025} = 40\\,\\text{V}$.',
        ],
        answer: '$W = 2.5\\,\\text{J},\\; |E| = 40\\,\\text{V}$',
      },
      {
        id: 'ch11-ex2',
        title: 'Motional EMF in a Moving Conductor',
        problem: 'A $0.3\\,\\text{m}$ conductor cuts perpendicularly across a $0.8\\,\\text{T}$ field at $10\\,\\text{m/s}$. Calculate the induced EMF.',
        steps: ['$E = Blv = 0.8 \\times 0.3 \\times 10 = 2.4\\,\\text{V}$.'],
        answer: '$E = 2.4\\,\\text{V}$',
      },
    ],
    flashcards: [
      { id: 'ch11-fc1', chapterNumber: 11, front: 'State Faraday’s law in formula form.', back: '$E = -N\\frac{d\\Phi}{dt}$ (V).', category: 'law' },
      { id: 'ch11-fc2', chapterNumber: 11, front: 'What does Lenz’s law specify?', back: 'The direction of induced EMF/current opposes the change in flux producing it.', category: 'law' },
      { id: 'ch11-fc3', chapterNumber: 11, front: 'How does doubling turns $N$ affect coil inductance $L$?', back: 'Inductance **quadruples** because $L \\propto N^2$.', category: 'formula' },
      { id: 'ch11-fc4', chapterNumber: 11, front: 'Energy stored in inductor $L$ carrying current $I$?', back: '$W = \\frac{1}{2}LI^2$ (J).', category: 'formula' },
      { id: 'ch11-fc5', chapterNumber: 11, front: 'Relation between $M$, $L_1$, $L_2$, and coupling $k$?', back: '$M = k\\sqrt{L_1 L_2}$ (H).', category: 'formula' },
    ],
    quiz: [
      {
        id: 'ch11-q1',
        chapterNumber: 11,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A $200$-turn coil experiences a flux change of $0.01\\,\\text{Wb}$ in $0.05\\,\\text{s}$. Find the magnitude of induced EMF.',
        correctValue: 40,
        tolerancePercent: 1,
        unit: 'V',
        explanation: '$|E| = N \\frac{\\Delta\\Phi}{\\Delta t} = 200 \\times \\frac{0.01}{0.05} = 40\\,\\text{V}$.',
      },
      {
        id: 'ch11-q2',
        chapterNumber: 11,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Find the energy stored in a $50\\,\\text{mH}$ inductor carrying $4\\,\\text{A}$.',
        correctValue: 0.4,
        tolerancePercent: 1,
        unit: 'J',
        explanation: '$W = 0.5 \\times 0.05 \\times 16 = 0.4\\,\\text{J}$.',
      },
      {
        id: 'ch11-q3',
        chapterNumber: 11,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Fleming’s **right-hand** rule applies to:',
        options: ['DC motors', 'Induced EMF in generators', 'Capacitor charging', 'Heating in resistors'],
        correctIndex: 1,
        explanation: 'Right-hand rule gives induced EMF direction in a conductor moving through a magnetic field.',
      },
      {
        id: 'ch11-q4',
        chapterNumber: 11,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Two coils ($L_1 = 4\\,\\text{H}$, $L_2 = 9\\,\\text{H}$) have coupling $k = 0.5$. Find mutual inductance $M$.',
        correctValue: 3,
        tolerancePercent: 1,
        unit: 'H',
        explanation: '$M = 0.5\\sqrt{4 \\times 9} = 0.5 \\times 6 = 3\\,\\text{H}$.',
      },
    ],
  },

  // =========================================================================
  // Chapter 12: Electrical measuring instruments and measurements
  // =========================================================================
  {
    number: 12,
    partNumber: 2,
    title: 'Electrical measuring instruments and measurements',
    subtitle: 'Shunts, multipliers, loading effect, oscilloscopes, Wheatstone bridge & decibels',
    summary:
      'Extend moving-coil meters with shunts and multipliers, account for voltmeter loading error, measure waveforms on oscilloscopes, balance Wheatstone bridges, and compute decibel ratios.',
    learningObjectives: [
      'Calculate ammeter shunt ($R_s$) and voltmeter multiplier ($R_m$) resistors.',
      'Explain loading effect and compute true vs. indicated readings.',
      'Use oscilloscope timebase/gain scales, balance a Wheatstone bridge, and evaluate dB gain.',
    ],
    estimatedMinutes: 35,
    presetIds: ['wheatstone_bridge'],
    labIds: ['lab_ch12_wheatstone'],
    sections: [
      {
        id: 'ch12-s1',
        title: '12.1 Ammeter Shunts & Voltmeter Multipliers',
        body:
          'A sensitive moving-coil movement (full-scale deflection current $I_a$, resistance $r_a$) converts into:\n- A higher-range **ammeter** by placing a low-value **shunt ($R_s$)** in **parallel** to bypass excess current.\n- A higher-range **voltmeter** by placing a high-value **multiplier ($R_m$)** in **series** to absorb excess voltage.',
        formulas: [
          {
            id: 'ch12-f-meter',
            name: 'Shunt & Multiplier',
            latex: 'R_s = \\frac{I_a r_a}{I - I_a}, \\qquad R_m = \\frac{V}{I_a} - r_a',
            unit: 'Ω',
          },
        ],
        keyTakeaways: [
          'Digital multimeters offer input impedance of $10\\,\\text{M}\\Omega$ or higher, minimizing loading error.',
        ],
      },
      {
        id: 'ch12-s2',
        title: '12.2 Wheatstone Bridge & Null Measurement',
        body:
          'The **Wheatstone bridge** compares an unknown resistor $R_x$ against precision known arms. At **null** (zero detector voltage), the bridge draws zero current from the detector—eliminating loading error completely.',
        formulas: [
          {
            id: 'ch12-f-wb',
            name: 'Bridge Balance Condition',
            latex: '\\frac{R_1}{R_3} = \\frac{R_2}{R_x} \\implies R_x = \\frac{R_2 R_3}{R_1}',
            unit: 'Ω',
          },
        ],
        presetId: 'wheatstone_bridge',
        keyTakeaways: [
          'Strain gauges and RTD temperature bridges operate slightly off-balance to turn tiny resistance changes into mV signals.',
        ],
      },
      {
        id: 'ch12-s3',
        title: '12.3 Oscilloscopes & Logarithmic Decibel Ratios',
        body:
          'An **oscilloscope** plots voltage vertically (`V/div`) against time horizontally (`s/div`), revealing peak voltage $V_m$, period $T$ ($f = 1/T$), distortion, and phase shift between two channels. Amplifier and filter gains are expressed in **decibels (dB)**: $20\\log_{10}(V_2/V_1)$ for voltage ratios and $10\\log_{10}(P_2/P_1)$ for power ratios.',
        formulas: [
          {
            id: 'ch12-f-db',
            name: 'Decibel Gain',
            latex: 'G_{\\text{dB}} = 10\\log_{10}\\!\\left(\\frac{P_2}{P_1}\\right) = 20\\log_{10}\\!\\left(\\frac{V_2}{V_1}\\right)',
            unit: 'dB',
          },
        ],
        keyTakeaways: [
          'Doubling power is $+3\\,\\text{dB}$; doubling voltage is $+6\\,\\text{dB}$; halving voltage is $-6\\,\\text{dB}$.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch12-ex1',
        title: 'Designing an Ammeter Shunt',
        problem: 'A meter movement has $r_a = 10\\,\\Omega$ and $I_a = 5\\,\\text{mA}$. Find the shunt needed for $1\\,\\text{A}$ full scale.',
        steps: [
          '$R_s = \\frac{I_a r_a}{I - I_a} = \\frac{0.005 \\times 10}{1 - 0.005} = \\frac{0.05}{0.995} \\approx 0.0503\\,\\Omega$.',
        ],
        answer: '$R_s \\approx 50.3\\,\\text{m}\\Omega$',
      },
      {
        id: 'ch12-ex2',
        title: 'Voltage Gain in Decibels',
        problem: 'An amplifier raises a $20\\,\\text{mV}$ signal to $2\\,\\text{V}$. Compute the gain in dB.',
        steps: [
          'Ratio: $V_2/V_1 = 2 / 0.02 = 100$.',
          'Gain: $20\\log_{10}(100) = 20 \\times 2 = 40\\,\\text{dB}$.',
        ],
        answer: '$+40\\,\\text{dB}$',
      },
    ],
    flashcards: [
      { id: 'ch12-fc1', chapterNumber: 12, front: 'How is a shunt resistor connected to extend an ammeter range?', back: 'In **parallel** with the meter coil.', category: 'practical' },
      { id: 'ch12-fc2', chapterNumber: 12, front: 'How is a multiplier resistor connected to extend a voltmeter range?', back: 'In **series** with the meter coil.', category: 'practical' },
      { id: 'ch12-fc3', chapterNumber: 12, front: 'Voltage ratio corresponding to $-3\\,\\text{dB}$?', back: '$\\frac{1}{\\sqrt{2}} \\approx 0.707$ (half-power point).', category: 'formula' },
      { id: 'ch12-fc4', chapterNumber: 12, front: 'If one sine period spans 4 horizontal divisions at $5\\,\\text{ms/div}$, what is $f$?', back: '$T = 20\\,\\text{ms} \\implies f = 1/0.02 = 50\\,\\text{Hz}$.', category: 'practical' },
      { id: 'ch12-fc5', chapterNumber: 12, front: 'Wheatstone bridge balance equation?', back: '$R_1/R_3 = R_2/R_4$ (diagonal products equal: $R_1 R_4 = R_2 R_3$).', category: 'formula' },
    ],
    quiz: [
      {
        id: 'ch12-q1',
        chapterNumber: 12,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'A balanced Wheatstone bridge has $R_1 = 100\\,\\Omega$, $R_2 = 250\\,\\Omega$, $R_3 = 400\\,\\Omega$. Find $R_x$ ($R_4$).',
        correctValue: 1000,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$R_x = \\frac{R_2 R_3}{R_1} = \\frac{250 \\times 400}{100} = 1000\\,\\Omega$.',
      },
      {
        id: 'ch12-q2',
        chapterNumber: 12,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A meter ($I_a = 1\\,\\text{mA},\\; r_a = 50\\,\\Omega$) needs a series multiplier for $10\\,\\text{V}$ FSD. Find $R_m$.',
        correctValue: 9950,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$R_m = \\frac{10}{0.001} - 50 = 10000 - 50 = 9950\\,\\Omega$.',
      },
      {
        id: 'ch12-q3',
        chapterNumber: 12,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'A voltage ratio of $10 : 1$ corresponds to how many decibels?',
        options: ['3 dB', '10 dB', '20 dB', '40 dB'],
        correctIndex: 2,
        explanation: '$20\\log_{10}(10) = 20\\,\\text{dB}$.',
      },
      {
        id: 'ch12-q4',
        chapterNumber: 12,
        type: 'circuit',
        difficulty: 'medium',
        prompt: 'Balance the Wheatstone bridge by adjusting **R4** (with $R_1=1\\,\\text{k}\\Omega, R_2=2\\,\\text{k}\\Omega, R_3=2\\,\\text{k}\\Omega$) so **VM1** reads **$0\\,\\text{V}$**.',
        presetId: 'wheatstone_bridge',
        starterCircuit: modifyParam('wheatstone_bridge', 'R4', 'resistance', 1000, 'Quiz'),
        hint: 'R4 = R2 × R3 / R1 = 4 kΩ.',
        goals: [
          { id: 'ch12-g1', description: 'VM1 reads 0 V (±0.1 V)', kind: 'component_voltage', componentLabel: 'VM1', min: -0.1, max: 0.1, unit: 'V' },
        ],
        explanation: 'At $R_4 = 4\\,\\text{k}\\Omega$, both bridge arms divide 10 V to 6.67 V, giving 0 V difference.',
      },
    ],
  },

  // =========================================================================
  // Chapter 13: Semiconductor diodes
  // =========================================================================
  {
    number: 13,
    partNumber: 2,
    title: 'Semiconductor diodes',
    subtitle: 'PN junctions, forward/reverse bias, rectification, Zener regulation & LEDs',
    summary:
      'Understand silicon p–n junction operation, model forward voltage drop and reverse blocking, analyze half-wave and bridge rectifiers with smoothing, and design LED limiters and Zener regulators.',
    learningObjectives: [
      'Distinguish forward bias (~0.6–0.7 V for Si) from reverse bias blocking.',
      'Explain half-wave and full-wave bridge rectification plus reservoir capacitor smoothing.',
      'Size LED current-limiting resistors and Zener diode voltage regulator bias resistors.',
    ],
    estimatedMinutes: 35,
    presetIds: ['half_wave_rectifier', 'full_bridge_rectifier_smoothed', 'zener_regulator', 'led_current_limiter'],
    labIds: ['lab_ch13_diode_zener'],
    sections: [
      {
        id: 'ch13-s1',
        title: '13.1 The p–n Junction & Diode Characteristics',
        body:
          'Joining p-type (hole-rich) and n-type (electron-rich) silicon creates a depletion barrier. Under **forward bias** (anode positive relative to cathode), a silicon diode begins conducting significantly around **$0.6\\text{–}0.7\\,\\text{V}$**. Under **reverse bias**, the barrier widens and only tiny leakage current flows until breakdown.',
        keyTakeaways: [
          'Always verify polarity: current flows in the direction of the triangle arrow, from **Anode (A)** to **Cathode (K)**.',
        ],
      },
      {
        id: 'ch13-s2',
        title: '13.2 Half-Wave & Full-Wave Bridge Rectification',
        body:
          'A **half-wave rectifier** passes only positive half-cycles (losing one diode drop $\\approx 0.7\\,\\text{V}$). A **4-diode bridge rectifier** flips negative half-cycles upward (two diode drops $\\approx 1.4\\,\\text{V}$), doubling ripple frequency to $2f$. Adding a parallel **smoothing capacitor** fills the valleys between peaks to produce steady DC.',
        presetId: 'full_bridge_rectifier_smoothed',
        keyTakeaways: [
          'Increasing smoothing capacitance $C$ or load resistance $R_L$ reduces peak-to-peak ripple voltage.',
        ],
      },
      {
        id: 'ch13-s3',
        title: '13.3 Zener Regulators & LED Current Limiting',
        body:
          'A **Zener diode** is engineered to operate safely in **reverse breakdown**, clamping voltage tightly at $V_Z$ (e.g. $5.1\\,\\text{V}$). A **light-emitting diode (LED)** emits photons under forward bias ($V_F \\approx 1.8\\text{–}2.0\\,\\text{V}$ for red, $\\sim 3.0\\,\\text{V}$ for blue/white) and *always* requires a series resistor to limit current.',
        formulas: [
          {
            id: 'ch13-f-led',
            name: 'LED Current-Limiting Resistor',
            latex: 'R = \\frac{V_S - V_F}{I_F}',
            unit: 'Ω',
          },
        ],
        presetId: 'led_current_limiter',
        keyTakeaways: [
          'Without a series resistor, an LED connected to a voltage source draws excessive current and fails immediately.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch13-ex1',
        title: 'Sizing an LED Resistor',
        problem: 'A red LED ($V_F = 1.9\\,\\text{V}$, target $I_F = 15\\,\\text{mA}$) runs from $9\\,\\text{V}$. Find $R$.',
        steps: [
          'Voltage across resistor: $V_R = 9 - 1.9 = 7.1\\,\\text{V}$.',
          'Resistance: $R = \\frac{7.1}{0.015} \\approx 473\\,\\Omega$ → choose nearest E12 value $470\\,\\Omega$.',
        ],
        answer: '$R = 470\\,\\Omega$',
      },
      {
        id: 'ch13-ex2',
        title: 'Zener Diode Current Check',
        problem: 'In a $5.1\\,\\text{V}$ Zener regulator fed by $12\\,\\text{V}$ through $220\\,\\Omega$ with a $1\\,\\text{k}\\Omega$ load, find $I_Z$.',
        steps: [
          'Series current: $I_R = \\frac{12 - 5.1}{220} = 31.4\\,\\text{mA}$.',
          'Load current: $I_L = \\frac{5.1}{1000} = 5.1\\,\\text{mA}$.',
          'Zener current: $I_Z = I_R - I_L = 26.3\\,\\text{mA}$.',
        ],
        answer: '$I_Z = 26.3\\,\\text{mA}$',
      },
    ],
    flashcards: [
      { id: 'ch13-fc1', chapterNumber: 13, front: 'Typical forward voltage drop of a silicon p–n diode?', back: 'Approximately $0.6\\text{–}0.7\\,\\text{V}$.', category: 'practical' },
      { id: 'ch13-fc2', chapterNumber: 13, front: 'How many diodes conduct at a time in a full-wave bridge rectifier?', back: '**Two** diodes in series during each half-cycle ($\approx 1.4\\,\\text{V}$ total drop).', category: 'definition' },
      { id: 'ch13-fc3', chapterNumber: 13, front: 'In which bias region is a Zener voltage regulator normally operated?', back: '**Reverse breakdown** (cathode positive relative to anode).', category: 'practical' },
      { id: 'ch13-fc4', chapterNumber: 13, front: 'Formula for an LED series resistor?', back: '$R = \\frac{V_S - V_F}{I_F}$.', category: 'formula' },
      { id: 'ch13-fc5', chapterNumber: 13, front: 'What is the ripple frequency of a 50 Hz full-wave bridge rectifier?', back: '$100\\,\\text{Hz}$ ($2 \\times f_{\\text{mains}}$).', category: 'practical' },
    ],
    quiz: [
      {
        id: 'ch13-q1',
        chapterNumber: 13,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A $12\\,\\text{V}$ supply drives an LED ($V_F = 2\\,\\text{V}$) at $20\\,\\text{mA}$. Calculate the series resistor.',
        correctValue: 500,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$R = (12 - 2)/0.02 = 500\\,\\Omega$.',
      },
      {
        id: 'ch13-q2',
        chapterNumber: 13,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'If a $10\\,\\text{V}_{\\text{pk}}$ sine feeds a silicon half-wave rectifier, the approximate peak load voltage is:',
        options: ['$10.0\\,\\text{V}$', '$9.3\\,\\text{V}$', '$8.6\\,\\text{V}$', '$5.0\\,\\text{V}$'],
        correctIndex: 1,
        explanation: 'One forward silicon diode drop ($\approx 0.7\\,\\text{V}$) subtracts from the peak: $10 - 0.7 = 9.3\\,\\text{V}$.',
      },
      {
        id: 'ch13-q3',
        chapterNumber: 13,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'In a $5.1\\,\\text{V}$ Zener regulator ($V_S = 10.1\\,\\text{V}$, $R_S = 250\\,\\Omega$, $I_L = 5\\,\\text{mA}$), find $I_Z$ in mA.',
        correctValue: 15,
        tolerancePercent: 2,
        unit: 'mA',
        explanation: '$I_R = (10.1 - 5.1)/250 = 20\\,\\text{mA}$, so $I_Z = 20 - 5 = 15\\,\\text{mA}$.',
      },
      {
        id: 'ch13-q4',
        chapterNumber: 13,
        type: 'circuit',
        difficulty: 'medium',
        prompt: 'Modify **ZD1** in the Zener regulator so the regulated voltage across **RL** equals **$6.2\\,\\text{V}$**.',
        presetId: 'zener_regulator',
        starterCircuit: getPresetCircuit('zener_regulator'),
        hint: 'Set ZD1 Zener Voltage (vz) to 6.2 V.',
        goals: [
          { id: 'ch13-g1', description: 'V(RL) is regulated at 6.2 V (5.8–6.5 V)', kind: 'component_voltage', componentLabel: 'RL', min: 5.8, max: 6.5, unit: 'V' },
        ],
        explanation: 'Changing $V_Z$ to $6.2\\,\\text{V}$ raises the reverse-breakdown clamp point directly.',
      },
    ],
  },

  // =========================================================================
  // Chapter 14: Transistors
  // =========================================================================
  {
    number: 14,
    partNumber: 2,
    title: 'Transistors',
    subtitle: 'BJT NPN/PNP structure, current gain, common-emitter amplifier, switching & MOSFETs',
    summary:
      'Analyze bipolar junction transistors (BJTs) as switches and Class-A amplifiers, calculate base/collector/emitter currents and current gain ($\\beta = h_{FE}$), and introduce enhancement MOSFET switches.',
    learningObjectives: [
      'Apply $I_E = I_B + I_C$, $\\beta = I_C/I_B$, and $\\alpha = I_C/I_E$.',
      'Distinguish BJT cutoff, active, and saturation regions for switching and amplification.',
      'Contrast current-controlled BJTs with voltage-controlled enhancement MOSFETs.',
    ],
    estimatedMinutes: 40,
    presetIds: ['npn_bjt_switch', 'npn_common_emitter_amp', 'nmos_load_switch'],
    labIds: ['lab_ch14_bjt_switch'],
    sections: [
      {
        id: 'ch14-s1',
        title: '14.1 Bipolar Junction Transistor Action & Gain',
        body:
          'An NPN or PNP **BJT** sandwiches a very thin base region between emitter and collector. In active operation, a small base–emitter current ($V_{BE} \\approx 0.7\\,\\text{V}$) controls a much larger collector current scaled by DC current gain $\\beta$ ($h_{FE}$).',
        formulas: [
          {
            id: 'ch14-f-bjt',
            name: 'BJT Current Relations',
            latex: 'I_E = I_B + I_C, \\qquad \\beta = \\frac{I_C}{I_B}, \\qquad \\alpha = \\frac{I_C}{I_E} = \\frac{\\beta}{\\beta + 1}',
          },
        ],
        keyTakeaways: [
          'If $\\beta = 100$ and $I_B = 50\\,\\mu\\text{A}$, then $I_C = 5\\,\\text{mA}$ and $I_E = 5.05\\,\\text{mA}$.',
        ],
      },
      {
        id: 'ch14-s2',
        title: '14.2 BJT as a Switch vs. Common-Emitter Amplifier',
        body:
          'As a **switch**, a BJT operates at the two extremes: **cutoff** ($I_B = 0 \\implies$ open switch) and **saturation** ($\\beta I_B > I_{C,\\text{sat}} \\implies$ closed switch with $V_{CE,\\text{sat}} \\approx 0.1\\text{–}0.2\\,\\text{V}$). As a **common-emitter amplifier**, voltage-divider biasing holds Q1 in the middle of the **active region**, amplifying small AC signals with a **$180^\\circ$ phase inversion**.',
        presetId: 'npn_common_emitter_amp',
        keyTakeaways: [
          'Over-driving the base slightly ($I_B \\ge 2\\text{–}3\\times I_{C,\\text{sat}}/\\beta$) guarantees hard saturation even as $\\beta$ varies.',
        ],
      },
      {
        id: 'ch14-s3',
        title: '14.3 Enhancement MOSFETs',
        body:
          'Unlike BJTs, a **MOSFET** is **voltage-controlled**: its insulated gate draws essentially zero DC current. An n-channel enhancement MOSFET remains off when $V_{GS} < V_{\\text{th}}$ and turns strongly on when $V_{GS} > V_{\\text{th}}$, making it ideal for high-efficiency power switching and digital logic.',
        presetId: 'nmos_load_switch',
        keyTakeaways: [
          'MOSFETs avoid steady base-drive power loss and switch rapidly in modern power converters.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch14-ex1',
        title: 'Designing an NPN Switch Base Resistor',
        problem: 'A $5\\,\\text{V}$ microcontroller pin drives an NPN transistor ($\\beta = 100$) switching a $50\\,\\text{mA}$ relay. Find $I_{B,\\min}$ and a safe $R_B$.',
        steps: [
          'Minimum base current: $I_{B,\\min} = 50\\,\\text{mA} / 100 = 0.5\\,\\text{mA}$.',
          'Apply $2\\times$ overdrive factor: $I_B = 1.0\\,\\text{mA}$.',
          'Base resistor: $R_B = \\frac{5 - 0.7}{0.001} = 4.3\\,\\text{k}\\Omega$ → use standard $3.9\\,\\text{k}\\Omega$ or $4.7\\,\\text{k}\\Omega$.',
        ],
        answer: '$I_{B,\\min} = 0.5\\,\\text{mA},\\; R_B \\approx 4.3\\,\\text{k}\\Omega$',
      },
      {
        id: 'ch14-ex2',
        title: 'Converting Between α and β',
        problem: 'A transistor has $\\alpha = 0.99$. Calculate $\\beta$ ($h_{FE}$).',
        steps: ['$\\beta = \\frac{\\alpha}{1 - \\alpha} = \\frac{0.99}{0.01} = 99$.'],
        answer: '$\\beta = 99$',
      },
    ],
    flashcards: [
      { id: 'ch14-fc1', chapterNumber: 14, front: 'Fundamental BJT terminal current equation?', back: '$I_E = I_B + I_C$.', category: 'formula' },
      { id: 'ch14-fc2', chapterNumber: 14, front: 'What is the phase relationship between input and output of a common-emitter amplifier?', back: '$180^\\circ$ out of phase (**inverting**).', category: 'law' },
      { id: 'ch14-fc3', chapterNumber: 14, front: 'Condition for turning ON an enhancement NMOS transistor?', back: 'Gate-to-source voltage must exceed threshold: $V_{GS} > V_{\\text{th}}$.', category: 'law' },
      { id: 'ch14-fc4', chapterNumber: 14, front: 'Express $\\beta$ in terms of $\\alpha$.', back: '$\\beta = \\frac{\\alpha}{1 - \\alpha}$.', category: 'formula' },
      { id: 'ch14-fc5', chapterNumber: 14, front: 'Key difference between BJT and MOSFET control?', back: 'BJT is **current-controlled** ($I_B$); MOSFET is **voltage-controlled** ($V_{GS}$, negligible gate current).', category: 'definition' },
    ],
    quiz: [
      {
        id: 'ch14-q1',
        chapterNumber: 14,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A BJT has $I_B = 80\\,\\mu\\text{A}$ and $\\beta = 150$. Calculate $I_C$ in mA.',
        correctValue: 12,
        tolerancePercent: 1,
        unit: 'mA',
        explanation: '$I_C = \\beta I_B = 150 \\times 0.08\\,\\text{mA} = 12\\,\\text{mA}$.',
      },
      {
        id: 'ch14-q2',
        chapterNumber: 14,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'If $I_E = 10.2\\,\\text{mA}$ and $I_C = 10.0\\,\\text{mA}$, find $\\beta$.',
        correctValue: 50,
        tolerancePercent: 2,
        unit: '',
        explanation: '$I_B = I_E - I_C = 0.2\\,\\text{mA}$, so $\\beta = 10.0 / 0.2 = 50$.',
      },
      {
        id: 'ch14-q3',
        chapterNumber: 14,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'In an active NPN silicon transistor, what is the approximate base–emitter voltage $V_{BE}$?',
        options: ['0.1 V', '0.7 V', '2.0 V', '5.0 V'],
        correctIndex: 1,
        explanation: 'The forward-biased silicon base–emitter junction drops roughly $0.7\\,\\text{V}$.',
      },
      {
        id: 'ch14-q4',
        chapterNumber: 14,
        type: 'circuit',
        difficulty: 'medium',
        prompt: 'Fix the dim LED in the NPN BJT switch circuit by adjusting **RC** so LED current is between **10 mA and 18 mA**.',
        presetId: 'npn_bjt_switch',
        starterCircuit: modifyParam('npn_bjt_switch', 'RC', 'resistance', 1000, 'Quiz'),
        hint: 'Reduce RC from 1 kΩ to ~220 Ω.',
        goals: [
          { id: 'ch14-g1', description: 'LED1 current is 10–18 mA', kind: 'component_current', componentLabel: 'LED1', min: 0.01, max: 0.018, unit: 'A' },
        ],
        explanation: 'At $R_C = 220\\,\\Omega$, $I_C \\approx (5 - 2.0 - 0.1)/220 \\approx 13\\,\\text{mA}$.',
      },
    ],
  },
];
