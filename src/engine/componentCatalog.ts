import type {
  CircuitComponent,
  ComponentCatalogEntry,
  ComponentType,
  Rotation,
  WirePoint,
} from './types';

export const COMPONENT_CATALOG: Record<ComponentType, ComponentCatalogEntry> = {
  // ===================== SOURCES (5) =====================
  ground: {
    type: 'ground',
    name: 'Ground',
    shortName: 'GND',
    prefix: 'GND',
    category: 'sources',
    description: '0 V reference node for nodal analysis.',
    widthGrid: 2,
    heightGrid: 2,
    pins: [{ id: 'gnd', name: 'GND', dx: 0, dy: -1 }],
    params: [],
  },
  dc_voltage: {
    type: 'dc_voltage',
    name: 'DC Voltage Source',
    shortName: 'DC V',
    prefix: 'V',
    category: 'sources',
    description: 'Ideal constant voltage source (+ on top at 0° rotation).',
    widthGrid: 2,
    heightGrid: 4,
    pins: [
      { id: 'p', name: '+', dx: 0, dy: -2 },
      { id: 'n', name: '-', dx: 0, dy: 2 },
    ],
    params: [
      {
        key: 'voltage',
        label: 'Voltage',
        unit: 'V',
        defaultValue: 10,
        min: -1000,
        max: 1000,
        step: 0.1,
        scale: 'linear',
        description: 'Constant terminal voltage (Vp - Vn).',
      },
    ],
  },
  ac_voltage: {
    type: 'ac_voltage',
    name: 'AC Voltage Source',
    shortName: 'AC V',
    prefix: 'VAC',
    category: 'sources',
    description: 'Periodic voltage source supporting sine, square, triangle, and sawtooth waves.',
    widthGrid: 2,
    heightGrid: 4,
    pins: [
      { id: 'p', name: '+', dx: 0, dy: -2 },
      { id: 'n', name: '-', dx: 0, dy: 2 },
    ],
    params: [
      {
        key: 'amplitude',
        label: 'Peak Amplitude',
        unit: 'V',
        defaultValue: 10,
        min: 0.01,
        max: 1000,
        step: 0.1,
        scale: 'linear',
        description: 'Peak voltage amplitude (Vp = Vrms * √2).',
      },
      {
        key: 'frequency',
        label: 'Frequency',
        unit: 'Hz',
        defaultValue: 50,
        min: 0.1,
        max: 1e6,
        step: 1,
        scale: 'log',
        description: 'Waveform frequency in Hertz.',
      },
      {
        key: 'phase',
        label: 'Phase',
        unit: '°',
        defaultValue: 0,
        min: -180,
        max: 180,
        step: 5,
        scale: 'linear',
        description: 'Initial phase shift in degrees.',
      },
      {
        key: 'offset',
        label: 'DC Offset',
        unit: 'V',
        defaultValue: 0,
        min: -1000,
        max: 1000,
        step: 0.1,
        scale: 'linear',
        description: 'Vertical DC offset added to waveform.',
      },
      {
        key: 'waveform',
        label: 'Waveform',
        defaultValue: 0,
        scale: 'enum',
        options: [
          { label: 'Sine', value: 0 },
          { label: 'Square', value: 1 },
          { label: 'Triangle', value: 2 },
          { label: 'Sawtooth', value: 3 },
        ],
        description: 'Periodic waveform shape.',
      },
    ],
  },
  dc_current: {
    type: 'dc_current',
    name: 'DC Current Source',
    shortName: 'DC I',
    prefix: 'I',
    category: 'sources',
    description: 'Ideal constant current source pushing current out of the top (+) pin.',
    widthGrid: 2,
    heightGrid: 4,
    pins: [
      { id: 'p', name: '+', dx: 0, dy: -2 },
      { id: 'n', name: '-', dx: 0, dy: 2 },
    ],
    params: [
      {
        key: 'current',
        label: 'Current',
        unit: 'A',
        defaultValue: 0.01,
        min: -100,
        max: 100,
        step: 0.001,
        scale: 'linear',
        description: 'Constant current delivered from pin n to pin p (outward at +).',
      },
    ],
  },
  clock: {
    type: 'clock',
    name: 'Digital Clock',
    shortName: 'CLK',
    prefix: 'CLK',
    category: 'sources',
    description: 'Single-ended square-wave clock generator referenced to ground.',
    widthGrid: 3,
    heightGrid: 2,
    pins: [{ id: 'out', name: 'OUT', dx: 2, dy: 0 }],
    params: [
      {
        key: 'frequency',
        label: 'Frequency',
        unit: 'Hz',
        defaultValue: 1,
        min: 0.1,
        max: 1e6,
        step: 0.1,
        scale: 'log',
      },
      {
        key: 'voltage',
        label: 'High Level',
        unit: 'V',
        defaultValue: 5,
        min: 1,
        max: 24,
        step: 0.5,
        scale: 'linear',
      },
      {
        key: 'duty',
        label: 'Duty Cycle',
        unit: '%',
        defaultValue: 50,
        min: 5,
        max: 95,
        step: 5,
        scale: 'linear',
      },
    ],
  },

  // ===================== PASSIVE (6) =====================
  resistor: {
    type: 'resistor',
    name: 'Resistor',
    shortName: 'R',
    prefix: 'R',
    category: 'passive',
    description: 'Linear ohmic resistor obeying V = I × R.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'b', name: 'B', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'resistance',
        label: 'Resistance',
        unit: 'Ω',
        defaultValue: 1000,
        min: 0.1,
        max: 1e8,
        scale: 'log',
      },
    ],
  },
  potentiometer: {
    type: 'potentiometer',
    name: 'Potentiometer',
    shortName: 'POT',
    prefix: 'RV',
    category: 'passive',
    description: 'Three-terminal variable voltage divider.',
    widthGrid: 4,
    heightGrid: 3,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'b', name: 'B', dx: 2, dy: 0 },
      { id: 'wiper', name: 'W', dx: 0, dy: -2 },
    ],
    params: [
      {
        key: 'resistance',
        label: 'Total Resistance',
        unit: 'Ω',
        defaultValue: 10000,
        min: 10,
        max: 1e7,
        scale: 'log',
      },
      {
        key: 'wiper',
        label: 'Wiper Position',
        defaultValue: 0.5,
        min: 0,
        max: 1,
        step: 0.01,
        scale: 'linear',
        description: '0 = at pin A, 1 = at pin B.',
      },
    ],
  },
  capacitor: {
    type: 'capacitor',
    name: 'Capacitor',
    shortName: 'C',
    prefix: 'C',
    category: 'passive',
    description: 'Energy-storing capacitor obeying i = C·dv/dt.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'b', name: 'B', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'capacitance',
        label: 'Capacitance',
        unit: 'F',
        defaultValue: 1e-5,
        min: 1e-12,
        max: 1,
        scale: 'log',
      },
    ],
  },
  inductor: {
    type: 'inductor',
    name: 'Inductor',
    shortName: 'L',
    prefix: 'L',
    category: 'passive',
    description: 'Magnetic energy-storing inductor obeying v = L·di/dt.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'b', name: 'B', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'inductance',
        label: 'Inductance',
        unit: 'H',
        defaultValue: 0.01,
        min: 1e-9,
        max: 100,
        scale: 'log',
      },
    ],
  },
  lamp: {
    type: 'lamp',
    name: 'Filament Lamp',
    shortName: 'Lamp',
    prefix: 'LP',
    category: 'passive',
    description: 'Resistive incandescent lamp whose brightness scales with dissipated power.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'b', name: 'B', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'resistance',
        label: 'Resistance',
        unit: 'Ω',
        defaultValue: 100,
        min: 1,
        max: 1e5,
        scale: 'log',
      },
      {
        key: 'ratedPower',
        label: 'Rated Power',
        unit: 'W',
        defaultValue: 1,
        min: 0.01,
        max: 1000,
        scale: 'log',
      },
    ],
  },
  fuse: {
    type: 'fuse',
    name: 'Fuse',
    shortName: 'Fuse',
    prefix: 'F',
    category: 'passive',
    description: 'Overcurrent protection element that opens when current exceeds its rating.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'b', name: 'B', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'ratedCurrent',
        label: 'Rated Current',
        unit: 'A',
        defaultValue: 0.5,
        min: 0.001,
        max: 100,
        scale: 'log',
      },
    ],
  },

  // ===================== METERS & SWITCHES (4) =====================
  spst_switch: {
    type: 'spst_switch',
    name: 'SPST Switch',
    shortName: 'SPST',
    prefix: 'SW',
    category: 'meters_switches',
    description: 'Single-pole single-throw toggle switch.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'b', name: 'B', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'closed',
        label: 'State',
        defaultValue: 1,
        scale: 'toggle',
        options: [
          { label: 'Open', value: 0 },
          { label: 'Closed', value: 1 },
        ],
      },
    ],
  },
  spdt_switch: {
    type: 'spdt_switch',
    name: 'SPDT Switch',
    shortName: 'SPDT',
    prefix: 'SW',
    category: 'meters_switches',
    description: 'Single-pole double-throw changeover switch.',
    widthGrid: 4,
    heightGrid: 3,
    pins: [
      { id: 'com', name: 'COM', dx: -2, dy: 0 },
      { id: 'no', name: 'NO', dx: 2, dy: -1 },
      { id: 'nc', name: 'NC', dx: 2, dy: 1 },
    ],
    params: [
      {
        key: 'position',
        label: 'Position',
        defaultValue: 0,
        scale: 'enum',
        options: [
          { label: 'NC (Bottom)', value: 0 },
          { label: 'NO (Top)', value: 1 },
        ],
      },
    ],
  },
  voltmeter: {
    type: 'voltmeter',
    name: 'Voltmeter',
    shortName: 'V-Mtr',
    prefix: 'VM',
    category: 'meters_switches',
    description: 'High-impedance voltmeter measuring Va - Vb.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: '+', dx: -2, dy: 0 },
      { id: 'b', name: '-', dx: 2, dy: 0 },
    ],
    params: [],
  },
  ammeter: {
    type: 'ammeter',
    name: 'Ammeter',
    shortName: 'A-Mtr',
    prefix: 'AM',
    category: 'meters_switches',
    description: 'Low-impedance ammeter measuring current flowing from pin A to pin B.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: '+', dx: -2, dy: 0 },
      { id: 'b', name: '-', dx: 2, dy: 0 },
    ],
    params: [],
  },

  // ===================== SEMICONDUCTORS (7) =====================
  diode: {
    type: 'diode',
    name: 'PN Diode',
    shortName: 'Diode',
    prefix: 'D',
    category: 'semiconductors',
    description: 'Silicon junction diode (conducts from anode A to cathode K at ~0.7 V).',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'k', name: 'K', dx: 2, dy: 0 },
    ],
    params: [],
  },
  led: {
    type: 'led',
    name: 'LED',
    shortName: 'LED',
    prefix: 'LED',
    category: 'semiconductors',
    description: 'Light-emitting diode with color-dependent forward voltage drop.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'k', name: 'K', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'color',
        label: 'Color',
        defaultValue: 0,
        scale: 'enum',
        options: [
          { label: 'Red', value: 0 },
          { label: 'Green', value: 1 },
          { label: 'Blue', value: 2 },
          { label: 'Yellow', value: 3 },
          { label: 'Amber', value: 4 },
        ],
      },
    ],
  },
  zener: {
    type: 'zener',
    name: 'Zener Diode',
    shortName: 'Zener',
    prefix: 'ZD',
    category: 'semiconductors',
    description: 'Voltage-reference diode that clamps reverse bias at Vz.',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'a', name: 'A', dx: -2, dy: 0 },
      { id: 'k', name: 'K', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'vz',
        label: 'Zener Voltage',
        unit: 'V',
        defaultValue: 5.1,
        min: 1.8,
        max: 100,
        step: 0.1,
        scale: 'linear',
      },
    ],
  },
  npn_bjt: {
    type: 'npn_bjt',
    name: 'NPN BJT',
    shortName: 'NPN',
    prefix: 'Q',
    category: 'semiconductors',
    description: 'NPN bipolar junction transistor (Ic ≈ β·Ib in active region).',
    widthGrid: 3,
    heightGrid: 4,
    pins: [
      { id: 'b', name: 'B', dx: -2, dy: 0 },
      { id: 'c', name: 'C', dx: 1, dy: -2 },
      { id: 'e', name: 'E', dx: 1, dy: 2 },
    ],
    params: [
      {
        key: 'beta',
        label: 'Current Gain (β)',
        defaultValue: 100,
        min: 10,
        max: 1000,
        step: 10,
        scale: 'linear',
      },
    ],
  },
  pnp_bjt: {
    type: 'pnp_bjt',
    name: 'PNP BJT',
    shortName: 'PNP',
    prefix: 'Q',
    category: 'semiconductors',
    description: 'PNP bipolar junction transistor.',
    widthGrid: 3,
    heightGrid: 4,
    pins: [
      { id: 'b', name: 'B', dx: -2, dy: 0 },
      { id: 'c', name: 'C', dx: 1, dy: -2 },
      { id: 'e', name: 'E', dx: 1, dy: 2 },
    ],
    params: [
      {
        key: 'beta',
        label: 'Current Gain (β)',
        defaultValue: 100,
        min: 10,
        max: 1000,
        step: 10,
        scale: 'linear',
      },
    ],
  },
  nmos: {
    type: 'nmos',
    name: 'NMOS MOSFET',
    shortName: 'NMOS',
    prefix: 'M',
    category: 'semiconductors',
    description: 'N-channel enhancement-mode MOSFET.',
    widthGrid: 3,
    heightGrid: 4,
    pins: [
      { id: 'g', name: 'G', dx: -2, dy: 0 },
      { id: 'd', name: 'D', dx: 1, dy: -2 },
      { id: 's', name: 'S', dx: 1, dy: 2 },
    ],
    params: [
      {
        key: 'vth',
        label: 'Threshold (Vth)',
        unit: 'V',
        defaultValue: 2,
        min: 0.2,
        max: 10,
        step: 0.1,
        scale: 'linear',
      },
      {
        key: 'kp',
        label: 'Transconductance (kp)',
        unit: 'A/V²',
        defaultValue: 0.01,
        min: 1e-5,
        max: 10,
        scale: 'log',
      },
    ],
  },
  pmos: {
    type: 'pmos',
    name: 'PMOS MOSFET',
    shortName: 'PMOS',
    prefix: 'M',
    category: 'semiconductors',
    description: 'P-channel enhancement-mode MOSFET.',
    widthGrid: 3,
    heightGrid: 4,
    pins: [
      { id: 'g', name: 'G', dx: -2, dy: 0 },
      { id: 'd', name: 'D', dx: 1, dy: -2 },
      { id: 's', name: 'S', dx: 1, dy: 2 },
    ],
    params: [
      {
        key: 'vth',
        label: 'Threshold (|Vth|)',
        unit: 'V',
        defaultValue: 2,
        min: 0.2,
        max: 10,
        step: 0.1,
        scale: 'linear',
      },
      {
        key: 'kp',
        label: 'Transconductance (kp)',
        unit: 'A/V²',
        defaultValue: 0.01,
        min: 1e-5,
        max: 10,
        scale: 'log',
      },
    ],
  },

  // ===================== ANALOG ICs & MAGNETICS (4) =====================
  opamp: {
    type: 'opamp',
    name: 'Op-Amp',
    shortName: 'OpAmp',
    prefix: 'U',
    category: 'analog_ic',
    description: 'Idealized high-gain operational amplifier with symmetric output rail limits.',
    widthGrid: 4,
    heightGrid: 4,
    pins: [
      { id: 'inp', name: '+', dx: -2, dy: -1 },
      { id: 'inn', name: '-', dx: -2, dy: 1 },
      { id: 'out', name: 'OUT', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'gain',
        label: 'Open-Loop Gain',
        defaultValue: 100000,
        min: 10,
        max: 1e7,
        scale: 'log',
      },
      {
        key: 'vRail',
        label: 'Supply Rail (±)',
        unit: 'V',
        defaultValue: 15,
        min: 1,
        max: 100,
        step: 0.5,
        scale: 'linear',
      },
    ],
  },
  comparator: {
    type: 'comparator',
    name: 'Comparator',
    shortName: 'CMP',
    prefix: 'U',
    category: 'analog_ic',
    description: 'Analog voltage comparator outputting +Vrail if V+ > V−, else 0 V.',
    widthGrid: 4,
    heightGrid: 4,
    pins: [
      { id: 'inp', name: '+', dx: -2, dy: -1 },
      { id: 'inn', name: '-', dx: -2, dy: 1 },
      { id: 'out', name: 'OUT', dx: 2, dy: 0 },
    ],
    params: [
      {
        key: 'vRail',
        label: 'Output High Rail',
        unit: 'V',
        defaultValue: 5,
        min: 1,
        max: 50,
        step: 0.5,
        scale: 'linear',
      },
    ],
  },
  transformer: {
    type: 'transformer',
    name: 'Transformer',
    shortName: 'Xfmr',
    prefix: 'T',
    category: 'analog_ic',
    description: 'Ideal magnetic transformer with turns ratio Ns / Np.',
    widthGrid: 4,
    heightGrid: 4,
    pins: [
      { id: 'p1', name: 'P1', dx: -2, dy: -2 },
      { id: 'p2', name: 'P2', dx: -2, dy: 2 },
      { id: 's1', name: 'S1', dx: 2, dy: -2 },
      { id: 's2', name: 'S2', dx: 2, dy: 2 },
    ],
    params: [
      {
        key: 'ratio',
        label: 'Turns Ratio (Ns/Np)',
        defaultValue: 0.5,
        min: 0.05,
        max: 20,
        step: 0.05,
        scale: 'log',
      },
    ],
  },
  relay: {
    type: 'relay',
    name: 'Electromagnetic Relay',
    shortName: 'Relay',
    prefix: 'K',
    category: 'analog_ic',
    description: 'Coil-driven SPDT switch that switches COM from NC to NO when energized.',
    widthGrid: 4,
    heightGrid: 4,
    pins: [
      { id: 'c1', name: 'C1', dx: -2, dy: -1 },
      { id: 'c2', name: 'C2', dx: -2, dy: 1 },
      { id: 'com', name: 'COM', dx: 2, dy: 0 },
      { id: 'no', name: 'NO', dx: 2, dy: -2 },
      { id: 'nc', name: 'NC', dx: 2, dy: 2 },
    ],
    params: [
      {
        key: 'coilResistance',
        label: 'Coil Resistance',
        unit: 'Ω',
        defaultValue: 100,
        min: 1,
        max: 10000,
        scale: 'log',
      },
      {
        key: 'pullInCurrent',
        label: 'Pull-In Current',
        unit: 'A',
        defaultValue: 0.03,
        min: 0.001,
        max: 10,
        scale: 'log',
      },
    ],
  },

  // ===================== DIGITAL LOGIC (10) =====================
  logic_input: {
    type: 'logic_input',
    name: 'Logic Input',
    shortName: 'IN',
    prefix: 'IN',
    category: 'digital',
    description: 'Interactive digital toggle source (0 = 0 V LOW, 1 = 5 V HIGH).',
    widthGrid: 3,
    heightGrid: 2,
    pins: [{ id: 'out', name: 'OUT', dx: 2, dy: 0 }],
    params: [
      {
        key: 'state',
        label: 'Logic State',
        defaultValue: 0,
        scale: 'toggle',
        options: [
          { label: '0 (LOW)', value: 0 },
          { label: '1 (HIGH)', value: 1 },
        ],
      },
    ],
  },
  not_gate: {
    type: 'not_gate',
    name: 'NOT Gate',
    shortName: 'NOT',
    prefix: 'U',
    category: 'digital',
    description: 'Logic inverter (Q = ¬A).',
    widthGrid: 4,
    heightGrid: 2,
    pins: [
      { id: 'in', name: 'A', dx: -2, dy: 0 },
      { id: 'out', name: 'Q', dx: 2, dy: 0 },
    ],
    params: [],
  },
  and_gate: {
    type: 'and_gate',
    name: 'AND Gate',
    shortName: 'AND',
    prefix: 'U',
    category: 'digital',
    description: '2-input logic AND gate (Q = A · B).',
    widthGrid: 4,
    heightGrid: 3,
    pins: [
      { id: 'in1', name: 'A', dx: -2, dy: -1 },
      { id: 'in2', name: 'B', dx: -2, dy: 1 },
      { id: 'out', name: 'Q', dx: 2, dy: 0 },
    ],
    params: [],
  },
  or_gate: {
    type: 'or_gate',
    name: 'OR Gate',
    shortName: 'OR',
    prefix: 'U',
    category: 'digital',
    description: '2-input logic OR gate (Q = A + B).',
    widthGrid: 4,
    heightGrid: 3,
    pins: [
      { id: 'in1', name: 'A', dx: -2, dy: -1 },
      { id: 'in2', name: 'B', dx: -2, dy: 1 },
      { id: 'out', name: 'Q', dx: 2, dy: 0 },
    ],
    params: [],
  },
  nand_gate: {
    type: 'nand_gate',
    name: 'NAND Gate',
    shortName: 'NAND',
    prefix: 'U',
    category: 'digital',
    description: '2-input logic NAND gate (Q = ¬(A · B)).',
    widthGrid: 4,
    heightGrid: 3,
    pins: [
      { id: 'in1', name: 'A', dx: -2, dy: -1 },
      { id: 'in2', name: 'B', dx: -2, dy: 1 },
      { id: 'out', name: 'Q', dx: 2, dy: 0 },
    ],
    params: [],
  },
  nor_gate: {
    type: 'nor_gate',
    name: 'NOR Gate',
    shortName: 'NOR',
    prefix: 'U',
    category: 'digital',
    description: '2-input logic NOR gate (Q = ¬(A + B)).',
    widthGrid: 4,
    heightGrid: 3,
    pins: [
      { id: 'in1', name: 'A', dx: -2, dy: -1 },
      { id: 'in2', name: 'B', dx: -2, dy: 1 },
      { id: 'out', name: 'Q', dx: 2, dy: 0 },
    ],
    params: [],
  },
  xor_gate: {
    type: 'xor_gate',
    name: 'XOR Gate',
    shortName: 'XOR',
    prefix: 'U',
    category: 'digital',
    description: '2-input exclusive-OR gate (Q = A ⊕ B).',
    widthGrid: 4,
    heightGrid: 3,
    pins: [
      { id: 'in1', name: 'A', dx: -2, dy: -1 },
      { id: 'in2', name: 'B', dx: -2, dy: 1 },
      { id: 'out', name: 'Q', dx: 2, dy: 0 },
    ],
    params: [],
  },
  d_flipflop: {
    type: 'd_flipflop',
    name: 'D Flip-Flop',
    shortName: 'DFF',
    prefix: 'FF',
    category: 'digital',
    description: 'Positive-edge-triggered D flip-flop with Q and Q̅ outputs.',
    widthGrid: 4,
    heightGrid: 4,
    pins: [
      { id: 'd', name: 'D', dx: -2, dy: -1 },
      { id: 'clk', name: 'CLK', dx: -2, dy: 1 },
      { id: 'q', name: 'Q', dx: 2, dy: -1 },
      { id: 'qb', name: 'Q̅', dx: 2, dy: 1 },
    ],
    params: [],
  },
  logic_led: {
    type: 'logic_led',
    name: 'Logic LED',
    shortName: 'L-LED',
    prefix: 'DL',
    category: 'digital',
    description: 'High-impedance digital state indicator (lights when Vin > 2.5 V).',
    widthGrid: 3,
    heightGrid: 2,
    pins: [{ id: 'in', name: 'IN', dx: -2, dy: 0 }],
    params: [
      {
        key: 'color',
        label: 'Color',
        defaultValue: 1,
        scale: 'enum',
        options: [
          { label: 'Red', value: 0 },
          { label: 'Green', value: 1 },
          { label: 'Blue', value: 2 },
          { label: 'Yellow', value: 3 },
          { label: 'Amber', value: 4 },
        ],
      },
    ],
  },
  seven_seg: {
    type: 'seven_seg',
    name: '7-Segment Display',
    shortName: '7-SEG',
    prefix: 'HEX',
    category: 'digital',
    description: 'Hexadecimal 7-segment display driven by 4 binary inputs (b3 MSB .. b0 LSB).',
    widthGrid: 4,
    heightGrid: 5,
    pins: [
      { id: 'b3', name: 'B3', dx: -2, dy: -2 },
      { id: 'b2', name: 'B2', dx: -2, dy: -1 },
      { id: 'b1', name: 'B1', dx: -2, dy: 1 },
      { id: 'b0', name: 'B0', dx: -2, dy: 2 },
    ],
    params: [
      {
        key: 'color',
        label: 'Color',
        defaultValue: 0,
        scale: 'enum',
        options: [
          { label: 'Red', value: 0 },
          { label: 'Green', value: 1 },
          { label: 'Blue', value: 2 },
          { label: 'Yellow', value: 3 },
          { label: 'Amber', value: 4 },
        ],
      },
    ],
  },
};

