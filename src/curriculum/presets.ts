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

export interface PresetEntry {
  id: string;
  name: string;
  category: string;
  circuit: CircuitDocument;
}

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

function pinPos(comp: CircuitComponent, pin: string): WirePoint {
  const pos = getComponentPinPositions(comp)[pin];
  if (!pos) {
    throw new Error(`Pin "${pin}" does not exist on component "${comp.id}" (${comp.type})`);
  }
  return pos;
}

function dedupePoints(points: WirePoint[]): WirePoint[] {
  const out: WirePoint[] = [];
  for (const pt of points) {
    const prev = out[out.length - 1];
    if (!prev || prev.x !== pt.x || prev.y !== pt.y) {
      out.push({ x: pt.x, y: pt.y });
    }
  }
  return out;
}

/**
 * Connect two exact component pins with optional orthogonal midpoints.
 * Guarantees every wire endpoint lands on an exact integer pin coordinate.
 */
function wirePins(
  id: string,
  compA: CircuitComponent,
  pinA: string,
  compB: CircuitComponent,
  pinB: string,
  midpoints?: WirePoint[],
): Wire {
  return {
    id,
    points: dedupePoints([pinPos(compA, pinA), ...(midpoints ?? []), pinPos(compB, pinB)]),
  };
}

function wireToPoint(
  id: string,
  comp: CircuitComponent,
  pin: string,
  target: WirePoint,
  midpoints?: WirePoint[],
): Wire {
  return {
    id,
    points: dedupePoints([pinPos(comp, pin), ...(midpoints ?? []), target]),
  };
}

function wirePoints(id: string, pts: WirePoint[]): Wire {
  return { id, points: dedupePoints(pts) };
}

function probe(
  id: string,
  label: string,
  metric: ProbeChannel['metric'],
  targetKind: ProbeChannel['targetKind'],
  targetId: string,
  color: string,
  componentPinId?: string,
): ProbeChannel {
  return {
    id,
    label,
    metric,
    targetKind,
    targetId,
    color,
    visible: true,
    ...(componentPinId ? { componentPinId } : {}),
  };
}

const C_EMERALD = '#10b981';
const C_AMBER = '#f59e0b';
const C_CYAN = '#06b6d4';
const C_ROSE = '#f43f5e';
const C_VIOLET = '#8b5cf6';

function cloneCircuit(doc: CircuitDocument): CircuitDocument {
  return JSON.parse(JSON.stringify(doc)) as CircuitDocument;
}

