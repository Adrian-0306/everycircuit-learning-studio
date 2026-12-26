import { describe, expect, it } from 'vitest';
import {
  CircuitSolver,
  createDefaultComponent,
  getComponentPinPositions,
  type CircuitComponent,
  type CircuitDocument,
  type Wire,
} from '../index';

/** Helper to connect two component pins with an orthogonal wire. */
function connectPins(
  id: string,
  a: CircuitComponent,
  pinA: string,
  b: CircuitComponent,
  pinB: string,
  via?: Array<{ x: number; y: number }>,
): Wire {
  const pa = getComponentPinPositions(a)[pinA];
  const pb = getComponentPinPositions(b)[pinB];
  if (!pa || !pb) {
    throw new Error(`Missing pin ${a.label}.${pinA} or ${b.label}.${pinB}`);
  }
  const points = [pa, ...(via ?? []), pb];
  return { id, points };
}

function makeDoc(
  id: string,
  components: CircuitComponent[],
  wires: Wire[],
): CircuitDocument {
  return { id, name: id, components, wires };
}

describe('CircuitSolver MNA engine', () => {
  it("verifies Ohm's law (10 V / 1 kΩ = 10 mA)", () => {
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 10 },
    });
    const r1 = createDefaultComponent('resistor', 6, -2, {
      id: 'r1',
      label: 'R1',
      params: { resistance: 1000 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', v1, 'p', r1, 'a'),
      connectPins('w2', r1, 'b', v1, 'n', [{ x: 8, y: 2 }]),
      connectPins('w3', v1, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(makeDoc('ohms-law', [v1, r1, gnd], wires));
    const snap = solver.solveOperatingPoint();

    expect(snap.converged).toBe(true);
    expect(snap.autoGrounded).toBe(false);
    expect(snap.components.r1.voltage).toBeCloseTo(10, 3);
    expect(snap.components.r1.current).toBeCloseTo(0.01, 5);
    expect(snap.components.r1.power).toBeCloseTo(0.1, 4);
    expect(snap.components.v1.current).toBeCloseTo(0.01, 5);
    expect(snap.wires.w1.current).toBeCloseTo(0.01, 5);
    expect(snap.wires.w2.current).toBeCloseTo(0.01, 5);
  });

  it('verifies voltage divider (12 V across 1 kΩ + 1 kΩ = 6 V)', () => {
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 12 },
    });
    const r1 = createDefaultComponent('resistor', 6, -2, {
      id: 'r1',
      label: 'R1',
      params: { resistance: 1000 },
    });
    const r2 = createDefaultComponent('resistor', 8, 0, {
      id: 'r2',
      label: 'R2',
      rotation: 90,
      params: { resistance: 1000 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', v1, 'p', r1, 'a'),
      connectPins('w2', r1, 'b', r2, 'a'),
      connectPins('w3', r2, 'b', v1, 'n'),
      connectPins('w4', v1, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(makeDoc('divider', [v1, r1, r2, gnd], wires));
    const snap = solver.solveOperatingPoint();

    expect(snap.converged).toBe(true);
    const vMid = snap.pinVoltages.r2.a;
    expect(vMid).toBeCloseTo(6, 3);
    expect(snap.components.r1.current).toBeCloseTo(0.006, 5);
    expect(snap.components.r2.current).toBeCloseTo(0.006, 5);
  });

  it('verifies Kirchhoff current & voltage laws in a series-parallel DC network', () => {
    // V1 = 24 V -> R1 = 100 Ω -> node N -> (R2 = 200 Ω || R3 = 300 Ω) -> GND
    // R_par = 120 Ω, R_tot = 220 Ω, I1 = 24/220 A
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 24 },
    });
    const r1 = createDefaultComponent('resistor', 4, -2, {
      id: 'r1',
      label: 'R1',
      params: { resistance: 100 },
    });
    const r2 = createDefaultComponent('resistor', 8, 0, {
      id: 'r2',
      label: 'R2',
      rotation: 90,
      params: { resistance: 200 },
    });
    const r3 = createDefaultComponent('resistor', 12, 0, {
      id: 'r3',
      label: 'R3',
      rotation: 90,
      params: { resistance: 300 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', v1, 'p', r1, 'a'),
      connectPins('w2', r1, 'b', r2, 'a', [{ x: 8, y: -2 }]),
      connectPins('w3', r2, 'a', r3, 'a'),
      connectPins('w4', r2, 'b', v1, 'n'),
      connectPins('w5', r3, 'b', r2, 'b'),
      connectPins('w6', v1, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(makeDoc('kcl-kvl', [v1, r1, r2, r3, gnd], wires));
    const snap = solver.solveOperatingPoint();

    const i1 = snap.components.r1.current;
    const i2 = snap.components.r2.current;
    const i3 = snap.components.r3.current;
    const v1Drop = snap.components.r1.voltage;
    const v2Drop = snap.components.r2.voltage;

    expect(i1).toBeCloseTo(24 / 220, 4);
    expect(i1 - (i2 + i3)).toBeCloseTo(0, 6);
    expect(v1Drop + v2Drop).toBeCloseTo(24, 3);
  });

  it('verifies Thévenin & maximum power transfer (RL = Rth maximizes power)', () => {
    const measureLoadPower = (rLoad: number): number => {
      const v1 = createDefaultComponent('dc_voltage', 0, 0, {
        id: 'v1',
        label: 'V1',
        params: { voltage: 20 },
      });
      const rth = createDefaultComponent('resistor', 4, -2, {
        id: 'rth',
        label: 'Rth',
        params: { resistance: 100 },
      });
      const rl = createDefaultComponent('resistor', 8, 0, {
        id: 'rl',
        label: 'RL',
        rotation: 90,
        params: { resistance: rLoad },
      });
      const gnd = createDefaultComponent('ground', 0, 3, {
        id: 'gnd',
        label: 'GND',
      });
      const wires = [
        connectPins('w1', v1, 'p', rth, 'a'),
        connectPins('w2', rth, 'b', rl, 'a', [{ x: 8, y: -2 }]),
        connectPins('w3', rl, 'b', v1, 'n'),
        connectPins('w4', v1, 'n', gnd, 'gnd'),
      ];
      const solver = new CircuitSolver(
        makeDoc(`mpt-${rLoad}`, [v1, rth, rl, gnd], wires),
      );
      return solver.solveOperatingPoint().components.rl.power;
    };

    const pLow = measureLoadPower(25);
    const pMatch = measureLoadPower(100);
    const pHigh = measureLoadPower(400);

    // P_max = Vth^2 / (4 * Rth) = 400 / 400 = 1.0 W
    expect(pMatch).toBeCloseTo(1.0, 3);
    expect(pMatch).toBeGreaterThan(pLow);
    expect(pMatch).toBeGreaterThan(pHigh);
  });

  it('verifies RC step transient (5 V, 1 kΩ, 1 µF at t = τ = 1 ms -> ~3.16 V)', () => {
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 5 },
    });
    const r1 = createDefaultComponent('resistor', 4, -2, {
      id: 'r1',
      label: 'R1',
      params: { resistance: 1000 },
    });
    const c1 = createDefaultComponent('capacitor', 8, 0, {
      id: 'c1',
      label: 'C1',
      rotation: 90,
      params: { capacitance: 1e-6 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', v1, 'p', r1, 'a'),
      connectPins('w2', r1, 'b', c1, 'a', [{ x: 8, y: -2 }]),
      connectPins('w3', c1, 'b', v1, 'n'),
      connectPins('w4', v1, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(makeDoc('rc-step', [v1, r1, c1, gnd], wires));
    const dt = 1e-5; // 100 steps to reach τ = 1 ms
    const snap = solver.stepFrame(100, dt);

    const expected = 5 * (1 - Math.exp(-1)); // 3.1606 V
    expect(snap.time).toBeCloseTo(1e-3, 6);
    expect(snap.components.c1.voltage).toBeGreaterThan(expected * 0.97);
    expect(snap.components.c1.voltage).toBeLessThan(expected * 1.03);
    expect(snap.components.c1.current).toBeGreaterThan(0);

    // Reset clears capacitor voltage and time; first transient step charges from 0 V.
    solver.reset();
    const afterReset = solver.getSnapshot();
    expect(afterReset.time).toBe(0);
    const firstStep = solver.step(dt);
    expect(firstStep.components.c1.voltage).toBeGreaterThan(0.03);
    expect(firstStep.components.c1.voltage).toBeLessThan(0.08);
  });

  it('verifies RL step transient (10 V, 100 Ω, 10 mH at t = τ = 0.1 ms -> ~0.0632 A)', () => {
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 10 },
    });
    const r1 = createDefaultComponent('resistor', 4, -2, {
      id: 'r1',
      label: 'R1',
      params: { resistance: 100 },
    });
    const l1 = createDefaultComponent('inductor', 8, 0, {
      id: 'l1',
      label: 'L1',
      rotation: 90,
      params: { inductance: 0.01 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', v1, 'p', r1, 'a'),
      connectPins('w2', r1, 'b', l1, 'a', [{ x: 8, y: -2 }]),
      connectPins('w3', l1, 'b', v1, 'n'),
      connectPins('w4', v1, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(makeDoc('rl-step', [v1, r1, l1, gnd], wires));
    const dt = 1e-6; // 100 steps to reach τ = 0.1 ms
    const snap = solver.stepFrame(100, dt);

    const expected = 0.1 * (1 - Math.exp(-1)); // 0.06321 A
    expect(snap.components.l1.current).toBeGreaterThan(expected * 0.96);
    expect(snap.components.l1.current).toBeLessThan(expected * 1.04);
  });

  it('verifies series RLC resonance peaks at f0 = 1/(2π√(LC))', () => {
    // L = 1 mH, C = 1 µF -> f0 ≈ 5032.9 Hz
    const L = 1e-3;
    const C = 1e-6;
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));

    const measurePeakCurrent = (freq: number): number => {
      const vac = createDefaultComponent('ac_voltage', 0, 0, {
        id: 'vac',
        label: 'VAC',
        params: { amplitude: 10, frequency: freq, phase: 0, offset: 0, waveform: 0 },
      });
      const r1 = createDefaultComponent('resistor', 4, -2, {
        id: 'r1',
        label: 'R1',
        params: { resistance: 20 },
      });
      const l1 = createDefaultComponent('inductor', 8, -2, {
        id: 'l1',
        label: 'L1',
        params: { inductance: L },
      });
      const c1 = createDefaultComponent('capacitor', 10, 0, {
        id: 'c1',
        label: 'C1',
        rotation: 90,
        params: { capacitance: C },
      });
      const gnd = createDefaultComponent('ground', 0, 3, {
        id: 'gnd',
        label: 'GND',
      });
      const wires = [
        connectPins('w1', vac, 'p', r1, 'a'),
        connectPins('w2', r1, 'b', l1, 'a'),
        connectPins('w3', l1, 'b', c1, 'a'),
        connectPins('w4', c1, 'b', vac, 'n'),
        connectPins('w5', vac, 'n', gnd, 'gnd'),
      ];

      const solver = new CircuitSolver(
        makeDoc(`rlc-${Math.round(freq)}`, [vac, r1, l1, c1, gnd], wires),
      );
      const period = 1 / freq;
      const dt = period / 100;
      let peakI = 0;
      // Settle for 10 cycles, then measure peak during last 4 cycles.
      solver.stepFrame(1000, dt);
      for (let i = 0; i < 400; i++) {
        const s = solver.step(dt);
        peakI = Math.max(peakI, Math.abs(s.components.r1.current));
      }
      return peakI;
    };

    const iLow = measurePeakCurrent(f0 * 0.5);
    const iRes = measurePeakCurrent(f0);
    const iHigh = measurePeakCurrent(f0 * 2.0);

    expect(iRes).toBeGreaterThan(iLow * 1.5);
    expect(iRes).toBeGreaterThan(iHigh * 1.5);
  });

  it('verifies diode forward voltage drop (~0.6–0.75 V) and reverse blocking', () => {
    const buildDiodeCircuit = (voltage: number) => {
      const v1 = createDefaultComponent('dc_voltage', 0, 0, {
        id: 'v1',
        label: 'V1',
        params: { voltage },
      });
      const r1 = createDefaultComponent('resistor', 4, -2, {
        id: 'r1',
        label: 'R1',
        params: { resistance: 1000 },
      });
      const d1 = createDefaultComponent('diode', 8, 0, {
        id: 'd1',
        label: 'D1',
        rotation: 90,
      });
      const gnd = createDefaultComponent('ground', 0, 3, {
        id: 'gnd',
        label: 'GND',
      });
      const wires = [
        connectPins('w1', v1, 'p', r1, 'a'),
        connectPins('w2', r1, 'b', d1, 'a', [{ x: 8, y: -2 }]),
        connectPins('w3', d1, 'k', v1, 'n'),
        connectPins('w4', v1, 'n', gnd, 'gnd'),
      ];
      return new CircuitSolver(
        makeDoc(`diode-${voltage}`, [v1, r1, d1, gnd], wires),
      );
    };

    const fwd = buildDiodeCircuit(5).solveOperatingPoint();
    expect(fwd.converged).toBe(true);
    expect(fwd.components.d1.voltage).toBeGreaterThan(0.6);
    expect(fwd.components.d1.voltage).toBeLessThan(0.75);
    expect(fwd.components.d1.current).toBeGreaterThan(0.004);

    const rev = buildDiodeCircuit(-5).solveOperatingPoint();
    expect(rev.converged).toBe(true);
    expect(Math.abs(rev.components.d1.current)).toBeLessThan(1e-6);
  });

  it('verifies full-wave bridge rectifier produces positive DC ripple across load', () => {
    const vac = createDefaultComponent('ac_voltage', 0, 0, {
      id: 'vac',
      label: 'VAC',
      params: { amplitude: 10, frequency: 50, phase: 0, offset: 0, waveform: 0 },
    });
    const d1 = createDefaultComponent('diode', 6, -4, { id: 'd1', label: 'D1' });
    const d2 = createDefaultComponent('diode', 6, -2, { id: 'd2', label: 'D2', rotation: 180 });
    const d3 = createDefaultComponent('diode', 6, 2, { id: 'd3', label: 'D3' });
    const d4 = createDefaultComponent('diode', 6, 4, { id: 'd4', label: 'D4', rotation: 180 });
    const rl = createDefaultComponent('resistor', 12, 0, {
      id: 'rl',
      label: 'RL',
      rotation: 90,
      params: { resistance: 1000 },
    });
    const c1 = createDefaultComponent('capacitor', 15, 0, {
      id: 'c1',
      label: 'C1',
      rotation: 90,
      params: { capacitance: 1e-4 },
    });
    const gnd = createDefaultComponent('ground', 12, 6, { id: 'gnd', label: 'GND' });

    // Standard bridge nodes (clean non-overlapping routing):
    // d1 at (6,-4): a=(4,-4), k=(8,-4)
    // d2 at (6,-2) rot 180: a=(8,-2), k=(4,-2)
    // d3 at (6, 2): a=(4, 2), k=(8, 2)
    // d4 at (6, 4) rot 180: a=(8, 4), k=(4, 4)
    // AC+ (0,-2) -> d1.a (4,-4) & d2.k (4,-2)
    // AC- (0, 2) -> d3.a (4, 2) & d4.k (4, 4)
    // +DC (12,-2) -> d1.k (8,-4) & d3.k (8, 2)
    // -DC/GND (12,2) -> d2.a (8,-2) & d4.a (8, 4)
    const wires: Wire[] = [
      connectPins('w_acp_1', vac, 'p', d1, 'a', [{ x: 0, y: -4 }]),
      connectPins('w_acp_2', vac, 'p', d2, 'k'),
      connectPins('w_acn_1', vac, 'n', d3, 'a'),
      connectPins('w_acn_2', vac, 'n', d4, 'k', [{ x: 0, y: 4 }]),
      connectPins('w_pos_1', d1, 'k', rl, 'a', [{ x: 12, y: -4 }]),
      connectPins('w_pos_2', d3, 'k', rl, 'a', [{ x: 8, y: 1 }, { x: 10, y: 1 }, { x: 10, y: -2 }]),
      connectPins('w_pos_c', rl, 'a', c1, 'a'),
      connectPins('w_neg_1', d2, 'a', rl, 'b', [{ x: 9, y: -2 }, { x: 9, y: 2 }]),
      connectPins('w_neg_2', d4, 'a', rl, 'b', [{ x: 12, y: 4 }]),
      connectPins('w_neg_c', rl, 'b', c1, 'b'),
      connectPins('w_gnd', rl, 'b', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(
      makeDoc('bridge', [vac, d1, d2, d3, d4, rl, c1, gnd], wires),
    );
    const dt = 0.0005;
    let sumV = 0;
    let minV = Infinity;
    let maxV = -Infinity;
    solver.stepFrame(40, dt); // let capacitor charge over 1 cycle (20 ms)
    for (let i = 0; i < 40; i++) {
      const s = solver.step(dt);
      const v = s.components.rl.voltage;
      sumV += v;
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const avgV = sumV / 40;
    expect(minV).toBeGreaterThan(5);
    expect(avgV).toBeGreaterThan(6);
    expect(maxV).toBeLessThan(9.2); // 10 V - 2 diode drops
  });

  it('verifies zener diode clamps reverse voltage at ~Vz (5.1 V)', () => {
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 12 },
    });
    const r1 = createDefaultComponent('resistor', 4, -2, {
      id: 'r1',
      label: 'R1',
      params: { resistance: 1000 },
    });
    // Reverse bias: cathode k at top (+), anode a at bottom (GND)
    const zd = createDefaultComponent('zener', 8, 0, {
      id: 'zd',
      label: 'ZD1',
      rotation: 270,
      params: { vz: 5.1 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', v1, 'p', r1, 'a'),
      connectPins('w2', r1, 'b', zd, 'k', [{ x: 8, y: -2 }]),
      connectPins('w3', zd, 'a', v1, 'n'),
      connectPins('w4', v1, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(makeDoc('zener', [v1, r1, zd, gnd], wires));
    const snap = solver.solveOperatingPoint();
    expect(snap.converged).toBe(true);
    expect(snap.pinVoltages.zd.k).toBeGreaterThan(4.9);
    expect(snap.pinVoltages.zd.k).toBeLessThan(5.4);
  });

  it('verifies NPN BJT cutoff vs active/saturation gain', () => {
    const runNpn = (vBase: number) => {
      const vcc = createDefaultComponent('dc_voltage', 10, 0, {
        id: 'vcc',
        label: 'VCC',
        params: { voltage: 10 },
      });
      const rc = createDefaultComponent('resistor', 6, -3, {
        id: 'rc',
        label: 'RC',
        rotation: 90,
        params: { resistance: 1000 },
      });
      const q1 = createDefaultComponent('npn_bjt', 5, 2, {
        id: 'q1',
        label: 'Q1',
        params: { beta: 100 },
      });
      const vb = createDefaultComponent('dc_voltage', -4, 2, {
        id: 'vb',
        label: 'VB',
        params: { voltage: vBase },
      });
      const rb = createDefaultComponent('resistor', 0, 2, {
        id: 'rb',
        label: 'RB',
        params: { resistance: 100000 },
      });
      const gnd = createDefaultComponent('ground', 6, 6, {
        id: 'gnd',
        label: 'GND',
      });

      const wires = [
        connectPins('w1', vcc, 'p', rc, 'a', [{ x: 10, y: -5 }, { x: 6, y: -5 }]),
        connectPins('w2', rc, 'b', q1, 'c'),
        connectPins('w3', q1, 'e', gnd, 'gnd'),
        connectPins('w4', vcc, 'n', gnd, 'gnd'),
        connectPins('w5', vb, 'p', rb, 'a', [{ x: -4, y: 2 }]),
        connectPins('w6', rb, 'b', q1, 'b'),
        connectPins('w7', vb, 'n', gnd, 'gnd'),
      ];

      return new CircuitSolver(
        makeDoc(`npn-${vBase}`, [vcc, rc, q1, vb, rb, gnd], wires),
      ).solveOperatingPoint();
    };

    const cutoff = runNpn(0);
    expect(cutoff.components.q1.current).toBeLessThan(1e-6);
    expect(cutoff.pinVoltages.q1.c).toBeCloseTo(10, 2);

    // Active region: Ib ≈ (5 - 0.65) / 100k = 43.5 µA -> Ic ≈ 4.35 mA -> Vc ≈ 5.65 V
    const active = runNpn(5);
    expect(active.converged).toBe(true);
    expect(active.components.q1.current).toBeGreaterThan(0.003);
    expect(active.components.q1.current).toBeLessThan(0.006);
    expect(active.pinVoltages.q1.c).toBeGreaterThan(4);
    expect(active.pinVoltages.q1.c).toBeLessThan(7);
  });

  it('verifies inverting op-amp gain (Vout ≈ -(Rf/Rin) * Vin)', () => {
    const vin = createDefaultComponent('dc_voltage', -6, 1, {
      id: 'vin',
      label: 'VIN',
      params: { voltage: 2 },
    });
    const rin = createDefaultComponent('resistor', -2, 1, {
      id: 'rin',
      label: 'Rin',
      params: { resistance: 1000 },
    });
    const u1 = createDefaultComponent('opamp', 4, 0, {
      id: 'u1',
      label: 'U1',
      params: { gain: 100000, vRail: 15 },
    });
    const rf = createDefaultComponent('resistor', 4, -4, {
      id: 'rf',
      label: 'Rf',
      params: { resistance: 3000 },
    });
    const gnd = createDefaultComponent('ground', -6, 4, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', vin, 'p', rin, 'a', [{ x: -6, y: 1 }]),
      connectPins('w2', rin, 'b', u1, 'inn'),
      connectPins('w3', u1, 'inn', rf, 'a', [{ x: 1, y: 1 }, { x: 1, y: -4 }]),
      connectPins('w4', rf, 'b', u1, 'out', [{ x: 6, y: -4 }]),
      connectPins('w5', u1, 'inp', gnd, 'gnd', [{ x: 2, y: -3 }, { x: -8, y: -3 }, { x: -8, y: 3 }]),
      connectPins('w6', vin, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(
      makeDoc('inv-opamp', [vin, rin, u1, rf, gnd], wires),
    );
    const snap = solver.solveOperatingPoint();

    expect(snap.converged).toBe(true);
    expect(snap.pinVoltages.u1.out).toBeCloseTo(-6, 1);
  });

  it('verifies ideal transformer turns ratio (V2 / V1 ≈ ratio)', () => {
    const vac = createDefaultComponent('ac_voltage', -4, 0, {
      id: 'vac',
      label: 'VAC',
      params: { amplitude: 20, frequency: 50, phase: 0, offset: 0, waveform: 0 },
    });
    const t1 = createDefaultComponent('transformer', 2, 0, {
      id: 't1',
      label: 'T1',
      params: { ratio: 0.25 },
    });
    const rl = createDefaultComponent('resistor', 8, 0, {
      id: 'rl',
      label: 'RL',
      rotation: 90,
      params: { resistance: 100 },
    });
    const gnd = createDefaultComponent('ground', -4, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires = [
      connectPins('w1', vac, 'p', t1, 'p1'),
      connectPins('w2', vac, 'n', t1, 'p2'),
      connectPins('w3', t1, 's1', rl, 'a', [{ x: 8, y: -2 }]),
      connectPins('w4', t1, 's2', rl, 'b', [{ x: 8, y: 2 }]),
      connectPins('w5', vac, 'n', gnd, 'gnd'),
    ];

    const solver = new CircuitSolver(makeDoc('xfmr', [vac, t1, rl, gnd], wires));
    // Quarter period at 50 Hz -> 5 ms -> peak = 20 V
    const snap = solver.step(0.005);
    expect(snap.converged).toBe(true);
    const vPrim = Number(snap.components.t1.extra?.primaryVoltage);
    const vSec = Number(snap.components.t1.extra?.secondaryVoltage);
    expect(vPrim).toBeCloseTo(20, 1);
    expect(vSec).toBeCloseTo(5, 1);
    expect(vSec / vPrim).toBeCloseTo(0.25, 2);
  });

  it('verifies digital logic truth tables (NOT, AND, OR, NAND, NOR, XOR, D-FF, seven_seg)', () => {
    const testGate = (
      type: 'and_gate' | 'or_gate' | 'nand_gate' | 'nor_gate' | 'xor_gate',
      expected: (a: boolean, b: boolean) => boolean,
    ) => {
      for (const a of [0, 1]) {
        for (const b of [0, 1]) {
          const in1 = createDefaultComponent('logic_input', -4, -1, {
            id: 'in1',
            params: { state: a },
          });
          const in2 = createDefaultComponent('logic_input', -4, 1, {
            id: 'in2',
            params: { state: b },
          });
          const gate = createDefaultComponent(type, 2, 0, { id: 'g' });
          const led = createDefaultComponent('logic_led', 8, 0, { id: 'led' });
          const wires = [
            connectPins('w1', in1, 'out', gate, 'in1'),
            connectPins('w2', in2, 'out', gate, 'in2'),
            connectPins('w3', gate, 'out', led, 'in'),
          ];
          const snap = new CircuitSolver(
            makeDoc(`${type}-${a}-${b}`, [in1, in2, gate, led], wires),
          ).solveOperatingPoint();
          expect(snap.components.led.extra?.on).toBe(expected(a === 1, b === 1));
        }
      }
    };

    testGate('and_gate', (a, b) => a && b);
    testGate('or_gate', (a, b) => a || b);
    testGate('nand_gate', (a, b) => !(a && b));
    testGate('nor_gate', (a, b) => !(a || b));
    testGate('xor_gate', (a, b) => a !== b);

    // NOT gate
    for (const a of [0, 1]) {
      const in1 = createDefaultComponent('logic_input', -4, 0, {
        id: 'in1',
        params: { state: a },
      });
      const notG = createDefaultComponent('not_gate', 2, 0, { id: 'n' });
      const led = createDefaultComponent('logic_led', 8, 0, { id: 'led' });
      const wires = [
        connectPins('w1', in1, 'out', notG, 'in'),
        connectPins('w2', notG, 'out', led, 'in'),
      ];
      const snap = new CircuitSolver(
        makeDoc(`not-${a}`, [in1, notG, led], wires),
      ).solveOperatingPoint();
      expect(snap.components.led.extra?.on).toBe(a === 0);
    }

    // D flip-flop rising-edge latching
    const dIn = createDefaultComponent('logic_input', -4, -1, {
      id: 'dIn',
      params: { state: 1 },
    });
    const clkIn = createDefaultComponent('logic_input', -4, 1, {
      id: 'clkIn',
      params: { state: 0 },
    });
    const dff = createDefaultComponent('d_flipflop', 2, 0, { id: 'dff' });
    const ledQ = createDefaultComponent('logic_led', 8, -1, { id: 'ledQ' });
    const dffWires = [
      connectPins('w1', dIn, 'out', dff, 'd'),
      connectPins('w2', clkIn, 'out', dff, 'clk'),
      connectPins('w3', dff, 'q', ledQ, 'in'),
    ];
    const dffDoc = makeDoc('dff', [dIn, clkIn, dff, ledQ], dffWires);
    const dffSolver = new CircuitSolver(dffDoc);
    expect(dffSolver.step(0.01).components.ledQ.extra?.on).toBe(false);

    // Rising edge latches D = 1
    clkIn.params.state = 1;
    dffSolver.setCircuit(dffDoc);
    expect(dffSolver.step(0.01).components.ledQ.extra?.on).toBe(true);

    // Changing D while CLK remains HIGH must NOT alter Q
    dIn.params.state = 0;
    dffSolver.setCircuit(dffDoc);
    expect(dffSolver.step(0.01).components.ledQ.extra?.on).toBe(true);

    // Falling edge keeps Q = 1
    clkIn.params.state = 0;
    dffSolver.setCircuit(dffDoc);
    expect(dffSolver.step(0.01).components.ledQ.extra?.on).toBe(true);

    // Next rising edge latches D = 0
    clkIn.params.state = 1;
    dffSolver.setCircuit(dffDoc);
    expect(dffSolver.step(0.01).components.ledQ.extra?.on).toBe(false);

    // Seven-segment BCD/hex display: 1010 = 10 ('A', mask 0x77)
    const b3 = createDefaultComponent('logic_input', -4, -2, { id: 'b3', params: { state: 1 } });
    const b2 = createDefaultComponent('logic_input', -4, -1, { id: 'b2', params: { state: 0 } });
    const b1 = createDefaultComponent('logic_input', -4, 1, { id: 'b1', params: { state: 1 } });
    const b0 = createDefaultComponent('logic_input', -4, 2, { id: 'b0', params: { state: 0 } });
    const seg = createDefaultComponent('seven_seg', 2, 0, { id: 'seg' });
    const segSnap = new CircuitSolver(
      makeDoc('seg', [b3, b2, b1, b0, seg], [
        connectPins('w3', b3, 'out', seg, 'b3'),
        connectPins('w2', b2, 'out', seg, 'b2'),
        connectPins('w1', b1, 'out', seg, 'b1'),
        connectPins('w0', b0, 'out', seg, 'b0'),
      ]),
    ).solveOperatingPoint();
    expect(segSnap.components.seg.extra?.digit).toBe(10);
    expect(segSnap.components.seg.extra?.hex).toBe('A');
    expect(segSnap.components.seg.extra?.segmentMask).toBe(0x77);
  });

  it('splits collinear wire T-junctions and conserves current', () => {
    // Long top rail from (0, -2) to (10, -2); resistors tap at interior points (4, -2) and (10, -2).
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 10 },
    });
    const r1 = createDefaultComponent('resistor', 4, 0, {
      id: 'r1',
      label: 'R1',
      rotation: 90,
      params: { resistance: 1000 },
    });
    const r2 = createDefaultComponent('resistor', 10, 0, {
      id: 'r2',
      label: 'R2',
      rotation: 90,
      params: { resistance: 1000 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, {
      id: 'gnd',
      label: 'GND',
    });

    const wires: Wire[] = [
      // Single continuous horizontal wire spanning past r1.a at (4, -2)
      { id: 'w_top', points: [{ x: 0, y: -2 }, { x: 10, y: -2 }] },
      { id: 'w_bot', points: [{ x: 10, y: 2 }, { x: 0, y: 2 }] },
      connectPins('w_gnd', v1, 'n', gnd, 'gnd'),
    ];

    const snap = new CircuitSolver(
      makeDoc('t-junction', [v1, r1, r2, gnd], wires),
    ).solveOperatingPoint();

    expect(snap.converged).toBe(true);
    expect(snap.components.r1.current).toBeCloseTo(0.01, 4);
    expect(snap.components.r2.current).toBeCloseTo(0.01, 4);
    expect(snap.components.v1.current).toBeCloseTo(0.02, 4);
    // Top rail carries 20 mA before T-junction and 10 mA after (mean 15 mA).
    expect(snap.wires.w_top.current).toBeCloseTo(0.015, 4);
  });

  it('handles floating, open, groundless, and shorted circuits without NaN', () => {
    // 1. Groundless circuit auto-grounds negative pin of first source.
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      label: 'V1',
      params: { voltage: 9 },
    });
    const r1 = createDefaultComponent('resistor', 4, 0, {
      id: 'r1',
      label: 'R1',
      rotation: 90,
      params: { resistance: 1000 },
    });
    const groundless = new CircuitSolver(
      makeDoc('no-gnd', [v1, r1], [
        connectPins('w1', v1, 'p', r1, 'a', [{ x: 4, y: -2 }]),
        connectPins('w2', r1, 'b', v1, 'n'),
      ]),
    ).solveOperatingPoint();

    expect(groundless.autoGrounded).toBe(true);
    expect(groundless.warnings.length).toBeGreaterThan(0);
    expect(groundless.components.r1.voltage).toBeCloseTo(9, 3);
    expect(Number.isFinite(groundless.components.r1.current)).toBe(true);

    // 2. Floating unconnected resistor + open circuit.
    const rFloat = createDefaultComponent('resistor', 20, 20, { id: 'rf' });
    const floating = new CircuitSolver(
      makeDoc('floating', [v1, rFloat], []),
    ).solveOperatingPoint();
    expect(Number.isFinite(floating.components.rf.voltage)).toBe(true);
    expect(Number.isFinite(floating.components.rf.current)).toBe(true);
    expect(Number.isFinite(floating.components.v1.current)).toBe(true);

    // 3. Direct short circuit across voltage source stays finite.
    const shorted = new CircuitSolver(
      makeDoc('short', [v1], [connectPins('ws', v1, 'p', v1, 'n', [{ x: 3, y: -2 }, { x: 3, y: 2 }])]),
    ).solveOperatingPoint();
    expect(Number.isFinite(shorted.components.v1.current)).toBe(true);
    expect(shorted.components.v1.current).toBeGreaterThan(1000);
  });

  it('verifies fuse blowing, relay switching, and LED brightness extras', () => {
    // Fuse rated 0.1 A on 10 V / 10 Ω (1 A) blows after first step.
    const v1 = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'v1',
      params: { voltage: 10 },
    });
    const f1 = createDefaultComponent('fuse', 4, -2, {
      id: 'f1',
      params: { ratedCurrent: 0.1 },
    });
    const r1 = createDefaultComponent('resistor', 8, 0, {
      id: 'r1',
      rotation: 90,
      params: { resistance: 10 },
    });
    const gnd = createDefaultComponent('ground', 0, 3, { id: 'gnd' });
    const fuseSolver = new CircuitSolver(
      makeDoc('fuse-test', [v1, f1, r1, gnd], [
        connectPins('w1', v1, 'p', f1, 'a'),
        connectPins('w2', f1, 'b', r1, 'a', [{ x: 8, y: -2 }]),
        connectPins('w3', r1, 'b', v1, 'n'),
        connectPins('w4', v1, 'n', gnd, 'gnd'),
      ]),
    );
    const s1 = fuseSolver.step(0.01);
    expect(s1.components.f1.extra?.blown).toBe(true);
    expect(Math.abs(s1.components.f1.current)).toBeLessThan(1e-5);
    fuseSolver.reset();
    expect(fuseSolver.getSnapshot().components.f1.extra?.blown).toBe(false);

    // Relay energizes coil and switches COM to NO.
    const vCoil = createDefaultComponent('dc_voltage', -4, 0, {
      id: 'vCoil',
      params: { voltage: 5 },
    });
    const k1 = createDefaultComponent('relay', 2, 0, {
      id: 'k1',
      params: { coilResistance: 100, pullInCurrent: 0.03 },
    });
    const vLoad = createDefaultComponent('dc_voltage', 12, 0, {
      id: 'vLoad',
      params: { voltage: 12 },
    });
    const rLoad = createDefaultComponent('resistor', 8, -2, {
      id: 'rLoad',
      params: { resistance: 100 },
    });
    const relaySolver = new CircuitSolver(
      makeDoc('relay-test', [vCoil, k1, vLoad, rLoad], [
        connectPins('wc1', vCoil, 'p', k1, 'c1'),
        connectPins('wc2', vCoil, 'n', k1, 'c2'),
        connectPins('wl1', vLoad, 'p', rLoad, 'b'),
        connectPins('wl2', rLoad, 'a', k1, 'no'),
        connectPins('wl3', k1, 'com', vLoad, 'n'),
      ]),
    );
    const rSnap = relaySolver.step(0.01);
    expect(rSnap.components.k1.extra?.energized).toBe(true);
    expect(Math.abs(rSnap.components.rLoad.current)).toBeCloseTo(0.12, 2);

    // LED forward voltage & brightness
    const vLed = createDefaultComponent('dc_voltage', 0, 0, {
      id: 'vLed',
      params: { voltage: 5 },
    });
    const rLim = createDefaultComponent('resistor', 4, -2, {
      id: 'rLim',
      params: { resistance: 220 },
    });
    const led1 = createDefaultComponent('led', 8, 0, {
      id: 'led1',
      rotation: 90,
      params: { color: 0 },
    });
    const ledSnap = new CircuitSolver(
      makeDoc('led-test', [vLed, rLim, led1], [
        connectPins('w1', vLed, 'p', rLim, 'a'),
        connectPins('w2', rLim, 'b', led1, 'a', [{ x: 8, y: -2 }]),
        connectPins('w3', led1, 'k', vLed, 'n'),
      ]),
    ).solveOperatingPoint();
    expect(ledSnap.components.led1.voltage).toBeGreaterThan(1.6);
    expect(ledSnap.components.led1.voltage).toBeLessThan(2.3);
    expect(Number(ledSnap.components.led1.extra?.brightness)).toBeGreaterThan(0.5);
  });
});