export const COMPONENT_LIST: ComponentCatalogEntry[] = Object.values(COMPONENT_CATALOG);

/**
 * Normalize -0 to 0 so grid coordinate string keys remain canonical.
 */
function normalizeZero(n: number): number {
  return n === 0 ? 0 : n;
}

/**
 * Rotate a local pin offset (dx, dy) in integer grid units.
 * Applies optional flipX first, then clockwise rotation in screen coords (+x right, +y down).
 */
export function rotatePinOffset(
  dx: number,
  dy: number,
  rotation: Rotation,
  flipX?: boolean,
): WirePoint {
  const dx0 = flipX ? -dx : dx;
  switch (rotation) {
    case 0:
      return { x: normalizeZero(dx0), y: normalizeZero(dy) };
    case 90:
      return { x: normalizeZero(-dy), y: normalizeZero(dx0) };
    case 180:
      return { x: normalizeZero(-dx0), y: normalizeZero(-dy) };
    case 270:
      return { x: normalizeZero(dy), y: normalizeZero(-dx0) };
  }
}

/**
 * Compute world integer grid positions for every pin of a placed component.
 */
export function getComponentPinPositions(
  comp: Pick<CircuitComponent, 'type' | 'x' | 'y' | 'rotation' | 'flipX'>,
): Record<string, WirePoint> {
  const entry = COMPONENT_CATALOG[comp.type];
  const result: Record<string, WirePoint> = {};
  for (const pin of entry.pins) {
    const offset = rotatePinOffset(pin.dx, pin.dy, comp.rotation, comp.flipX);
    result[pin.id] = {
      x: normalizeZero(comp.x + offset.x),
      y: normalizeZero(comp.y + offset.y),
    };
  }
  return result;
}