// ---------------------------------------------------------------------------
// 1. Ohm's Law
// ---------------------------------------------------------------------------
function buildOhmsLaw(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 6, 0, { voltage: 10 });
  const am1 = makeComp('am1', 'ammeter', 'AM1', 10, 2, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 16, 6, 90, { resistance: 1000 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 10, 12, 0);

  return {
    id: 'ohms_law',
    name: "Ohm's Law (DC)",
    description: '10 V source driving a 1 kΩ resistor with inline ammeter (I = 10 mA, P = 100 mW).',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, am1, r1, gnd],
    wires: [
      wirePins('w1', v1, 'p', am1, 'a', [{ x: 4, y: 2 }]),
      wirePins('w2', am1, 'b', r1, 'a', [{ x: 16, y: 2 }]),
      wirePins('w3', r1, 'b', v1, 'n', [
        { x: 16, y: 10 },
        { x: 4, y: 10 },
      ]),
      wireToPoint('w4', gnd, 'gnd', { x: 10, y: 10 }),
    ],
    probes: [
      probe('p1', 'V(R1)', 'voltage', 'component', 'r1', C_EMERALD),
      probe('p2', 'I(R1)', 'current', 'component', 'r1', C_AMBER),
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Voltage Divider
// ---------------------------------------------------------------------------
function buildVoltageDivider(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 12 });
  const r1 = makeComp('r1', 'resistor', 'R1', 12, 5, 90, { resistance: 1000 });
  const r2 = makeComp('r2', 'resistor', 'R2', 12, 11, 90, { resistance: 2000 });
  const vm1 = makeComp('vm1', 'voltmeter', 'VM1', 19, 11, 90);
  const gnd = makeComp('gnd1', 'ground', 'GND', 12, 16, 0);

  return {
    id: 'voltage_divider',
    name: 'Voltage Divider',
    description: '12 V resistive divider (R1 = 1 kΩ, R2 = 2 kΩ) producing Vout = 8 V.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, r2, vm1, gnd],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [
        { x: 4, y: 2 },
        { x: 12, y: 2 },
      ]),
      wirePins('w2', r1, 'b', r2, 'a'),
      wireToPoint('w3', vm1, 'a', { x: 12, y: 8 }, [{ x: 19, y: 8 }]),
      wirePins('w4', vm1, 'b', r2, 'b', [
        { x: 19, y: 14 },
        { x: 12, y: 14 },
      ]),
      wirePins('w5', r2, 'b', v1, 'n', [
        { x: 12, y: 14 },
        { x: 4, y: 14 },
      ]),
      wireToPoint('w6', gnd, 'gnd', { x: 12, y: 14 }),
    ],
    probes: [
      probe('p1', 'V(R1)', 'voltage', 'component', 'r1', C_CYAN),
      probe('p2', 'V(R2)', 'voltage', 'component', 'r2', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Series-Parallel DC Network
// ---------------------------------------------------------------------------
function buildSeriesParallelDc(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 24 });
  const r1 = makeComp('r1', 'resistor', 'R1', 10, 3, 0, { resistance: 100 });
  const r2 = makeComp('r2', 'resistor', 'R2', 16, 7, 90, { resistance: 200 });
  const r3 = makeComp('r3', 'resistor', 'R3', 22, 7, 90, { resistance: 200 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 16, 13, 0);

  return {
    id: 'series_parallel_dc',
    name: 'Series–Parallel DC Network',
    description: '24 V source with 100 Ω in series with two parallel 200 Ω loads (Req = 200 Ω, I = 120 mA).',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, r2, r3, gnd],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', r2, 'a', [{ x: 16, y: 3 }]),
      wirePins('w3', r2, 'a', r3, 'a', [
        { x: 16, y: 3 },
        { x: 22, y: 3 },
      ]),
      wirePins('w4', r2, 'b', r3, 'b', [
        { x: 16, y: 11 },
        { x: 22, y: 11 },
      ]),
      wirePins('w5', r2, 'b', v1, 'n', [
        { x: 16, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w6', gnd, 'gnd', { x: 16, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(R1)', 'voltage', 'component', 'r1', C_AMBER),
      probe('p2', 'V(R2)', 'voltage', 'component', 'r2', C_EMERALD),
      probe('p3', 'I(R1)', 'current', 'component', 'r1', C_CYAN),
    ],
  };
}

// ---------------------------------------------------------------------------
// 4. Battery Internal Resistance
// ---------------------------------------------------------------------------
function buildBatteryInternalResistance(): CircuitDocument {
  const e1 = makeComp('v1', 'dc_voltage', 'E1', 4, 7, 0, { voltage: 12 });
  const rInt = makeComp('r_int', 'resistor', 'r1', 10, 3, 0, { resistance: 2 });
  const rLoad = makeComp('r1', 'resistor', 'RL', 18, 7, 90, { resistance: 10 });
  const vm1 = makeComp('vm1', 'voltmeter', 'VM1', 24, 7, 90);
  const gnd = makeComp('gnd1', 'ground', 'GND', 11, 13, 0);

  return {
    id: 'battery_internal_resistance',
    name: 'Battery Internal Resistance',
    description: '12 V EMF source with 2 Ω internal resistance feeding a 10 Ω load (Vterm = 10 V, I = 1 A).',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [e1, rInt, rLoad, vm1, gnd],
    wires: [
      wirePins('w1', e1, 'p', rInt, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', rInt, 'b', rLoad, 'a', [{ x: 18, y: 3 }]),
      wirePins('w3', rLoad, 'a', vm1, 'a', [
        { x: 18, y: 3 },
        { x: 24, y: 3 },
      ]),
      wirePins('w4', rLoad, 'b', vm1, 'b', [
        { x: 18, y: 11 },
        { x: 24, y: 11 },
      ]),
      wirePins('w5', rLoad, 'b', e1, 'n', [
        { x: 18, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w6', gnd, 'gnd', { x: 11, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(RL)', 'voltage', 'component', 'r1', C_EMERALD),
      probe('p2', 'I(RL)', 'current', 'component', 'r1', C_AMBER),
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. Wheatstone Bridge
// ---------------------------------------------------------------------------
function buildWheatstoneBridge(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 8, 0, { voltage: 10 });
  const r1 = makeComp('r1', 'resistor', 'R1', 12, 5, 90, { resistance: 1000 });
  const r3 = makeComp('r3', 'resistor', 'R3', 12, 11, 90, { resistance: 2000 });
  const r2 = makeComp('r2', 'resistor', 'R2', 22, 5, 90, { resistance: 2000 });
  const r4 = makeComp('r4', 'resistor', 'R4', 22, 11, 90, { resistance: 4000 });
  const vm1 = makeComp('vm1', 'voltmeter', 'VM1', 17, 8, 0);
  const gnd = makeComp('gnd1', 'ground', 'GND', 12, 16, 0);

  return {
    id: 'wheatstone_bridge',
    name: 'Wheatstone Bridge',
    description: 'Balanced bridge (R1/R3 = R2/R4 = 1/2) giving 0 V across the center galvanometer.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, r3, r2, r4, vm1, gnd],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [
        { x: 4, y: 2 },
        { x: 12, y: 2 },
      ]),
      wirePins('w2', r1, 'a', r2, 'a', [
        { x: 12, y: 2 },
        { x: 22, y: 2 },
      ]),
      wirePins('w3', r1, 'b', r3, 'a'),
      wirePins('w4', r2, 'b', r4, 'a'),
      wireToPoint('w5', vm1, 'a', { x: 12, y: 8 }),
      wireToPoint('w6', vm1, 'b', { x: 22, y: 8 }),
      wirePins('w7', r3, 'b', r4, 'b', [
        { x: 12, y: 14 },
        { x: 22, y: 14 },
      ]),
      wirePins('w8', r3, 'b', v1, 'n', [
        { x: 12, y: 14 },
        { x: 4, y: 14 },
      ]),
      wireToPoint('w9', gnd, 'gnd', { x: 12, y: 14 }),
    ],
    probes: [
      probe('p1', 'V_bridge', 'voltage', 'component', 'vm1', C_CYAN),
      probe('p2', 'V(R3)', 'voltage', 'component', 'r3', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 6. Kirchhoff Two-Source Network
// ---------------------------------------------------------------------------
function buildKirchhoffTwoSource(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 10 });
  const r1 = makeComp('r1', 'resistor', 'R1', 9, 3, 0, { resistance: 100 });
  const r3 = makeComp('r3', 'resistor', 'R3', 14, 7, 90, { resistance: 200 });
  const r2 = makeComp('r2', 'resistor', 'R2', 19, 3, 0, { resistance: 100 });
  const v2 = makeComp('v2', 'dc_voltage', 'V2', 24, 7, 0, { voltage: 6 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 14, 13, 0);

  return {
    id: 'kirchhoff_two_source',
    name: "Kirchhoff's Two-Source Network",
    description: 'Dual-source DC network demonstrating KCL/KVL (center node V = 6.4 V, I_R3 = 32 mA).',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, r3, r2, v2, gnd],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', r3, 'a', [{ x: 14, y: 3 }]),
      wirePins('w3', r3, 'a', r2, 'a', [{ x: 14, y: 3 }]),
      wirePins('w4', r2, 'b', v2, 'p', [{ x: 24, y: 3 }]),
      wirePins('w5', v1, 'n', r3, 'b', [
        { x: 4, y: 11 },
        { x: 14, y: 11 },
      ]),
      wirePins('w6', r3, 'b', v2, 'n', [
        { x: 14, y: 11 },
        { x: 24, y: 11 },
      ]),
      wireToPoint('w7', gnd, 'gnd', { x: 14, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(R3)', 'voltage', 'component', 'r3', C_EMERALD),
      probe('p2', 'I(R1)', 'current', 'component', 'r1', C_AMBER),
      probe('p3', 'I(R2)', 'current', 'component', 'r2', C_ROSE),
    ],
  };
}

// ---------------------------------------------------------------------------
// 7. Superposition Demo
// ---------------------------------------------------------------------------
function buildSuperpositionDemo(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 12 });
  const r1 = makeComp('r1', 'resistor', 'R1', 9, 3, 0, { resistance: 1000 });
  const r3 = makeComp('r3', 'resistor', 'R3', 14, 7, 90, { resistance: 1000 });
  const r2 = makeComp('r2', 'resistor', 'R2', 19, 3, 0, { resistance: 1000 });
  const v2 = makeComp('v2', 'dc_voltage', 'V2', 24, 7, 0, { voltage: 6 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 14, 13, 0);

  return {
    id: 'superposition_demo',
    name: 'Superposition Theorem Demo',
    description: 'Set V1 or V2 to 0 V to measure each source contribution across R3 (total V = 6 V, I = 6 mA).',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, r3, r2, v2, gnd],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', r3, 'a', [{ x: 14, y: 3 }]),
      wirePins('w3', r3, 'a', r2, 'a', [{ x: 14, y: 3 }]),
      wirePins('w4', r2, 'b', v2, 'p', [{ x: 24, y: 3 }]),
      wirePins('w5', v1, 'n', r3, 'b', [
        { x: 4, y: 11 },
        { x: 14, y: 11 },
      ]),
      wirePins('w6', r3, 'b', v2, 'n', [
        { x: 14, y: 11 },
        { x: 24, y: 11 },
      ]),
      wireToPoint('w7', gnd, 'gnd', { x: 14, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(R3)', 'voltage', 'component', 'r3', C_EMERALD),
      probe('p2', 'I(R3)', 'current', 'component', 'r3', C_CYAN),
    ],
  };
}

// ---------------------------------------------------------------------------
// 8. Thévenin Equivalent Comparison
// ---------------------------------------------------------------------------
function buildTheveninEquivalent(): CircuitDocument {
  // Original divider circuit (left)
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 12 });
  const r1 = makeComp('r1', 'resistor', 'R1', 9, 3, 0, { resistance: 600 });
  const r2 = makeComp('r2', 'resistor', 'R2', 14, 7, 90, { resistance: 600 });
  const rl1 = makeComp('rl1', 'resistor', 'RL1', 20, 7, 90, { resistance: 300 });
  const gnd1 = makeComp('gnd1', 'ground', 'GND1', 12, 13, 0);

  // Thévenin equivalent (right)
  const vth = makeComp('vth', 'dc_voltage', 'Vth', 28, 7, 0, { voltage: 6 });
  const rth = makeComp('rth', 'resistor', 'Rth', 33, 3, 0, { resistance: 300 });
  const rl2 = makeComp('rl2', 'resistor', 'RL2', 38, 7, 90, { resistance: 300 });
  const gnd2 = makeComp('gnd2', 'ground', 'GND2', 33, 13, 0);

  return {
    id: 'thevenin_equivalent',
    name: "Thévenin Equivalent Comparison",
    description: 'Left divider network and right Thévenin model (Vth = 6 V, Rth = 300 Ω) yield identical load V = 3 V, I = 10 mA.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, r2, rl1, gnd1, vth, rth, rl2, gnd2],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', r2, 'a', [{ x: 14, y: 3 }]),
      wirePins('w3', r2, 'a', rl1, 'a', [
        { x: 14, y: 3 },
        { x: 20, y: 3 },
      ]),
      wirePins('w4', v1, 'n', r2, 'b', [
        { x: 4, y: 11 },
        { x: 14, y: 11 },
      ]),
      wirePins('w5', r2, 'b', rl1, 'b', [
        { x: 14, y: 11 },
        { x: 20, y: 11 },
      ]),
      wireToPoint('w6', gnd1, 'gnd', { x: 12, y: 11 }),

      wirePins('w7', vth, 'p', rth, 'a', [{ x: 28, y: 3 }]),
      wirePins('w8', rth, 'b', rl2, 'a', [{ x: 38, y: 3 }]),
      wirePins('w9', vth, 'n', rl2, 'b', [
        { x: 28, y: 11 },
        { x: 38, y: 11 },
      ]),
      wireToPoint('w10', gnd2, 'gnd', { x: 33, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(RL1)', 'voltage', 'component', 'rl1', C_EMERALD),
      probe('p2', 'V(RL2)', 'voltage', 'component', 'rl2', C_CYAN),
    ],
  };
}

// ---------------------------------------------------------------------------
// 9. Maximum Power Transfer
// ---------------------------------------------------------------------------
function buildMaxPowerTransfer(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'Vth', 4, 7, 0, { voltage: 12 });
  const rth = makeComp('rth', 'resistor', 'Rth', 10, 3, 0, { resistance: 100 });
  const rl = makeComp('rl', 'resistor', 'RL', 18, 7, 90, { resistance: 100 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 11, 13, 0);

  return {
    id: 'max_power_transfer',
    name: 'Maximum Power Transfer',
    description: 'Matched load RL = Rth = 100 Ω achieves maximum load power Pmax = 0.36 W (50% efficiency).',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, rth, rl, gnd],
    wires: [
      wirePins('w1', v1, 'p', rth, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', rth, 'b', rl, 'a', [{ x: 18, y: 3 }]),
      wirePins('w3', rl, 'b', v1, 'n', [
        { x: 18, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w4', gnd, 'gnd', { x: 11, y: 11 }),
    ],
    probes: [
      probe('p1', 'P(RL)', 'power', 'component', 'rl', C_AMBER),
      probe('p2', 'V(RL)', 'voltage', 'component', 'rl', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 10. RC Charging Circuit
// ---------------------------------------------------------------------------
function buildRcCharging(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 5 });
  const sw1 = makeComp('sw1', 'spst_switch', 'SW1', 9, 3, 0, { closed: 1 });
  const r1 = makeComp('r1', 'resistor', 'R1', 15, 3, 0, { resistance: 1000 });
  const c1 = makeComp('c1', 'capacitor', 'C1', 21, 7, 90, { capacitance: 1e-6 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 12, 13, 0);

  return {
    id: 'rc_charging',
    name: 'RC Step Charging (τ = 1 ms)',
    description: '5 V step charging a 1 µF capacitor through 1 kΩ (V ≈ 3.16 V at t = 1 ms = τ).',
    timeScale: 0.001,
    stepSize: 1e-5,
    components: [v1, sw1, r1, c1, gnd],
    wires: [
      wirePins('w1', v1, 'p', sw1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', sw1, 'b', r1, 'a'),
      wirePins('w3', r1, 'b', c1, 'a', [{ x: 21, y: 3 }]),
      wirePins('w4', c1, 'b', v1, 'n', [
        { x: 21, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w5', gnd, 'gnd', { x: 12, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(C1)', 'voltage', 'component', 'c1', C_EMERALD),
      probe('p2', 'I(R1)', 'current', 'component', 'r1', C_AMBER),
    ],
  };
}

// ---------------------------------------------------------------------------
// 11. RL Transient Circuit
// ---------------------------------------------------------------------------
function buildRlTransient(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 10 });
  const sw1 = makeComp('sw1', 'spst_switch', 'SW1', 9, 3, 0, { closed: 1 });
  const r1 = makeComp('r1', 'resistor', 'R1', 15, 3, 0, { resistance: 100 });
  const l1 = makeComp('l1', 'inductor', 'L1', 21, 7, 90, { inductance: 0.01 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 12, 13, 0);

  return {
    id: 'rl_transient',
    name: 'RL Current Growth (τ = 0.1 ms)',
    description: '10 V step driving 100 Ω and 10 mH inductor (I ≈ 63.2 mA at t = τ, steady-state 100 mA).',
    timeScale: 0.0001,
    stepSize: 1e-6,
    components: [v1, sw1, r1, l1, gnd],
    wires: [
      wirePins('w1', v1, 'p', sw1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', sw1, 'b', r1, 'a'),
      wirePins('w3', r1, 'b', l1, 'a', [{ x: 21, y: 3 }]),
      wirePins('w4', l1, 'b', v1, 'n', [
        { x: 21, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w5', gnd, 'gnd', { x: 12, y: 11 }),
    ],
    probes: [
      probe('p1', 'I(L1)', 'current', 'component', 'l1', C_CYAN),
      probe('p2', 'V(L1)', 'voltage', 'component', 'l1', C_ROSE),
    ],
  };
}

// ---------------------------------------------------------------------------
// 12. Half-Wave Rectifier
// ---------------------------------------------------------------------------
function buildHalfWaveRectifier(): CircuitDocument {
  const vac = makeComp('v1', 'ac_voltage', 'VAC1', 4, 7, 0, {
    amplitude: 10,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const d1 = makeComp('d1', 'diode', 'D1', 12, 3, 0);
  const r1 = makeComp('r1', 'resistor', 'R1', 20, 7, 90, { resistance: 1000 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 12, 13, 0);

  return {
    id: 'half_wave_rectifier',
    name: 'Half-Wave Rectifier',
    description: 'Single silicon diode rectifying 10 Vpk 50 Hz AC into pulsating DC (~9.3 Vpk across R1).',
    timeScale: 0.01,
    stepSize: 2e-4,
    components: [vac, d1, r1, gnd],
    wires: [
      wirePins('w1', vac, 'p', d1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', d1, 'k', r1, 'a', [{ x: 20, y: 3 }]),
      wirePins('w3', r1, 'b', vac, 'n', [
        { x: 20, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w4', gnd, 'gnd', { x: 12, y: 11 }),
    ],
    probes: [
      probe('p1', 'V_in', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V_out', 'voltage', 'component', 'r1', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 13. Full-Wave Bridge Rectifier (Smoothed)
// ---------------------------------------------------------------------------
function buildFullBridgeRectifierSmoothed(): CircuitDocument {
  // Zero-crossing orthogonal bridge layout:
  // AC source horizontally in the center between two vertical diode legs
  const vac = makeComp('v1', 'ac_voltage', 'VAC1', 13, 7, 90, {
    amplitude: 12,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const d1 = makeComp('d1', 'diode', 'D1', 8, 4, 270); // AC1 -> DC+
  const d2 = makeComp('d2', 'diode', 'D2', 8, 10, 270); // DC- -> AC1
  const d3 = makeComp('d3', 'diode', 'D3', 18, 4, 270); // AC2 -> DC+
  const d4 = makeComp('d4', 'diode', 'D4', 18, 10, 270); // DC- -> AC2
  const c1 = makeComp('c1', 'capacitor', 'C1', 24, 7, 90, { capacitance: 1e-4 });
  const r1 = makeComp('r1', 'resistor', 'R1', 30, 7, 90, { resistance: 1000 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 24, 15, 0);

  return {
    id: 'full_bridge_rectifier_smoothed',
    name: 'Full-Wave Bridge Rectifier (Smoothed)',
    description: '4-diode bridge rectifier with 100 µF reservoir capacitor feeding a 1 kΩ load.',
    timeScale: 0.01,
    stepSize: 2e-4,
    components: [vac, d1, d2, d3, d4, c1, r1, gnd],
    wires: [
      // Left leg AC1 node at (8,7)
      wirePins('w1', d1, 'a', d2, 'k'),
      wireToPoint('w2', vac, 'n', { x: 8, y: 7 }),
      // Right leg AC2 node at (18,7)
      wirePins('w3', d3, 'a', d4, 'k'),
      wireToPoint('w4', vac, 'p', { x: 18, y: 7 }),
      // DC+ rail at y = 2
      wirePins('w5', d1, 'k', d3, 'k'),
      wirePins('w6', d3, 'k', c1, 'a', [
        { x: 24, y: 2 },
      ]),
      wirePins('w7', c1, 'a', r1, 'a', [
        { x: 24, y: 2 },
        { x: 30, y: 2 },
      ]),
      // DC- rail at y = 12
      wirePins('w8', d2, 'a', d4, 'a'),
      wirePins('w9', d4, 'a', c1, 'b', [
        { x: 24, y: 12 },
      ]),
      wirePins('w10', c1, 'b', r1, 'b', [
        { x: 24, y: 12 },
        { x: 30, y: 12 },
      ]),
      wireToPoint('w11', gnd, 'gnd', { x: 24, y: 12 }, [{ x: 24, y: 14 }]),
    ],
    probes: [
      probe('p1', 'V_AC', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V_DC', 'voltage', 'component', 'r1', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 14. Zener Voltage Regulator
// ---------------------------------------------------------------------------
function buildZenerRegulator(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 12 });
  const r1 = makeComp('r1', 'resistor', 'R1', 10, 3, 0, { resistance: 220 });
  const zd1 = makeComp('zd1', 'zener', 'ZD1', 16, 7, 270, { vz: 5.1 }); // cathode at top
  const rl = makeComp('rl', 'resistor', 'RL', 22, 7, 90, { resistance: 1000 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 16, 13, 0);

  return {
    id: 'zener_regulator',
    name: 'Zener Diode Regulator (5.1 V)',
    description: '12 V unregulated supply clamped to ~5.1 V by a reverse-biased Zener diode.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, zd1, rl, gnd],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', zd1, 'k', [{ x: 16, y: 3 }]),
      wirePins('w3', zd1, 'k', rl, 'a', [
        { x: 16, y: 3 },
        { x: 22, y: 3 },
      ]),
      wirePins('w4', zd1, 'a', rl, 'b', [
        { x: 16, y: 11 },
        { x: 22, y: 11 },
      ]),
      wirePins('w5', zd1, 'a', v1, 'n', [
        { x: 16, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w6', gnd, 'gnd', { x: 16, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(RL)', 'voltage', 'component', 'rl', C_EMERALD),
      probe('p2', 'I(ZD1)', 'current', 'component', 'zd1', C_AMBER),
    ],
  };
}

// ---------------------------------------------------------------------------
// 15. LED Current Limiter
// ---------------------------------------------------------------------------
function buildLedCurrentLimiter(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 7, 0, { voltage: 9 });
  const r1 = makeComp('r1', 'resistor', 'R1', 11, 3, 0, { resistance: 360 });
  const led1 = makeComp('led1', 'led', 'LED1', 18, 7, 90, { color: 0 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 11, 13, 0);

  return {
    id: 'led_current_limiter',
    name: 'LED Current Limiter',
    description: '9 V supply driving a red LED through a 360 Ω limiting resistor (~20 mA forward current).',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, r1, led1, gnd],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', led1, 'a', [{ x: 18, y: 3 }]),
      wirePins('w3', led1, 'k', v1, 'n', [
        { x: 18, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w4', gnd, 'gnd', { x: 11, y: 11 }),
    ],
    probes: [
      probe('p1', 'V(LED1)', 'voltage', 'component', 'led1', C_ROSE),
      probe('p2', 'I(LED1)', 'current', 'component', 'led1', C_AMBER),
    ],
  };
}

// ---------------------------------------------------------------------------
// 16. NPN BJT Switch
// ---------------------------------------------------------------------------
function buildNpnBjtSwitch(): CircuitDocument {
  const vin = makeComp('vin', 'dc_voltage', 'Vin', 4, 10, 0, { voltage: 5 });
  const sw1 = makeComp('sw1', 'spst_switch', 'SW1', 9, 8, 0, { closed: 1 });
  const rb = makeComp('rb', 'resistor', 'RB', 15, 8, 0, { resistance: 10000 });
  const q1 = makeComp('q1', 'npn_bjt', 'Q1', 21, 8, 0, { beta: 100 });
  const led1 = makeComp('led1', 'led', 'LED1', 22, 4, 90, { color: 1 });
  const rc = makeComp('rc', 'resistor', 'RC', 25, 2, 0, { resistance: 220 });
  const vcc = makeComp('vcc', 'dc_voltage', 'VCC', 28, 7, 0, { voltage: 5 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 22, 13, 0);

  return {
    id: 'npn_bjt_switch',
    name: 'NPN BJT Low-Side Switch',
    description: '5 V logic input saturates Q1 through RB = 10 kΩ to illuminate the green collector LED.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [vin, sw1, rb, q1, led1, rc, vcc, gnd],
    wires: [
      wirePins('w1', vin, 'p', sw1, 'a'),
      wirePins('w2', sw1, 'b', rb, 'a'),
      wirePins('w3', rb, 'b', q1, 'b'),
      wirePins('w4', vcc, 'p', rc, 'b', [{ x: 28, y: 2 }]),
      wirePins('w5', rc, 'a', led1, 'a', [{ x: 22, y: 2 }]),
      wirePins('w6', led1, 'k', q1, 'c'),
      wirePins('w7', q1, 'e', gnd, 'gnd', [{ x: 22, y: 12 }]),
      wirePins('w8', vin, 'n', gnd, 'gnd', [
        { x: 4, y: 12 },
        { x: 22, y: 12 },
      ]),
      wirePins('w9', vcc, 'n', gnd, 'gnd', [
        { x: 28, y: 12 },
        { x: 22, y: 12 },
      ]),
    ],
    probes: [
      probe('p1', 'I(LED1)', 'current', 'component', 'led1', C_EMERALD),
      probe('p2', 'V(Q1.C)', 'voltage', 'component', 'q1', C_CYAN, 'c'),
    ],
  };
}

// ---------------------------------------------------------------------------
// 17. NPN Common-Emitter Amplifier
// ---------------------------------------------------------------------------
function buildNpnCommonEmitterAmp(): CircuitDocument {
  const vcc = makeComp('vcc', 'dc_voltage', 'VCC', 28, 8, 0, { voltage: 12 });
  const r1 = makeComp('r1', 'resistor', 'R1', 12, 4, 90, { resistance: 47000 });
  const r2 = makeComp('r2', 'resistor', 'R2', 12, 11, 90, { resistance: 10000 });
  const rc = makeComp('rc', 'resistor', 'RC', 19, 4, 90, { resistance: 2200 });
  const q1 = makeComp('q1', 'npn_bjt', 'Q1', 18, 8, 0, { beta: 120 });
  const re = makeComp('re', 'resistor', 'RE', 19, 12, 90, { resistance: 470 });
  const cin = makeComp('cin', 'capacitor', 'Cin', 8, 8, 0, { capacitance: 1e-6 });
  const vin = makeComp('vin', 'ac_voltage', 'Vin', 4, 11, 0, {
    amplitude: 0.05,
    frequency: 1000,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const cout = makeComp('cout', 'capacitor', 'Cout', 22, 6, 0, { capacitance: 1e-6 });
  const rl = makeComp('rl', 'resistor', 'RL', 24, 10, 90, { resistance: 10000 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 19, 16, 0);

  return {
    id: 'npn_common_emitter_amp',
    name: 'NPN Common-Emitter Amplifier',
    description: 'Voltage-divider biased Class-A amplifier with capacitive AC coupling (inverting gain).',
    timeScale: 0.002,
    stepSize: 2e-5,
    components: [vcc, r1, r2, rc, q1, re, cin, vin, cout, rl, gnd],
    wires: [
      // +12V rail at y = 2
      wirePins('w1', r1, 'a', rc, 'a'),
      wirePins('w2', rc, 'a', vcc, 'p', [{ x: 28, y: 2 }]),
      // Base bias node
      wirePins('w3', r1, 'b', r2, 'a'),
      wireToPoint('w4', r1, 'b', { x: 12, y: 8 }),
      wirePins('w5', cin, 'b', q1, 'b'),
      wireToPoint('w6', cin, 'b', { x: 12, y: 8 }),
      // Input source
      wirePins('w7', vin, 'p', cin, 'a', [{ x: 4, y: 8 }]),
      // Collector & output coupling
      wirePins('w8', rc, 'b', q1, 'c'),
      wirePins('w9', q1, 'c', cout, 'a'),
      wirePins('w10', cout, 'b', rl, 'a'),
      // Emitter
      wirePins('w11', q1, 'e', re, 'a'),
      // Ground rail at y = 14
      wirePins('w12', vin, 'n', r2, 'b', [
        { x: 4, y: 14 },
        { x: 12, y: 14 },
      ]),
      wirePins('w13', r2, 'b', re, 'b', [
        { x: 12, y: 14 },
        { x: 19, y: 14 },
      ]),
      wirePins('w14', re, 'b', rl, 'b', [
        { x: 19, y: 14 },
        { x: 24, y: 14 },
      ]),
      wirePins('w15', rl, 'b', vcc, 'n', [
        { x: 24, y: 14 },
        { x: 28, y: 14 },
      ]),
      wireToPoint('w16', gnd, 'gnd', { x: 19, y: 14 }),
    ],
    probes: [
      probe('p1', 'V_in', 'voltage', 'component', 'vin', C_CYAN),
      probe('p2', 'V_out', 'voltage', 'component', 'rl', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 18. NMOS Load Switch
// ---------------------------------------------------------------------------
function buildNmosLoadSwitch(): CircuitDocument {
  const vg = makeComp('vg', 'dc_voltage', 'VG', 4, 10, 0, { voltage: 5 });
  const sw1 = makeComp('sw1', 'spst_switch', 'SW1', 9, 8, 0, { closed: 1 });
  const rg = makeComp('rg', 'resistor', 'RG', 15, 8, 0, { resistance: 1000 });
  const m1 = makeComp('m1', 'nmos', 'M1', 21, 8, 0, { vth: 2, kp: 0.05 });
  const rl = makeComp('rl', 'resistor', 'RL', 22, 4, 90, { resistance: 120 });
  const vdd = makeComp('vdd', 'dc_voltage', 'VDD', 14, 4, 0, { voltage: 12 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 22, 13, 0);

  return {
    id: 'nmos_load_switch',
    name: 'NMOS Low-Side Load Switch',
    description: 'Enhancement NMOS transistor (Vth = 2 V) switching a 120 Ω load from a 12 V rail.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [vg, sw1, rg, m1, rl, vdd, gnd],
    wires: [
      wirePins('w1', vg, 'p', sw1, 'a'),
      wirePins('w2', sw1, 'b', rg, 'a'),
      wirePins('w3', rg, 'b', m1, 'g'),
      wirePins('w4', vdd, 'p', rl, 'a', [{ x: 14, y: 2 }]),
      wirePins('w5', rl, 'b', m1, 'd'),
      wirePins('w6', m1, 's', gnd, 'gnd', [{ x: 22, y: 12 }]),
      wirePins('w7', vg, 'n', vdd, 'n', [
        { x: 4, y: 12 },
        { x: 14, y: 12 },
      ]),
      wirePins('w8', vdd, 'n', gnd, 'gnd', [
        { x: 14, y: 12 },
        { x: 22, y: 12 },
      ]),
    ],
    probes: [
      probe('p1', 'V(RL)', 'voltage', 'component', 'rl', C_EMERALD),
      probe('p2', 'I(RL)', 'current', 'component', 'rl', C_AMBER),
    ],
  };
}

// ---------------------------------------------------------------------------
// 19. Series RLC Resonance
// ---------------------------------------------------------------------------
function buildSeriesRlcResonance(): CircuitDocument {
  const vac = makeComp('v1', 'ac_voltage', 'VAC1', 4, 7, 0, {
    amplitude: 10,
    frequency: 1000,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const r1 = makeComp('r1', 'resistor', 'R1', 10, 3, 0, { resistance: 100 });
  const l1 = makeComp('l1', 'inductor', 'L1', 18, 3, 0, { inductance: 0.02533 });
  const c1 = makeComp('c1', 'capacitor', 'C1', 24, 7, 90, { capacitance: 1e-6 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 14, 13, 0);

  return {
    id: 'series_rlc_resonance',
    name: 'Series RLC Resonance (f₀ = 1 kHz)',
    description: 'Tuned series tank where XL = XC ≈ 159 Ω at 1 kHz, yielding peak current I = 100 mApk.',
    timeScale: 0.0005,
    stepSize: 1e-5,
    components: [vac, r1, l1, c1, gnd],
    wires: [
      wirePins('w1', vac, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', l1, 'a'),
      wirePins('w3', l1, 'b', c1, 'a', [{ x: 24, y: 3 }]),
      wirePins('w4', c1, 'b', vac, 'n', [
        { x: 24, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w5', gnd, 'gnd', { x: 14, y: 11 }),
    ],
    probes: [
      probe('p1', 'I(R1)', 'current', 'component', 'r1', C_AMBER),
      probe('p2', 'V(C1)', 'voltage', 'component', 'c1', C_CYAN),
      probe('p3', 'V(L1)', 'voltage', 'component', 'l1', C_ROSE),
    ],
  };
}

// ---------------------------------------------------------------------------
// 20. Parallel RLC Resonance
// ---------------------------------------------------------------------------
function buildParallelRlcResonance(): CircuitDocument {
  const vac = makeComp('v1', 'ac_voltage', 'VAC1', 4, 7, 0, {
    amplitude: 10,
    frequency: 1000,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const rs = makeComp('rs', 'resistor', 'Rs', 9, 3, 0, { resistance: 100 });
  const r1 = makeComp('r1', 'resistor', 'Rp', 15, 7, 90, { resistance: 1000 });
  const l1 = makeComp('l1', 'inductor', 'L1', 21, 7, 90, { inductance: 0.02533 });
  const c1 = makeComp('c1', 'capacitor', 'C1', 27, 7, 90, { capacitance: 1e-6 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 15, 13, 0);

  return {
    id: 'parallel_rlc_resonance',
    name: 'Parallel RLC Resonance (f₀ = 1 kHz)',
    description: 'Parallel anti-resonant tank maximizing impedance and tank voltage at f₀ = 1 kHz.',
    timeScale: 0.0005,
    stepSize: 1e-5,
    components: [vac, rs, r1, l1, c1, gnd],
    wires: [
      wirePins('w1', vac, 'p', rs, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', rs, 'b', r1, 'a', [{ x: 15, y: 3 }]),
      wirePins('w3', r1, 'a', l1, 'a', [
        { x: 15, y: 3 },
        { x: 21, y: 3 },
      ]),
      wirePins('w4', l1, 'a', c1, 'a', [
        { x: 21, y: 3 },
        { x: 27, y: 3 },
      ]),
      wirePins('w5', vac, 'n', r1, 'b', [
        { x: 4, y: 11 },
        { x: 15, y: 11 },
      ]),
      wirePins('w6', r1, 'b', l1, 'b', [
        { x: 15, y: 11 },
        { x: 21, y: 11 },
      ]),
      wirePins('w7', l1, 'b', c1, 'b', [
        { x: 21, y: 11 },
        { x: 27, y: 11 },
      ]),
      wireToPoint('w8', gnd, 'gnd', { x: 15, y: 11 }),
    ],
    probes: [
      probe('p1', 'V_tank', 'voltage', 'component', 'r1', C_EMERALD),
      probe('p2', 'I(L1)', 'current', 'component', 'l1', C_ROSE),
      probe('p3', 'I(C1)', 'current', 'component', 'c1', C_CYAN),
    ],
  };
}

// ---------------------------------------------------------------------------
// 21. RC Low-Pass Filter
// ---------------------------------------------------------------------------
function buildRcLowPassFilter(): CircuitDocument {
  const vac = makeComp('v1', 'ac_voltage', 'VAC1', 4, 7, 0, {
    amplitude: 5,
    frequency: 1000,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const r1 = makeComp('r1', 'resistor', 'R1', 12, 3, 0, { resistance: 1592 });
  const c1 = makeComp('c1', 'capacitor', 'C1', 20, 7, 90, { capacitance: 1e-7 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 12, 13, 0);

  return {
    id: 'rc_low_pass_filter',
    name: 'RC Low-Pass Filter (fc = 1 kHz)',
    description: 'First-order low-pass filter attenuating by -3 dB (0.707×) and lagging -45° at 1 kHz.',
    timeScale: 0.0005,
    stepSize: 1e-5,
    components: [vac, r1, c1, gnd],
    wires: [
      wirePins('w1', vac, 'p', r1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', r1, 'b', c1, 'a', [{ x: 20, y: 3 }]),
      wirePins('w3', c1, 'b', vac, 'n', [
        { x: 20, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w4', gnd, 'gnd', { x: 12, y: 11 }),
    ],
    probes: [
      probe('p1', 'V_in', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V_out', 'voltage', 'component', 'c1', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 22. RC High-Pass Filter
// ---------------------------------------------------------------------------
function buildRcHighPassFilter(): CircuitDocument {
  const vac = makeComp('v1', 'ac_voltage', 'VAC1', 4, 7, 0, {
    amplitude: 5,
    frequency: 1000,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const c1 = makeComp('c1', 'capacitor', 'C1', 12, 3, 0, { capacitance: 1e-7 });
  const r1 = makeComp('r1', 'resistor', 'R1', 20, 7, 90, { resistance: 1592 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 12, 13, 0);

  return {
    id: 'rc_high_pass_filter',
    name: 'RC High-Pass Filter (fc = 1 kHz)',
    description: 'First-order high-pass filter passing high frequencies with +45° phase lead at 1 kHz.',
    timeScale: 0.0005,
    stepSize: 1e-5,
    components: [vac, c1, r1, gnd],
    wires: [
      wirePins('w1', vac, 'p', c1, 'a', [{ x: 4, y: 3 }]),
      wirePins('w2', c1, 'b', r1, 'a', [{ x: 20, y: 3 }]),
      wirePins('w3', r1, 'b', vac, 'n', [
        { x: 20, y: 11 },
        { x: 4, y: 11 },
      ]),
      wireToPoint('w4', gnd, 'gnd', { x: 12, y: 11 }),
    ],
    probes: [
      probe('p1', 'V_in', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V_out', 'voltage', 'component', 'r1', C_AMBER),
    ],
  };
}

// ---------------------------------------------------------------------------
// 23. Inverting Op-Amp
// ---------------------------------------------------------------------------
function buildOpampInverting(): CircuitDocument {
  const vin = makeComp('v1', 'dc_voltage', 'Vin', 4, 9, 0, { voltage: 1 });
  const rin = makeComp('rin', 'resistor', 'Rin', 9, 7, 0, { resistance: 1000 });
  const u1 = makeComp('u1', 'opamp', 'U1', 16, 6, 0, { gain: 100000, vRail: 15 });
  const rf = makeComp('rf', 'resistor', 'Rf', 16, 10, 0, { resistance: 4700 });
  const rl = makeComp('rl', 'resistor', 'RL', 23, 8, 90, { resistance: 10000 });
  const gnd1 = makeComp('gnd1', 'ground', 'GND1', 11, 5, 90);
  const gnd2 = makeComp('gnd2', 'ground', 'GND2', 23, 13, 0);

  return {
    id: 'opamp_inverting',
    name: 'Inverting Op-Amp (G = -4.7)',
    description: 'Closed-loop inverting amplifier: Vout = -(Rf/Rin)·Vin = -4.7 V for Vin = 1 V.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [vin, rin, u1, rf, rl, gnd1, gnd2],
    wires: [
      wirePins('w1', vin, 'p', rin, 'a'),
      wirePins('w2', rin, 'b', u1, 'inn'),
      wireToPoint('w3', rf, 'a', { x: 12, y: 7 }, [{ x: 12, y: 10 }]),
      wirePins('w4', rf, 'b', u1, 'out', [
        { x: 20, y: 10 },
        { x: 20, y: 6 },
      ]),
      wirePins('w5', u1, 'out', rl, 'a', [{ x: 23, y: 6 }]),
      wirePins('w6', u1, 'inp', gnd1, 'gnd'),
      wirePins('w7', vin, 'n', rl, 'b', [
        { x: 4, y: 12 },
        { x: 23, y: 12 },
      ]),
      wireToPoint('w8', gnd2, 'gnd', { x: 23, y: 12 }),
    ],
    probes: [
      probe('p1', 'V_in', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V_out', 'voltage', 'component', 'rl', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 24. Non-Inverting Op-Amp
// ---------------------------------------------------------------------------
function buildOpampNonInverting(): CircuitDocument {
  const vin = makeComp('v1', 'dc_voltage', 'Vin', 4, 7, 0, { voltage: 2 });
  const u1 = makeComp('u1', 'opamp', 'U1', 14, 6, 0, { gain: 100000, vRail: 15 });
  const rf = makeComp('rf', 'resistor', 'Rf', 14, 10, 0, { resistance: 3000 });
  const r1 = makeComp('r1', 'resistor', 'R1', 7, 10, 0, { resistance: 1000 });
  const rl = makeComp('rl', 'resistor', 'RL', 22, 8, 90, { resistance: 10000 });
  const gnd = makeComp('gnd1', 'ground', 'GND', 4, 13, 0);

  return {
    id: 'opamp_non_inverting',
    name: 'Non-Inverting Op-Amp (G = 4)',
    description: 'Closed-loop non-inverting amplifier: Vout = (1 + Rf/R1)·Vin = +8 V for Vin = 2 V.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [vin, u1, rf, r1, rl, gnd],
    wires: [
      wirePins('w1', vin, 'p', u1, 'inp'),
      wirePins('w2', r1, 'b', rf, 'a'),
      wireToPoint('w3', u1, 'inn', { x: 10, y: 10 }, [{ x: 10, y: 7 }]),
      wirePins('w4', rf, 'b', u1, 'out', [
        { x: 18, y: 10 },
        { x: 18, y: 6 },
      ]),
      wirePins('w5', u1, 'out', rl, 'a', [{ x: 22, y: 6 }]),
      wirePins('w6', r1, 'a', vin, 'n', [
        { x: 4, y: 10 },
      ]),
      wirePins('w7', vin, 'n', rl, 'b', [
        { x: 4, y: 12 },
        { x: 22, y: 12 },
      ]),
      wireToPoint('w8', gnd, 'gnd', { x: 4, y: 12 }),
    ],
    probes: [
      probe('p1', 'V_in', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V_out', 'voltage', 'component', 'rl', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 25. Summing Op-Amp
// ---------------------------------------------------------------------------
function buildOpampSumming(): CircuitDocument {
  const v1 = makeComp('v1', 'dc_voltage', 'V1', 4, 5, 0, { voltage: 1 });
  const v2 = makeComp('v2', 'dc_voltage', 'V2', 4, 10, 0, { voltage: 2 });
  const r1 = makeComp('r1', 'resistor', 'R1', 8, 3, 0, { resistance: 10000 });
  const r2 = makeComp('r2', 'resistor', 'R2', 8, 8, 0, { resistance: 10000 });
  const u1 = makeComp('u1', 'opamp', 'U1', 19, 6, 0, { gain: 100000, vRail: 15 });
  const rf = makeComp('rf', 'resistor', 'Rf', 19, 10, 0, { resistance: 10000 });
  const rl = makeComp('rl', 'resistor', 'RL', 26, 8, 90, { resistance: 10000 });
  const gnd1 = makeComp('gnd1', 'ground', 'GND1', 14, 5, 90);
  const gnd2 = makeComp('gnd2', 'ground', 'GND2', 26, 13, 0);

  return {
    id: 'opamp_summing',
    name: 'Inverting Summing Amplifier',
    description: 'Equal-weight summing amplifier producing Vout = -(V1 + V2) = -3 V.',
    timeScale: 0.001,
    stepSize: 1e-4,
    components: [v1, v2, r1, r2, u1, rf, rl, gnd1, gnd2],
    wires: [
      wirePins('w1', v1, 'p', r1, 'a'),
      wirePins('w2', v2, 'p', r2, 'a'),
      wirePins('w3', r1, 'b', u1, 'inn', [
        { x: 12, y: 3 },
        { x: 12, y: 7 },
      ]),
      wirePins('w4', r2, 'b', u1, 'inn', [
        { x: 12, y: 8 },
        { x: 12, y: 7 },
      ]),
      wireToPoint('w5', rf, 'a', { x: 12, y: 7 }, [{ x: 12, y: 10 }]),
      wirePins('w6', rf, 'b', u1, 'out', [
        { x: 23, y: 10 },
        { x: 23, y: 6 },
      ]),
      wirePins('w7', u1, 'out', rl, 'a', [{ x: 26, y: 6 }]),
      wirePins('w8', u1, 'inp', gnd1, 'gnd'),
      wirePins('w9', v1, 'n', v2, 'n', [
        { x: 2, y: 7 },
        { x: 2, y: 12 },
      ]),
      wirePins('w10', v2, 'n', rl, 'b', [{ x: 26, y: 12 }]),
      wireToPoint('w11', gnd2, 'gnd', { x: 26, y: 12 }),
    ],
    probes: [
      probe('p1', 'V1', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V2', 'voltage', 'component', 'v2', C_AMBER),
      probe('p3', 'V_out', 'voltage', 'component', 'rl', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 26. Step-Down Transformer
// ---------------------------------------------------------------------------
function buildStepDownTransformer(): CircuitDocument {
  const vac = makeComp('v1', 'ac_voltage', 'VAC1', 4, 7, 0, {
    amplitude: 120,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const t1 = makeComp('t1', 'transformer', 'T1', 12, 7, 0, { ratio: 0.25 });
  const rl = makeComp('rl', 'resistor', 'RL', 20, 7, 90, { resistance: 100 });
  const gnd1 = makeComp('gnd1', 'ground', 'GND1', 4, 11, 0);
  const gnd2 = makeComp('gnd2', 'ground', 'GND2', 20, 11, 0);

  return {
    id: 'step_down_transformer',
    name: 'Step-Down Transformer (4:1)',
    description: '120 Vpk primary stepped down to 30 Vpk secondary across a 100 Ω resistive load.',
    timeScale: 0.01,
    stepSize: 2e-4,
    components: [vac, t1, rl, gnd1, gnd2],
    wires: [
      wirePins('w1', vac, 'p', t1, 'p1'),
      wirePins('w2', vac, 'n', t1, 'p2'),
      wirePins('w3', t1, 's1', rl, 'a'),
      wirePins('w4', t1, 's2', rl, 'b'),
      wirePins('w5', gnd1, 'gnd', vac, 'n'),
      wirePins('w6', gnd2, 'gnd', rl, 'b'),
    ],
    probes: [
      probe('p1', 'V_pri', 'voltage', 'component', 'v1', C_CYAN),
      probe('p2', 'V_sec', 'voltage', 'component', 'rl', C_EMERALD),
    ],
  };
}

// ---------------------------------------------------------------------------
// 27. Three-Phase Star (Y) System
// ---------------------------------------------------------------------------
function buildThreePhaseStar(): CircuitDocument {
  const vr = makeComp('vr', 'ac_voltage', 'VR', 6, 4, 90, {
    amplitude: 325,
    frequency: 50,
    phase: 0,
    offset: 0,
    waveform: 0,
  });
  const vy = makeComp('vy', 'ac_voltage', 'VY', 6, 9, 90, {
    amplitude: 325,
    frequency: 50,
    phase: -120,
    offset: 0,
    waveform: 0,
  });
  const vb = makeComp('vb', 'ac_voltage', 'VB', 6, 14, 90, {
    amplitude: 325,
    frequency: 50,
    phase: 120,
    offset: 0,
    waveform: 0,
  });
  const rr = makeComp('rr', 'resistor', 'RL1', 16, 4, 0, { resistance: 100 });
  const ry = makeComp('ry', 'resistor', 'RL2', 16, 9, 0, { resistance: 100 });
  const rb = makeComp('rb', 'resistor', 'RL3', 16, 14, 0, { resistance: 100 });
  const gnd = makeComp('gnd1', 'ground', 'N', 2, 16, 0);

  return {
    id: 'three_phase_star',
    name: 'Three-Phase Star (Y) System',
    description: 'Balanced 230 Vrms phase (400 Vrms line, 50 Hz) star-connected source and 100 Ω resistive load.',
    timeScale: 0.01,
    stepSize: 2e-4,
    components: [vr, vy, vb, rr, ry, rb, gnd],
    wires: [
      // Source neutral bus (left, x = 2)
      wirePins('w1', vr, 'n', vy, 'n', [{ x: 2, y: 4 }, { x: 2, y: 9 }]),
      wirePins('w2', vy, 'n', vb, 'n', [{ x: 2, y: 9 }, { x: 2, y: 14 }]),
      wireToPoint('w3', gnd, 'gnd', { x: 2, y: 14 }),
      // Phase lines
      wirePins('w4', vr, 'p', rr, 'a'),
      wirePins('w5', vy, 'p', ry, 'a'),
      wirePins('w6', vb, 'p', rb, 'a'),
      // Load star neutral bus (right, x = 21)
      wirePins('w7', rr, 'b', ry, 'b', [{ x: 21, y: 4 }, { x: 21, y: 9 }]),
      wirePins('w8', ry, 'b', rb, 'b', [{ x: 21, y: 9 }, { x: 21, y: 14 }]),
      // Neutral return conductor
      wirePoints('w9', [
        { x: 21, y: 14 },
        { x: 21, y: 17 },
        { x: 2, y: 17 },
        { x: 2, y: 15 },
      ]),
    ],
    probes: [
      probe('p1', 'V_R', 'voltage', 'component', 'rr', C_ROSE),
      probe('p2', 'V_Y', 'voltage', 'component', 'ry', C_AMBER),
      probe('p3', 'V_B', 'voltage', 'component', 'rb', C_CYAN),
    ],
  };
}

// ---------------------------------------------------------------------------
// 28. Digital Logic Half-Adder
// ---------------------------------------------------------------------------
function buildDigitalHalfAdder(): CircuitDocument {
  const inA = makeComp('ina', 'logic_input', 'A', 4, 5, 0, { state: 1 });
  const inB = makeComp('inb', 'logic_input', 'B', 4, 12, 0, { state: 0 });
  const xor1 = makeComp('xor1', 'xor_gate', 'XOR1', 12, 6, 0);
  const and1 = makeComp('and1', 'and_gate', 'AND1', 12, 11, 0);
  const ledSum = makeComp('dl_sum', 'logic_led', 'SUM', 20, 6, 0, { color: 1 });
  const ledCarry = makeComp('dl_carry', 'logic_led', 'CARRY', 20, 11, 0, { color: 4 });

  return {
    id: 'digital_logic_half_adder',
    name: 'Digital Half-Adder (XOR + AND)',
    description: 'Toggle logic inputs A and B to verify SUM = A ⊕ B and CARRY = A · B.',
    timeScale: 0.1,
    stepSize: 0.01,
    components: [inA, inB, xor1, and1, ledSum, ledCarry],
    wires: [
      wirePins('w1', inA, 'out', xor1, 'in1'),
      wirePins('w2', inA, 'out', and1, 'in1', [{ x: 8, y: 5 }, { x: 8, y: 10 }]),
      wirePins('w3', inB, 'out', xor1, 'in2', [{ x: 7, y: 12 }, { x: 7, y: 7 }]),
      wirePins('w4', inB, 'out', and1, 'in2'),
      wirePins('w5', xor1, 'out', ledSum, 'in'),
      wirePins('w6', and1, 'out', ledCarry, 'in'),
    ],
    probes: [
      probe('p1', 'SUM', 'voltage', 'component', 'xor1', C_EMERALD, 'out'),
      probe('p2', 'CARRY', 'voltage', 'component', 'and1', C_AMBER, 'out'),
    ],
  };
}

// ---------------------------------------------------------------------------
// 29. D Flip-Flop Frequency Divider
// ---------------------------------------------------------------------------
function buildDFlipFlopDivider(): CircuitDocument {
  const clk = makeComp('clk1', 'clock', 'CLK1', 5, 9, 0, {
    frequency: 2,
    voltage: 5,
    duty: 50,
  });
  const ff1 = makeComp('ff1', 'd_flipflop', 'FF1', 13, 8, 0);
  const dlQ = makeComp('dl_q', 'logic_led', 'Q', 21, 7, 0, { color: 1 });
  const dlQb = makeComp('dl_qb', 'logic_led', 'Q̅', 21, 9, 0, { color: 2 });

  return {
    id: 'd_flipflop_divider',
    name: 'D Flip-Flop ÷2 Frequency Divider',
    description: 'Feedback from Q̅ to D toggles Q on every rising clock edge, halving the clock frequency.',
    timeScale: 0.2,
    stepSize: 0.01,
    components: [clk, ff1, dlQ, dlQb],
    wires: [
      wirePins('w1', clk, 'out', ff1, 'clk'),
      wirePins('w2', ff1, 'q', dlQ, 'in'),
      wirePins('w3', ff1, 'qb', dlQb, 'in'),
      // Planar feedback loop from Q̅ tap around bottom and left of CLK1 back to D
      wireToPoint('w4', ff1, 'd', { x: 17, y: 9 }, [
        { x: 2, y: 7 },
        { x: 2, y: 13 },
        { x: 17, y: 13 },
      ]),
    ],
    probes: [
      probe('p1', 'CLK', 'voltage', 'component', 'clk1', C_CYAN, 'out'),
      probe('p2', 'Q (÷2)', 'voltage', 'component', 'ff1', C_EMERALD, 'q'),
      probe('p3', 'Q̅', 'voltage', 'component', 'ff1', C_VIOLET, 'qb'),
    ],
  };
}

export const PRESET_CIRCUITS: Record<string, PresetEntry> = {
  ohms_law: {
    id: 'ohms_law',
    name: "Ohm's Law (DC)",
    category: 'DC Fundamentals',
    circuit: buildOhmsLaw(),
  },
  voltage_divider: {
    id: 'voltage_divider',
    name: 'Voltage Divider',
    category: 'DC Fundamentals',
    circuit: buildVoltageDivider(),
  },
  series_parallel_dc: {
    id: 'series_parallel_dc',
    name: 'Series–Parallel DC Network',
    category: 'DC Fundamentals',
    circuit: buildSeriesParallelDc(),
  },
  battery_internal_resistance: {
    id: 'battery_internal_resistance',
    name: 'Battery Internal Resistance',
    category: 'DC Fundamentals',
    circuit: buildBatteryInternalResistance(),
  },
  wheatstone_bridge: {
    id: 'wheatstone_bridge',
    name: 'Wheatstone Bridge',
    category: 'DC Fundamentals',
    circuit: buildWheatstoneBridge(),
  },
  kirchhoff_two_source: {
    id: 'kirchhoff_two_source',
    name: "Kirchhoff's Two-Source Network",
    category: 'Network Theorems',
    circuit: buildKirchhoffTwoSource(),
  },
  superposition_demo: {
    id: 'superposition_demo',
    name: 'Superposition Theorem Demo',
    category: 'Network Theorems',
    circuit: buildSuperpositionDemo(),
  },
  thevenin_equivalent: {
    id: 'thevenin_equivalent',
    name: "Thévenin Equivalent Comparison",
    category: 'Network Theorems',
    circuit: buildTheveninEquivalent(),
  },
  max_power_transfer: {
    id: 'max_power_transfer',
    name: 'Maximum Power Transfer',
    category: 'Network Theorems',
    circuit: buildMaxPowerTransfer(),
  },
  rc_charging: {
    id: 'rc_charging',
    name: 'RC Step Charging (τ = 1 ms)',
    category: 'Transients',
    circuit: buildRcCharging(),
  },
  rl_transient: {
    id: 'rl_transient',
    name: 'RL Current Growth (τ = 0.1 ms)',
    category: 'Transients',
    circuit: buildRlTransient(),
  },
  half_wave_rectifier: {
    id: 'half_wave_rectifier',
    name: 'Half-Wave Rectifier',
    category: 'Semiconductors',
    circuit: buildHalfWaveRectifier(),
  },
  full_bridge_rectifier_smoothed: {
    id: 'full_bridge_rectifier_smoothed',
    name: 'Full-Wave Bridge Rectifier (Smoothed)',
    category: 'Semiconductors',
    circuit: buildFullBridgeRectifierSmoothed(),
  },
  zener_regulator: {
    id: 'zener_regulator',
    name: 'Zener Diode Regulator (5.1 V)',
    category: 'Semiconductors',
    circuit: buildZenerRegulator(),
  },
  led_current_limiter: {
    id: 'led_current_limiter',
    name: 'LED Current Limiter',
    category: 'Semiconductors',
    circuit: buildLedCurrentLimiter(),
  },
  npn_bjt_switch: {
    id: 'npn_bjt_switch',
    name: 'NPN BJT Low-Side Switch',
    category: 'Semiconductors',
    circuit: buildNpnBjtSwitch(),
  },
  npn_common_emitter_amp: {
    id: 'npn_common_emitter_amp',
    name: 'NPN Common-Emitter Amplifier',
    category: 'Semiconductors',
    circuit: buildNpnCommonEmitterAmp(),
  },
  nmos_load_switch: {
    id: 'nmos_load_switch',
    name: 'NMOS Low-Side Load Switch',
    category: 'Semiconductors',
    circuit: buildNmosLoadSwitch(),
  },
  series_rlc_resonance: {
    id: 'series_rlc_resonance',
    name: 'Series RLC Resonance (f₀ = 1 kHz)',
    category: 'AC & Filters',
    circuit: buildSeriesRlcResonance(),
  },
  parallel_rlc_resonance: {
    id: 'parallel_rlc_resonance',
    name: 'Parallel RLC Resonance (f₀ = 1 kHz)',
    category: 'AC & Filters',
    circuit: buildParallelRlcResonance(),
  },
  rc_low_pass_filter: {
    id: 'rc_low_pass_filter',
    name: 'RC Low-Pass Filter (fc = 1 kHz)',
    category: 'AC & Filters',
    circuit: buildRcLowPassFilter(),
  },
  rc_high_pass_filter: {
    id: 'rc_high_pass_filter',
    name: 'RC High-Pass Filter (fc = 1 kHz)',
    category: 'AC & Filters',
    circuit: buildRcHighPassFilter(),
  },
  opamp_inverting: {
    id: 'opamp_inverting',
    name: 'Inverting Op-Amp (G = -4.7)',
    category: 'Op-Amps',
    circuit: buildOpampInverting(),
  },
  opamp_non_inverting: {
    id: 'opamp_non_inverting',
    name: 'Non-Inverting Op-Amp (G = 4)',
    category: 'Op-Amps',
    circuit: buildOpampNonInverting(),
  },
  opamp_summing: {
    id: 'opamp_summing',
    name: 'Inverting Summing Amplifier',
    category: 'Op-Amps',
    circuit: buildOpampSumming(),
  },
  step_down_transformer: {
    id: 'step_down_transformer',
    name: 'Step-Down Transformer (4:1)',
    category: 'Power & Magnetics',
    circuit: buildStepDownTransformer(),
  },
  three_phase_star: {
    id: 'three_phase_star',
    name: 'Three-Phase Star (Y) System',
    category: 'Power & Magnetics',
    circuit: buildThreePhaseStar(),
  },
  digital_logic_half_adder: {
    id: 'digital_logic_half_adder',
    name: 'Digital Half-Adder (XOR + AND)',
    category: 'Digital Logic',
    circuit: buildDigitalHalfAdder(),
  },
  d_flipflop_divider: {
    id: 'd_flipflop_divider',
    name: 'D Flip-Flop ÷2 Frequency Divider',
    category: 'Digital Logic',
    circuit: buildDFlipFlopDivider(),
  },
};

export const PRESET_LIST: PresetEntry[] = Object.values(PRESET_CIRCUITS);

export function getPresetCircuit(id: string): CircuitDocument {
  const entry = PRESET_CIRCUITS[id];
  if (!entry) {
    throw new Error(`Unknown preset circuit id: "${id}"`);
  }
  return cloneCircuit(entry.circuit);
}