let componentCounter = 1;

/**
 * Create a new CircuitComponent populated with catalog default parameter values.
 */
export function createDefaultComponent(
  type: ComponentType,
  x: number,
  y: number,
  overrides?: Partial<Omit<CircuitComponent, 'type' | 'x' | 'y'>>,
): CircuitComponent {
  const entry = COMPONENT_CATALOG[type];
  const defaultParams: Record<string, number> = {};
  for (const spec of entry.params) {
    defaultParams[spec.key] = spec.defaultValue;
  }

  const seq = componentCounter++;
  return {
    id: overrides?.id ?? `${type}_${seq}`,
    type,
    label: overrides?.label ?? `${entry.prefix}${seq}`,
    x: normalizeZero(Math.round(x)),
    y: normalizeZero(Math.round(y)),
    rotation: overrides?.rotation ?? 0,
    ...(overrides?.flipX !== undefined ? { flipX: overrides.flipX } : {}),
    params: {
      ...defaultParams,
      ...(overrides?.params ?? {}),
    },
  };
}

const SI_PREFIXES: Array<{ exp: number; symbol: string }> = [
  { exp: 9, symbol: 'G' },
  { exp: 6, symbol: 'M' },
  { exp: 3, symbol: 'k' },
  { exp: 0, symbol: '' },
  { exp: -3, symbol: 'm' },
  { exp: -6, symbol: 'µ' },
  { exp: -9, symbol: 'n' },
  { exp: -12, symbol: 'p' },
];

/**
 * Format a physical quantity using SI engineering prefixes (e.g. 4700, 'Ω' -> '4.7 kΩ').
 */
export function formatEngineeringValue(
  value: number,
  unit: string,
  precision = 3,
): string {
  if (!Number.isFinite(value)) {
    return unit ? `— ${unit}` : '—';
  }

  const absVal = Math.abs(value);
  if (absVal === 0 || absVal < 1e-15) {
    return unit ? `0 ${unit}` : '0';
  }

  const sign = value < 0 ? '-' : '';
  const chosen =
    SI_PREFIXES.find((p) => absVal >= Math.pow(10, p.exp)) ??
    SI_PREFIXES[SI_PREFIXES.length - 1];

  const scaled = absVal / Math.pow(10, chosen.exp);
  const sigDigits = Math.max(1, precision);
  let numStr: string;

  if (scaled >= 1000) {
    numStr = scaled.toExponential(Math.max(0, sigDigits - 1));
  } else {
    numStr = Number(scaled.toPrecision(sigDigits)).toString();
  }

  const space = unit || chosen.symbol ? ' ' : '';
  return `${sign}${numStr}${space}${chosen.symbol}${unit}`.trim();
}
