/**
 * Modified Nodal Analysis (MNA) transient and DC operating-point circuit solver.
 *
 * Conventions:
 * - Passive components (R, C, L, lamp, fuse, switches, meters, diodes, LEDs, zener):
 *   voltage = V(a) - V(b) (or V(a) - V(k)), current flows a -> b (or a -> k),
 *   power = voltage * current (positive = absorbed), pinCurrents = positive entering pin.
 * - Sources (dc_voltage, ac_voltage, dc_current):
 *   voltage = V(p) - V(n), current = current delivered outward at pin p,
 *   power = voltage * current (positive = delivered), pinCurrents = { p: -I, n: +I }.
 * - Comparator outputs +vRail when V(inp) > V(inn), else 0 V (single-supply).
 * - Digital logic uses 2.5 V threshold, 0 V / 5 V output swing through 50 Ω.
 */

import { solveLinearSystem } from './matrix';
import {
  type CompiledComponent,
  type CompiledNetlist,
  compileNetlist,
  G_MIN,
  G_WIRE,
} from './netlist';
import type {
  CircuitDocument,
  ComponentSimState,
  SimulationSnapshot,
  WireSimState,
} from './types';

const VT = 0.02585; // Thermal voltage at ~300 K (V)
const V_SOURCE_REG = 1e-4; // Series regularization Ω on voltage sources
const R_OPAMP_IN = 1e7;
const R_OPAMP_OUT = 10;
const R_DIGITAL_IN = 1e6;
const R_DIGITAL_OUT = 50;
const DIGITAL_THRESHOLD = 2.5;
const DIGITAL_HIGH = 5;
const MAX_NR_ITERATIONS = 40;
const NR_TOL = 1e-6;
const MAX_PN_STEP = 0.15;
const PN_LIM_THRESHOLD = 0.4;
const MAX_DIODE_CURRENT = 10; // Smooth linearization threshold to prevent exp() overflow
const R_INDUCTOR_CU = 1e-3;
const G_CAP_BLEED = 1e-9;
const R_XFMR_WINDING = 1e-3;

const SEVEN_SEG_MASKS = [
  0x3f, // 0
  0x06, // 1
  0x5b, // 2
  0x4f, // 3
  0x66, // 4
  0x6d, // 5
  0x7d, // 6
  0x07, // 7
  0x7f, // 8
  0x6f, // 9
  0x77, // A
  0x7c, // b
  0x39, // C
  0x5e, // d
  0x79, // E
  0x71, // F
];

interface DffState {
  q: boolean;
  prevClk: number;
}

interface AuxBranchMeta {
  kind: 'voltage_source' | 'transformer';
  compId: string;
  rowIndex: number;
}

interface DiodeEval {
  current: number;
  conductance: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * SPICE-style pnjlim voltage-step limiter for PN junctions.
 * Logarithmically damps large upward jumps into forward conduction while
 * allowing immediate downward steps out of conduction.
 */
function limitPnVoltage(
  vNew: number,
  vOld: number,
  nVt: number = VT,
  vCrit: number = PN_LIM_THRESHOLD,
): number {
  if (!Number.isFinite(vNew)) {
    return vOld;
  }
  if (vNew > vCrit && Math.abs(vNew - vOld) > 2 * nVt) {
    if (vOld > 0) {
      const arg = 1 + (vNew - vOld) / nVt;
      if (arg > 0) {
        return Math.min(vOld + nVt * Math.log(arg), vNew);
      }
      return vCrit;
    }
    return nVt * Math.log(Math.max(1e-6, vNew / nVt));
  }
  if (vNew < -100) {
    return -100;
  }
  return vNew;
}

/**
 * Computes the SPICE critical junction voltage vCrit where curvature is steepest.
 */
function diodeVCrit(is: number, n: number): number {
  const nVt = n * VT;
  return nVt * Math.log(nVt / (Math.SQRT2 * Math.max(1e-30, is)));
}

/**
 * Evaluates a Shockley diode with smooth linear continuation above MAX_DIODE_CURRENT
 * so exp() never overflows even for low-Is LEDs (e.g. Is = 1e-22).
 */
function evalShockley(v: number, is: number, n: number): DiodeEval {
  const nVt = n * VT;
  const uMax = Math.min(80, Math.log(MAX_DIODE_CURRENT / Math.max(1e-30, is)));
  const u = v / nVt;
  if (u <= uMax) {
    const expU = u < -60 ? 0 : Math.exp(u);
    const current = is * (expU - 1);
    const conductance = (is / nVt) * expU;
    return { current, conductance };
  }
  const expMax = Math.exp(uMax);
  const gMax = (is / nVt) * expMax;
  const iMax = is * (expMax - 1);
  const vMax = uMax * nVt;
  return {
    current: iMax + gMax * (v - vMax),
    conductance: gMax,
  };
}

/**
 * Evaluates a periodic waveform in [-1, 1] for ac_voltage.
 * waveform: 0=Sine, 1=Square, 2=Triangle, 3=Sawtooth.
 */
function evalWaveform(
  t: number,
  frequency: number,
  phaseDeg: number,
  waveform: number,
): number {
  const arg = 2 * Math.PI * frequency * t + (phaseDeg * Math.PI) / 180;
  const u = (((arg / (2 * Math.PI)) % 1) + 1) % 1;
  switch (Math.round(waveform)) {
    case 1:
      return u < 0.5 ? 1 : -1;
    case 2:
      return u < 0.25 ? 4 * u : u < 0.75 ? 2 - 4 * u : 4 * u - 4;
    case 3:
      return 2 * u - 1;
    default:
      return Math.sin(arg);
  }
}

function getLedModelParams(color: number): { is: number; n: number } {
  switch (Math.round(color)) {
    case 0: // Red (~1.85-1.95 V)
      return { is: 1e-20, n: 1.8 };
    case 1: // Green (~2.0-2.15 V)
      return { is: 1e-22, n: 1.8 };
    case 2: // Blue (~2.7-2.9 V)
      return { is: 1e-28, n: 1.8 };
    case 3: // Yellow (~1.95-2.05 V)
    case 4: // Amber
      return { is: 1e-21, n: 1.8 };
    default:
      return { is: 1e-22, n: 1.8 };
  }
}

function safeParam(
  params: Record<string, number>,
  key: string,
  fallback: number,
): number {
  const v = params[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function isCombinationalGate(type: string): boolean {
  return (
    type === 'not_gate' ||
    type === 'and_gate' ||
    type === 'or_gate' ||
    type === 'nand_gate' ||
    type === 'nor_gate' ||
    type === 'xor_gate'
  );
}

function evalGate(type: string, a: boolean, b: boolean): boolean {
  switch (type) {
    case 'not_gate':
      return !a;
    case 'and_gate':
      return a && b;
    case 'or_gate':
      return a || b;
    case 'nand_gate':
      return !(a && b);
    case 'nor_gate':
      return !(a || b);
    case 'xor_gate':
      return a !== b;
    default:
      return false;
  }
}

export class CircuitSolver {
  private doc: CircuitDocument = {
    id: 'empty',
    name: 'Empty',
    components: [],
    wires: [],
  };
  private netlist: CompiledNetlist = compileNetlist(this.doc);
  private simTime = 0;

  // Persistent component states (cleared on reset or document id change).
  private capVoltages = new Map<string, number>();
  private indCurrents = new Map<string, number>();
  private fuseBlown = new Map<string, boolean>();
  private relayEnergized = new Map<string, boolean>();
  private dffStates = new Map<string, DffState>();
  private gateOutputs = new Map<string, boolean>();
  private lastSolution: number[] = [];
  private snapshot: SimulationSnapshot;

  constructor(initialDoc?: CircuitDocument) {
    this.snapshot = this.buildEmptySnapshot();
    if (initialDoc) {
      this.setCircuit(initialDoc);
    }
  }

  /**
   * Loads or updates the active circuit document.
   * Preserves reactive/latching state when updating the same doc.id live
   * (e.g., turning a potentiometer knob while running); clears state when
   * loading a different doc.id.
   */
  public setCircuit(doc: CircuitDocument): void {
    const isNewDoc = doc.id !== this.doc.id;
    this.doc = doc;
    this.netlist = compileNetlist(doc);

    if (isNewDoc) {
      this.clearState();
    } else {
      // Drop state entries for deleted components.
      const activeIds = new Set(doc.components.map((c) => c.id));
      for (const id of this.capVoltages.keys()) {
        if (!activeIds.has(id)) {
          this.capVoltages.delete(id);
          this.lastCapCurrents.delete(id);
        }
      }
      for (const id of this.indCurrents.keys()) {
        if (!activeIds.has(id)) this.indCurrents.delete(id);
      }
      for (const id of this.fuseBlown.keys()) {
        if (!activeIds.has(id)) this.fuseBlown.delete(id);
      }
      for (const id of this.relayEnergized.keys()) {
        if (!activeIds.has(id)) this.relayEnergized.delete(id);
      }
      for (const id of this.dffStates.keys()) {
        if (!activeIds.has(id)) this.dffStates.delete(id);
      }
      for (const id of this.gateOutputs.keys()) {
        if (!activeIds.has(id)) this.gateOutputs.delete(id);
      }
      this.lastSolution = [];
    }

    this.snapshot = this.solveInternal(0, true, false);
  }

  /**
   * Resets simulation time, reactive states, blown fuses, relays, and flip-flops,
   * then solves the fresh DC operating point at t = 0.
   */
  public reset(): void {
    this.clearState();
    this.snapshot = this.solveInternal(0, true, false);
  }

  /**
   * Solves the DC operating point at the current simulation time without
   * advancing time or latching reactive history.
   */
  public solveOperatingPoint(): SimulationSnapshot {
    this.snapshot = this.solveInternal(0, true, false);
    return this.snapshot;
  }

  /**
   * Advances simulation time by dt seconds using Backward Euler integration
   * and damped Newton-Raphson nonlinear iteration.
   */
  public step(dt: number): SimulationSnapshot {
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 1e-4;
    this.simTime += safeDt;
    this.snapshot = this.solveInternal(safeDt, false, true);
    return this.snapshot;
  }

  /**
   * Advances the simulation by multiple substeps of duration dt each.
   */
  public stepFrame(substeps: number, dt: number): SimulationSnapshot {
    const count = Math.max(1, Math.round(Number.isFinite(substeps) ? substeps : 1));
    const safeDt = Number.isFinite(dt) && dt > 0 ? dt : 1e-4;
    for (let i = 0; i < count; i++) {
      this.step(safeDt);
    }
    return this.snapshot;
  }

  /**
   * Returns the latest computed SimulationSnapshot.
   */
  public getSnapshot(): SimulationSnapshot {
    return this.snapshot;
  }

  private clearState(): void {
    this.simTime = 0;
    this.capVoltages.clear();
    this.lastCapCurrents.clear();
    this.indCurrents.clear();
    this.fuseBlown.clear();
    this.relayEnergized.clear();
    this.dffStates.clear();
    this.gateOutputs.clear();
    this.lastSolution = [];
  }

  private buildEmptySnapshot(): SimulationSnapshot {
    return {
      time: 0,
      converged: true,
      iterations: 0,
      autoGrounded: false,
      warnings: [],
      nodeVoltages: {},
      pinVoltages: {},
      components: {},
      wires: {},
    };
  }

  private getSourceVoltage(cc: CompiledComponent, t: number): number {
    const { type, params } = cc.comp;
    if (type === 'dc_voltage') {
      return safeParam(params, 'voltage', 10);
    }
    if (type === 'ac_voltage') {
      const amp = safeParam(params, 'amplitude', 10);
      const freq = Math.max(0, safeParam(params, 'frequency', 50));
      const phase = safeParam(params, 'phase', 0);
      const offset = safeParam(params, 'offset', 0);
      const waveform = safeParam(params, 'waveform', 0);
      return offset + amp * evalWaveform(t, freq, phase, waveform);
    }
    return 0;
  }

  private getClockVoltage(cc: CompiledComponent, t: number): number {
    const freq = Math.max(0, safeParam(cc.comp.params, 'frequency', 1));
    const highV = safeParam(cc.comp.params, 'voltage', 5);
    const duty = clamp(safeParam(cc.comp.params, 'duty', 50), 0, 100) / 100;
    const u = (((freq * t) % 1) + 1) % 1;
    return u < duty ? highV : 0;
  }

  private solveInternal(
    dt: number,
    isDcOp: boolean,
    commitState: boolean,
  ): SimulationSnapshot {
    const net = this.netlist;
    const warnings = [...net.warnings];

    if (net.nodeCount === 0 && net.components.length === 0) {
      return {
        time: this.simTime,
        converged: true,
        iterations: 0,
        autoGrounded: net.autoGrounded,
        warnings,
        nodeVoltages: {},
        pinVoltages: {},
        components: {},
        wires: {},
      };
    }

    // Build auxiliary branch rows for voltage sources and transformers.
    const auxBranches: AuxBranchMeta[] = [];
    const compAuxRow = new Map<string, number>();

    for (const cc of net.components) {
      const t = cc.comp.type;
      if (t === 'dc_voltage' || t === 'ac_voltage') {
        const rowIndex = net.nodeCount + auxBranches.length;
        auxBranches.push({ kind: 'voltage_source', compId: cc.comp.id, rowIndex });
        compAuxRow.set(cc.comp.id, rowIndex);
      } else if (t === 'transformer') {
        const rowIndex = net.nodeCount + auxBranches.length;
        auxBranches.push({ kind: 'transformer', compId: cc.comp.id, rowIndex });
        compAuxRow.set(cc.comp.id, rowIndex);
      }
    }

    const matSize = net.nodeCount + auxBranches.length;
    if (matSize === 0) {
      return this.buildSnapshotFromSolution(
        [],
        compAuxRow,
        dt,
        isDcOp,
        true,
        0,
        warnings,
      );
    }

    // Detect whether the circuit has nonlinear or iterative devices.
    let hasNonlinear = false;
    let hasGates = false;
    for (const cc of net.components) {
      const t = cc.comp.type;
      if (
        t === 'diode' ||
        t === 'led' ||
        t === 'zener' ||
        t === 'npn_bjt' ||
        t === 'pnp_bjt' ||
        t === 'nmos' ||
        t === 'pmos' ||
        t === 'opamp' ||
        t === 'comparator'
      ) {
        hasNonlinear = true;
      } else if (isCombinationalGate(t)) {
        hasGates = true;
      }
    }

    // Warm-start from previous solution if dimensions match.
    let xPrev: number[] =
      this.lastSolution.length === matSize
        ? this.lastSolution.slice()
        : new Array<number>(matSize).fill(0);

    // Track pnjlim-limited junction voltages across NR iterations.
    const pnCache = new Map<string, number>();

    const getV = (vec: number[], node: number): number =>
      node <= 0 || node > net.nodeCount ? 0 : vec[node - 1];

    // Helper: stamp conductance g between nodeA and nodeB.
    const stampG = (A: number[][], a: number, b: number, g: number): void => {
      if (!Number.isFinite(g) || g === 0) return;
      if (a > 0) {
        const ia = a - 1;
        A[ia][ia] += g;
        if (b > 0) {
          const ib = b - 1;
          A[ia][ib] -= g;
          A[ib][ia] -= g;
          A[ib][ib] += g;
        }
      } else if (b > 0) {
        const ib = b - 1;
        A[ib][ib] += g;
      }
    };

    // Helper: add matrix entry at 1-based node indices (0 ignored).
    const addA = (A: number[][], rowNode: number, colNode: number, val: number): void => {
      if (rowNode > 0 && colNode > 0 && val !== 0) {
        A[rowNode - 1][colNode - 1] += val;
      }
    };

    // Helper: inject current iVal from nodeFrom -> nodeTo (i.e. into nodeTo, out of nodeFrom).
    const addI = (b: number[], nodeFrom: number, nodeTo: number, iVal: number): void => {
      if (!Number.isFinite(iVal) || iVal === 0) return;
      if (nodeFrom > 0) b[nodeFrom - 1] -= iVal;
      if (nodeTo > 0) b[nodeTo - 1] += iVal;
    };

    const solveOnce = (
      xCurr: number[],
      applyPnLim: boolean,
    ): { xNext: number[] | null; maxDelta: number; pnLimited: boolean } => {
      let pnLimited = false;
      const A: number[][] = new Array(matSize);
      for (let i = 0; i < matSize; i++) {
        A[i] = new Array<number>(matSize).fill(0);
      }
      const b = new Array<number>(matSize).fill(0);

      // Global tiny shunt to ground on every non-ground node prevents floating NaNs.
      for (let n = 1; n <= net.nodeCount; n++) {
        A[n - 1][n - 1] += G_MIN;
      }

      // Stamp wire sub-segments with tiny series resistance R_WIRE = 1e-4 Ω.
      for (const seg of net.wireSubSegments) {
        stampG(A, seg.startNode, seg.endNode, G_WIRE);
      }

      // Stamp every component.
      for (const cc of net.components) {
        const { id, type, params } = cc.comp;
        const p = cc.pinNodes;

        switch (type) {
          case 'ground':
            break;

          case 'dc_voltage':
          case 'ac_voltage': {
            const np = p.p ?? 0;
            const nn = p.n ?? 0;
            const k = compAuxRow.get(id)!;
            const eVal = this.getSourceVoltage(cc, this.simTime);
            // Branch variable I_del = current delivered out of pin p into external circuit.
            // KCL at p: -I_del; KCL at n: +I_del.
            // KVL: V(p) - V(n) + R_reg * I_del = E.
            if (np > 0) {
              A[np - 1][k] -= 1;
              A[k][np - 1] += 1;
            }
            if (nn > 0) {
              A[nn - 1][k] += 1;
              A[k][nn - 1] -= 1;
            }
            A[k][k] += V_SOURCE_REG;
            b[k] += eVal;
            break;
          }

          case 'dc_current': {
            const np = p.p ?? 0;
            const nn = p.n ?? 0;
            const iVal = safeParam(params, 'current', 0.01);
            // Source pushes current from n -> p internally (outward at p).
            addI(b, nn, np, iVal);
            break;
          }

          case 'clock': {
            const nOut = p.out ?? 0;
            const vTarget = this.getClockVoltage(cc, this.simTime);
            const gOut = 1 / R_DIGITAL_OUT;
            stampG(A, nOut, 0, gOut);
            addI(b, 0, nOut, vTarget * gOut);
            break;
          }

          case 'resistor': {
            const r = Math.max(1e-6, safeParam(params, 'resistance', 1000));
            stampG(A, p.a ?? 0, p.b ?? 0, 1 / r);
            break;
          }

          case 'potentiometer': {
            const rTotal = Math.max(2, safeParam(params, 'resistance', 10000));
            const wiper = clamp(safeParam(params, 'wiper', 0.5), 0, 1);
            const rAw = Math.max(1, rTotal * wiper);
            const rWb = Math.max(1, rTotal * (1 - wiper));
            stampG(A, p.a ?? 0, p.wiper ?? 0, 1 / rAw);
            stampG(A, p.wiper ?? 0, p.b ?? 0, 1 / rWb);
            break;
          }

          case 'capacitor': {
            const na = p.a ?? 0;
            const nb = p.b ?? 0;
            stampG(A, na, nb, G_CAP_BLEED);
            if (!isDcOp && dt > 0) {
              const cVal = Math.max(1e-15, safeParam(params, 'capacitance', 1e-5));
              const gEq = cVal / dt;
              const vPrev = this.capVoltages.get(id) ?? 0;
              const iEq = gEq * vPrev;
              stampG(A, na, nb, gEq);
              // i = gEq*(Va - Vb) - gEq*vPrev => inject iEq from b to a.
              addI(b, nb, na, iEq);
            }
            break;
          }

          case 'inductor': {
            const na = p.a ?? 0;
            const nb = p.b ?? 0;
            if (isDcOp || dt <= 0) {
              stampG(A, na, nb, 1 / R_INDUCTOR_CU);
            } else {
              const lVal = Math.max(1e-12, safeParam(params, 'inductance', 0.01));
              const lOverDt = lVal / dt;
              const gEq = 1 / (R_INDUCTOR_CU + lOverDt);
              const iPrev = this.indCurrents.get(id) ?? 0;
              const iHist = gEq * lOverDt * iPrev;
              stampG(A, na, nb, gEq);
              // i = gEq*(Va - Vb) + iHist flowing a -> b => inject iHist from a to b.
              addI(b, na, nb, iHist);
            }
            break;
          }

          case 'lamp': {
            const r = Math.max(1e-3, safeParam(params, 'resistance', 100));
            stampG(A, p.a ?? 0, p.b ?? 0, 1 / r);
            break;
          }

          case 'fuse': {
            const blown = this.fuseBlown.get(id) ?? false;
            const r = blown ? 1e9 : 0.05;
            stampG(A, p.a ?? 0, p.b ?? 0, 1 / r);
            break;
          }

          case 'spst_switch': {
            const closed = safeParam(params, 'closed', 1) >= 0.5;
            const r = closed ? 1e-3 : 1e9;
            stampG(A, p.a ?? 0, p.b ?? 0, 1 / r);
            break;
          }

          case 'spdt_switch': {
            const isNo = safeParam(params, 'position', 0) >= 0.5;
            stampG(A, p.com ?? 0, p.no ?? 0, 1 / (isNo ? 1e-3 : 1e9));
            stampG(A, p.com ?? 0, p.nc ?? 0, 1 / (isNo ? 1e9 : 1e-3));
            break;
          }

          case 'voltmeter': {
            stampG(A, p.a ?? 0, p.b ?? 0, 1e-7);
            break;
          }

          case 'ammeter': {
            stampG(A, p.a ?? 0, p.b ?? 0, 1e3);
            break;
          }

          case 'diode':
          case 'led': {
            const na = p.a ?? 0;
            const nk = p.k ?? 0;
            const model =
              type === 'diode'
                ? { is: 1e-12, n: 1.2 }
                : getLedModelParams(safeParam(params, 'color', 0));
            const nVt = model.n * VT;
            const vCrit = diodeVCrit(model.is, model.n);
            const vRaw = getV(xCurr, na) - getV(xCurr, nk);
            const vOld = pnCache.get(id) ?? vRaw;
            const v0 = applyPnLim ? limitPnVoltage(vRaw, vOld, nVt, vCrit) : vRaw;
            if (Math.abs(v0 - vRaw) > NR_TOL) {
              pnLimited = true;
            }
            pnCache.set(id, v0);

            const ev = evalShockley(v0, model.is, model.n);
            const g = ev.conductance + G_MIN;
            const iEq = ev.current - ev.conductance * v0;
            stampG(A, na, nk, g);
            // i = g*v + iEq (flowing a -> k) => inject iEq from a to k.
            addI(b, na, nk, iEq);
            break;
          }

          case 'zener': {
            const na = p.a ?? 0;
            const nk = p.k ?? 0;
            const vz = Math.max(0.5, safeParam(params, 'vz', 5.1));
            const ibv = 1e-3;
            const nz = 1.5;
            const nzVt = nz * VT;
            const vRaw = getV(xCurr, na) - getV(xCurr, nk);
            const vOld = pnCache.get(id) ?? vRaw;
            let v0 = vRaw;
            if (applyPnLim) {
              if (vRaw > 0) {
                v0 = limitPnVoltage(vRaw, vOld, 1.2 * VT, diodeVCrit(1e-12, 1.2));
              } else {
                // Apply pnjlim symmetrically to the reverse breakdown junction (vka - vz)
                const vkaNew = -vRaw;
                const vkaOld = -vOld;
                const vkaLim =
                  vz + limitPnVoltage(vkaNew - vz, vkaOld - vz, nzVt, 0);
                v0 = -vkaLim;
              }
            }
            if (Math.abs(v0 - vRaw) > NR_TOL) {
              pnLimited = true;
            }
            pnCache.set(id, v0);

            // Forward Shockley diode (a -> k)
            const fwd = evalShockley(v0, 1e-12, 1.2);
            // Reverse Zener knee (k -> a when vka approaches vz)
            const vka = -v0;
            const uRev = (vka - vz) / nzVt;
            const uRevMax = Math.min(80, Math.log(MAX_DIODE_CURRENT / ibv));
            let iRev: number;
            let gRev: number;
            if (uRev <= uRevMax) {
              const expR = uRev < -60 ? 0 : Math.exp(uRev);
              iRev = ibv * expR;
              gRev = (ibv / nzVt) * expR;
            } else {
              const expMax = Math.exp(uRevMax);
              const iMax = ibv * expMax;
              gRev = (ibv / nzVt) * expMax;
              const vRevMax = vz + uRevMax * nzVt;
              iRev = iMax + gRev * (vka - vRevMax);
            }

            const iTot = fwd.current - iRev;
            const gTot = fwd.conductance + gRev + G_MIN;
            const iEq = iTot - (fwd.conductance + gRev) * v0;
            stampG(A, na, nk, gTot);
            addI(b, na, nk, iEq);
            break;
          }

          case 'npn_bjt': {
            const nb = p.b ?? 0;
            const nc = p.c ?? 0;
            const ne = p.e ?? 0;
            const beta = Math.max(1, safeParam(params, 'beta', 100));
            const alphaF = beta / (beta + 1);
            const alphaR = 0.5;
            const is = 1e-14;
            const vCrit = diodeVCrit(is, 1.0);

            const vb = getV(xCurr, nb);
            const vc = getV(xCurr, nc);
            const ve = getV(xCurr, ne);

            const vbeRaw = vb - ve;
            const vbcRaw = vb - vc;
            const vbeKey = `${id}:be`;
            const vbcKey = `${id}:bc`;
            const vbe = applyPnLim
              ? limitPnVoltage(vbeRaw, pnCache.get(vbeKey) ?? vbeRaw, VT, vCrit)
              : vbeRaw;
            const vbc = applyPnLim
              ? limitPnVoltage(vbcRaw, pnCache.get(vbcKey) ?? vbcRaw, VT, vCrit)
              : vbcRaw;
            if (Math.abs(vbe - vbeRaw) > NR_TOL || Math.abs(vbc - vbcRaw) > NR_TOL) {
              pnLimited = true;
            }
            pnCache.set(vbeKey, vbe);
            pnCache.set(vbcKey, vbc);

            const evF = evalShockley(vbe, is, 1.0);
            const evR = evalShockley(vbc, is, 1.0);
            const gF = evF.conductance;
            const gR = evR.conductance;

            // Jacobian entries dI_row / dV_col
            const jcC = gR;
            const jcB = alphaF * gF - gR;
            const jcE = -alphaF * gF;

            const jbC = -(1 - alphaR) * gR;
            const jbB = (1 - alphaF) * gF + (1 - alphaR) * gR;
            const jbE = -(1 - alphaF) * gF;

            const jeC = -alphaR * gR;
            const jeB = -gF + alphaR * gR;
            const jeE = gF;

            addA(A, nc, nc, jcC);
            addA(A, nc, nb, jcB);
            addA(A, nc, ne, jcE);
            addA(A, nb, nc, jbC);
            addA(A, nb, nb, jbB);
            addA(A, nb, ne, jbE);
            addA(A, ne, nc, jeC);
            addA(A, ne, nb, jeB);
            addA(A, ne, ne, jeE);

            // Prevent singular floating junctions.
            stampG(A, nc, ne, G_MIN);
            stampG(A, nb, ne, G_MIN);

            // Exact Norton offsets linearized around the clamped junction voltages (vbe, vbc).
            const iFeq = evF.current - gF * vbe;
            const iReq = evR.current - gR * vbc;
            const iCeq = alphaF * iFeq - iReq;
            const iBeq = (1 - alphaF) * iFeq + (1 - alphaR) * iReq;
            const iEeq = -iFeq + alphaR * iReq;
            if (nc > 0) b[nc - 1] -= iCeq;
            if (nb > 0) b[nb - 1] -= iBeq;
            if (ne > 0) b[ne - 1] -= iEeq;
            break;
          }

          case 'pnp_bjt': {
            const nb = p.b ?? 0;
            const nc = p.c ?? 0;
            const ne = p.e ?? 0;
            const beta = Math.max(1, safeParam(params, 'beta', 100));
            const alphaF = beta / (beta + 1);
            const alphaR = 0.5;
            const is = 1e-14;
            const vCrit = diodeVCrit(is, 1.0);

            const vb = getV(xCurr, nb);
            const vc = getV(xCurr, nc);
            const ve = getV(xCurr, ne);

            const vebRaw = ve - vb;
            const vcbRaw = vc - vb;
            const vebKey = `${id}:eb`;
            const vcbKey = `${id}:cb`;
            const veb = applyPnLim
              ? limitPnVoltage(vebRaw, pnCache.get(vebKey) ?? vebRaw, VT, vCrit)
              : vebRaw;
            const vcb = applyPnLim
              ? limitPnVoltage(vcbRaw, pnCache.get(vcbKey) ?? vcbRaw, VT, vCrit)
              : vcbRaw;
            if (Math.abs(veb - vebRaw) > NR_TOL || Math.abs(vcb - vcbRaw) > NR_TOL) {
              pnLimited = true;
            }
            pnCache.set(vebKey, veb);
            pnCache.set(vcbKey, vcb);

            const evF = evalShockley(veb, is, 1.0);
            const evR = evalShockley(vcb, is, 1.0);
            const gF = evF.conductance;
            const gR = evR.conductance;

            const jcC = gR;
            const jcB = alphaF * gF - gR;
            const jcE = -alphaF * gF;

            const jbC = -(1 - alphaR) * gR;
            const jbB = (1 - alphaF) * gF + (1 - alphaR) * gR;
            const jbE = -(1 - alphaF) * gF;

            const jeC = -alphaR * gR;
            const jeB = -gF + alphaR * gR;
            const jeE = gF;

            addA(A, nc, nc, jcC);
            addA(A, nc, nb, jcB);
            addA(A, nc, ne, jcE);
            addA(A, nb, nc, jbC);
            addA(A, nb, nb, jbB);
            addA(A, nb, ne, jbE);
            addA(A, ne, nc, jeC);
            addA(A, ne, nb, jeB);
            addA(A, ne, ne, jeE);

            stampG(A, nc, ne, G_MIN);
            stampG(A, nb, ne, G_MIN);

            // Exact dual Norton offsets around clamped (veb, vcb).
            const iFeq = evF.current - gF * veb;
            const iReq = evR.current - gR * vcb;
            const iCeq = iReq - alphaF * iFeq;
            const iBeq = -((1 - alphaF) * iFeq + (1 - alphaR) * iReq);
            const iEeq = iFeq - alphaR * iReq;
            if (nc > 0) b[nc - 1] -= iCeq;
            if (nb > 0) b[nb - 1] -= iBeq;
            if (ne > 0) b[ne - 1] -= iEeq;
            break;
          }

          case 'nmos': {
            const ng = p.g ?? 0;
            const nd = p.d ?? 0;
            const ns = p.s ?? 0;
            const vth = Math.max(0.05, safeParam(params, 'vth', 2));
            const kp = Math.max(1e-8, safeParam(params, 'kp', 0.01));
            const lambda = 0.02;

            const vg = getV(xCurr, ng);
            const vd = getV(xCurr, nd);
            const vs = getV(xCurr, ns);

            // Handle symmetric source-drain reversal.
            const normal = vd >= vs;
            const nDrain = normal ? nd : ns;
            const nSource = normal ? ns : nd;
            const vD = normal ? vd : vs;
            const vS = normal ? vs : vd;
            const vgs = vg - vS;
            const vds = vD - vS;

            let ids = 0;
            let gm = 0;
            let gds = G_MIN;

            if (vgs > vth) {
              const vov = vgs - vth;
              const mod = 1 + lambda * vds;
              if (vds < vov) {
                const base = kp * (vov * vds - 0.5 * vds * vds);
                ids = base * mod;
                gm = kp * vds * mod;
                gds = kp * (vov - vds) * mod + base * lambda + G_MIN;
              } else {
                const base = 0.5 * kp * vov * vov;
                ids = base * mod;
                gm = kp * vov * mod;
                gds = base * lambda + G_MIN;
              }
            }

            // Tiny gate bleed so floating gates never become singular.
            stampG(A, ng, ns, G_MIN);
            stampG(A, nDrain, nSource, gds);
            addA(A, nDrain, ng, gm);
            addA(A, nDrain, nSource, -gm);
            addA(A, nSource, ng, -gm);
            addA(A, nSource, nSource, gm);

            const iEq = ids - gm * vgs - gds * vds;
            addI(b, nDrain, nSource, iEq);
            break;
          }

          case 'pmos': {
            const ng = p.g ?? 0;
            const nd = p.d ?? 0;
            const ns = p.s ?? 0;
            const vth = Math.max(0.05, Math.abs(safeParam(params, 'vth', 2)));
            const kp = Math.max(1e-8, safeParam(params, 'kp', 0.01));
            const lambda = 0.02;

            const vg = getV(xCurr, ng);
            const vd = getV(xCurr, nd);
            const vs = getV(xCurr, ns);

            const normal = vs >= vd;
            const nSource = normal ? ns : nd;
            const nDrain = normal ? nd : ns;
            const vS = normal ? vs : vd;
            const vD = normal ? vd : vs;
            const vsg = vS - vg;
            const vsd = vS - vD;

            let isd = 0;
            let gm = 0;
            let gds = G_MIN;

            if (vsg > vth) {
              const vov = vsg - vth;
              const mod = 1 + lambda * vsd;
              if (vsd < vov) {
                const base = kp * (vov * vsd - 0.5 * vsd * vsd);
                isd = base * mod;
                gm = kp * vsd * mod;
                gds = kp * (vov - vsd) * mod + base * lambda + G_MIN;
              } else {
                const base = 0.5 * kp * vov * vov;
                isd = base * mod;
                gm = kp * vov * mod;
                gds = base * lambda + G_MIN;
              }
            }

            stampG(A, ng, ns, G_MIN);
            stampG(A, nSource, nDrain, gds);
            // i_sd = gds*(Vs - Vd) + gm*(Vs - Vg) + iEq (flowing S -> D).
            addA(A, nSource, nSource, gm);
            addA(A, nSource, ng, -gm);
            addA(A, nDrain, nSource, -gm);
            addA(A, nDrain, ng, gm);

            const iEq = isd - gm * vsg - gds * vsd;
            addI(b, nSource, nDrain, iEq);
            break;
          }

          case 'opamp': {
            const nInp = p.inp ?? 0;
            const nInn = p.inn ?? 0;
            const nOut = p.out ?? 0;
            const gain = Math.max(1, safeParam(params, 'gain', 100000));
            const vRail = Math.max(0.5, safeParam(params, 'vRail', 15));

            stampG(A, nInp, nInn, 1 / R_OPAMP_IN);

            const vDiff = getV(xCurr, nInp) - getV(xCurr, nInn);
            const arg = clamp((gain * vDiff) / vRail, -20, 20);
            const th = Math.tanh(arg);
            const vTarget = vRail * th;
            const gEff = gain * (1 - th * th);
            const gOut = 1 / R_OPAMP_OUT;

            // I_out (leaving out node into opamp) = gOut * (V_out - vTarget(vDiff))
            // Linearized: vTarget ≈ vTarget0 + gEff * (vDiff - vDiff0)
            const vOff = vTarget - gEff * vDiff;
            addA(A, nOut, nOut, gOut);
            addA(A, nOut, nInp, -gOut * gEff);
            addA(A, nOut, nInn, gOut * gEff);
            if (nOut > 0) b[nOut - 1] += gOut * vOff;
            break;
          }

          case 'comparator': {
            const nInp = p.inp ?? 0;
            const nInn = p.inn ?? 0;
            const nOut = p.out ?? 0;
            const vRail = Math.max(0.5, safeParam(params, 'vRail', 5));

            stampG(A, nInp, nInn, 1 / R_OPAMP_IN);

            const vDiff = getV(xCurr, nInp) - getV(xCurr, nInn);
            // Smooth logistic transition (slope ~200 / V -> ~5 mV knee)
            const kSlope = 200;
            const arg = clamp(kSlope * vDiff, -20, 20);
            const th = Math.tanh(arg);
            const vTarget = 0.5 * vRail * (1 + th);
            const gEff = 0.5 * vRail * kSlope * (1 - th * th);
            const gOut = 1 / R_OPAMP_OUT;
            const vOff = vTarget - gEff * vDiff;

            addA(A, nOut, nOut, gOut);
            addA(A, nOut, nInp, -gOut * gEff);
            addA(A, nOut, nInn, gOut * gEff);
            if (nOut > 0) b[nOut - 1] += gOut * vOff;
            break;
          }

          case 'transformer': {
            const np1 = p.p1 ?? 0;
            const np2 = p.p2 ?? 0;
            const ns1 = p.s1 ?? 0;
            const ns2 = p.s2 ?? 0;
            const ratio = Math.max(1e-4, safeParam(params, 'ratio', 0.5));
            const k = compAuxRow.get(id)!;

            // Auxiliary variable k = I_s (current delivered out of s1 into external load).
            // Secondary KVL: -ratio*(Vp1 - Vp2) + (Vs1 - Vs2) + R_w*I_s = 0
            if (np1 > 0) {
              A[np1 - 1][k] += ratio;
              A[k][np1 - 1] -= ratio;
            }
            if (np2 > 0) {
              A[np2 - 1][k] -= ratio;
              A[k][np2 - 1] += ratio;
            }
            if (ns1 > 0) {
              A[ns1 - 1][k] -= 1;
              A[k][ns1 - 1] += 1;
            }
            if (ns2 > 0) {
              A[ns2 - 1][k] += 1;
              A[k][ns2 - 1] -= 1;
            }
            A[k][k] += R_XFMR_WINDING;
            // Small bleed on secondary prevents ill-conditioning when secondary is floating.
            stampG(A, ns2, 0, 1e-6);
            break;
          }

          case 'relay': {
            const rCoil = Math.max(1, safeParam(params, 'coilResistance', 100));
            const energized = this.relayEnergized.get(id) ?? false;
            stampG(A, p.c1 ?? 0, p.c2 ?? 0, 1 / rCoil);
            stampG(A, p.com ?? 0, p.no ?? 0, 1 / (energized ? 1e-2 : 1e9));
            stampG(A, p.com ?? 0, p.nc ?? 0, 1 / (energized ? 1e9 : 1e-2));
            break;
          }

          case 'logic_input': {
            const nOut = p.out ?? 0;
            const high = safeParam(params, 'state', 0) >= 0.5;
            const vTarget = high ? DIGITAL_HIGH : 0;
            const gOut = 1 / R_DIGITAL_OUT;
            stampG(A, nOut, 0, gOut);
            addI(b, 0, nOut, vTarget * gOut);
            break;
          }

          case 'not_gate': {
            const nIn = p.in ?? 0;
            const nOut = p.out ?? 0;
            stampG(A, nIn, 0, 1 / R_DIGITAL_IN);
            const q = this.gateOutputs.get(id) ?? false;
            const vTarget = q ? DIGITAL_HIGH : 0;
            const gOut = 1 / R_DIGITAL_OUT;
            stampG(A, nOut, 0, gOut);
            addI(b, 0, nOut, vTarget * gOut);
            break;
          }

          case 'and_gate':
          case 'or_gate':
          case 'nand_gate':
          case 'nor_gate':
          case 'xor_gate': {
            const nIn1 = p.in1 ?? 0;
            const nIn2 = p.in2 ?? 0;
            const nOut = p.out ?? 0;
            stampG(A, nIn1, 0, 1 / R_DIGITAL_IN);
            stampG(A, nIn2, 0, 1 / R_DIGITAL_IN);
            const q = this.gateOutputs.get(id) ?? false;
            const vTarget = q ? DIGITAL_HIGH : 0;
            const gOut = 1 / R_DIGITAL_OUT;
            stampG(A, nOut, 0, gOut);
            addI(b, 0, nOut, vTarget * gOut);
            break;
          }

          case 'd_flipflop': {
            const nD = p.d ?? 0;
            const nClk = p.clk ?? 0;
            const nQ = p.q ?? 0;
            const nQb = p.qb ?? 0;
            stampG(A, nD, 0, 1 / R_DIGITAL_IN);
            stampG(A, nClk, 0, 1 / R_DIGITAL_IN);
            const state = this.dffStates.get(id) ?? { q: false, prevClk: 0 };
            const gOut = 1 / R_DIGITAL_OUT;
            stampG(A, nQ, 0, gOut);
            addI(b, 0, nQ, (state.q ? DIGITAL_HIGH : 0) * gOut);
            stampG(A, nQb, 0, gOut);
            addI(b, 0, nQb, (!state.q ? DIGITAL_HIGH : 0) * gOut);
            break;
          }

          case 'logic_led': {
            stampG(A, p.in ?? 0, 0, 1 / R_DIGITAL_IN);
            break;
          }

          case 'seven_seg': {
            stampG(A, p.b3 ?? 0, 0, 1 / R_DIGITAL_IN);
            stampG(A, p.b2 ?? 0, 0, 1 / R_DIGITAL_IN);
            stampG(A, p.b1 ?? 0, 0, 1 / R_DIGITAL_IN);
            stampG(A, p.b0 ?? 0, 0, 1 / R_DIGITAL_IN);
            break;
          }
        }
      }

      const xRaw = solveLinearSystem(A, b);
      if (!xRaw) {
        return { xNext: null, maxDelta: Infinity, pnLimited };
      }

      let maxDelta = 0;
      for (let i = 0; i < net.nodeCount; i++) {
        const d = Math.abs(xRaw[i] - xCurr[i]);
        if (d > maxDelta) maxDelta = d;
      }
      return { xNext: xRaw, maxDelta, pnLimited };
    };

    let converged = false;
    let totalIterations = 0;
    let xSol = xPrev;

    const maxOuterPasses = hasGates ? 8 : 1;
    const maxNrIters = hasNonlinear ? MAX_NR_ITERATIONS : 1;

    for (let outer = 0; outer < maxOuterPasses; outer++) {
      let nrConverged = false;
      for (let iter = 0; iter < maxNrIters; iter++) {
        totalIterations++;
        const { xNext, maxDelta, pnLimited } = solveOnce(
          xSol,
          hasNonlinear && iter > 0,
        );
        if (!xNext) {
          warnings.push('Matrix solve failed (singular or ill-conditioned circuit).');
          nrConverged = false;
          break;
        }

        // Mild damping if step is huge on nonlinear circuits.
        if (hasNonlinear && iter > 12 && maxDelta > 2) {
          const alpha = 0.5;
          const damped = new Array<number>(matSize);
          for (let i = 0; i < matSize; i++) {
            damped[i] = xSol[i] + alpha * (xNext[i] - xSol[i]);
          }
          xSol = damped;
        } else {
          xSol = xNext;
        }

        if (!hasNonlinear || (maxDelta < NR_TOL && !pnLimited)) {
          nrConverged = true;
          break;
        }
      }

      converged = nrConverged;

      if (!hasGates) {
        break;
      }

      // Propagate combinational logic gate states and iterate until settled.
      let gateChanged = false;
      for (const cc of net.components) {
        if (!isCombinationalGate(cc.comp.type)) continue;
        const p = cc.pinNodes;
        let nextQ: boolean;
        if (cc.comp.type === 'not_gate') {
          const vIn = getV(xSol, p.in ?? 0);
          nextQ = evalGate('not_gate', vIn > DIGITAL_THRESHOLD, false);
        } else {
          const v1 = getV(xSol, p.in1 ?? 0);
          const v2 = getV(xSol, p.in2 ?? 0);
          nextQ = evalGate(
            cc.comp.type,
            v1 > DIGITAL_THRESHOLD,
            v2 > DIGITAL_THRESHOLD,
          );
        }
        const prevQ = this.gateOutputs.get(cc.comp.id);
        if (prevQ !== nextQ) {
          this.gateOutputs.set(cc.comp.id, nextQ);
          gateChanged = true;
        }
      }

      if (!gateChanged) {
        break;
      }
    }

    if (!converged && hasNonlinear) {
      warnings.push(
        `Nonlinear solver reached iteration limit (${totalIterations} iterations).`,
      );
    }

    this.lastSolution = xSol.slice();

    // Update persistent reactive & latching states on transient step commit.
    if (commitState) {
      let stateSwitched = false;

      for (const cc of net.components) {
        const { id, type, params } = cc.comp;
        const p = cc.pinNodes;

        if (type === 'capacitor') {
          const v = getV(xSol, p.a ?? 0) - getV(xSol, p.b ?? 0);
          const vPrev = this.capVoltages.get(id) ?? 0;
          const cVal = Math.max(1e-15, safeParam(params, 'capacitance', 1e-5));
          const iCap = (cVal / dt) * (v - vPrev) + v * G_CAP_BLEED;
          this.lastCapCurrents.set(id, iCap);
          this.capVoltages.set(id, v);
        } else if (type === 'inductor') {
          const v = getV(xSol, p.a ?? 0) - getV(xSol, p.b ?? 0);
          const lVal = Math.max(1e-12, safeParam(params, 'inductance', 0.01));
          const lOverDt = lVal / dt;
          const gEq = 1 / (R_INDUCTOR_CU + lOverDt);
          const iPrev = this.indCurrents.get(id) ?? 0;
          const iNew = gEq * (v + lOverDt * iPrev);
          this.indCurrents.set(id, iNew);
        } else if (type === 'fuse') {
          if (!(this.fuseBlown.get(id) ?? false)) {
            const v = getV(xSol, p.a ?? 0) - getV(xSol, p.b ?? 0);
            const iFuse = v / 0.05;
            const rated = Math.max(1e-6, safeParam(params, 'ratedCurrent', 0.5));
            if (Math.abs(iFuse) > rated) {
              this.fuseBlown.set(id, true);
              stateSwitched = true;
            }
          }
        } else if (type === 'relay') {
          const rCoil = Math.max(1, safeParam(params, 'coilResistance', 100));
          const pullIn = Math.max(1e-6, safeParam(params, 'pullInCurrent', 0.03));
          const vCoil = getV(xSol, p.c1 ?? 0) - getV(xSol, p.c2 ?? 0);
          const iCoil = vCoil / rCoil;
          const nextEnergized = Math.abs(iCoil) >= pullIn;
          if ((this.relayEnergized.get(id) ?? false) !== nextEnergized) {
            this.relayEnergized.set(id, nextEnergized);
            stateSwitched = true;
          }
        } else if (type === 'd_flipflop') {
          const vD = getV(xSol, p.d ?? 0);
          const vClk = getV(xSol, p.clk ?? 0);
          const prev = this.dffStates.get(id) ?? { q: false, prevClk: vClk };
          let q = prev.q;
          if (prev.prevClk <= DIGITAL_THRESHOLD && vClk > DIGITAL_THRESHOLD) {
            q = vD > DIGITAL_THRESHOLD;
            stateSwitched = true;
          }
          this.dffStates.set(id, { q, prevClk: vClk });
        }
      }

      // If a flip-flop latched, relay switched, or fuse blew, re-solve so
      // downstream outputs and combinational gates reflect the new state immediately.
      if (stateSwitched) {
        const rePasses = hasGates ? 4 : 1;
        for (let rp = 0; rp < rePasses; rp++) {
          const reSolved = solveOnce(xSol, false);
          if (!reSolved.xNext) break;
          xSol = reSolved.xNext;
          this.lastSolution = xSol.slice();
          if (!hasGates) break;
          let gateChanged = false;
          for (const cc of net.components) {
            if (!isCombinationalGate(cc.comp.type)) continue;
            const p = cc.pinNodes;
            const nextQ =
              cc.comp.type === 'not_gate'
                ? evalGate('not_gate', getV(xSol, p.in ?? 0) > DIGITAL_THRESHOLD, false)
                : evalGate(
                    cc.comp.type,
                    getV(xSol, p.in1 ?? 0) > DIGITAL_THRESHOLD,
                    getV(xSol, p.in2 ?? 0) > DIGITAL_THRESHOLD,
                  );
            if (this.gateOutputs.get(cc.comp.id) !== nextQ) {
              this.gateOutputs.set(cc.comp.id, nextQ);
              gateChanged = true;
            }
          }
          if (!gateChanged) break;
        }
      }
    }

    return this.buildSnapshotFromSolution(
      xSol,
      compAuxRow,
      dt,
      isDcOp,
      converged,
      totalIterations,
      warnings,
    );
  }

  private buildSnapshotFromSolution(
    xSol: number[],
    compAuxRow: Map<string, number>,
    dt: number,
    isDcOp: boolean,
    converged: boolean,
    iterations: number,
    warnings: string[],
  ): SimulationSnapshot {
    const net = this.netlist;
    const getV = (node: number): number => {
      if (node <= 0 || node > net.nodeCount || xSol.length < node) {
        return 0;
      }
      const val = xSol[node - 1];
      return Number.isFinite(val) ? val : 0;
    };

    const nodeVoltages: Record<string, number> = {};
    for (const key of net.allCoordKeys) {
      const nodeId = net.coordToNode.get(key) ?? 0;
      nodeVoltages[key] = getV(nodeId);
    }

    const pinVoltages: Record<string, Record<string, number>> = {};
    const components: Record<string, ComponentSimState> = {};

    for (const cc of net.components) {
      const { id, type, params } = cc.comp;
      const p = cc.pinNodes;
      const pVolt: Record<string, number> = {};
      for (const [pinId, nodeId] of Object.entries(p)) {
        pVolt[pinId] = getV(nodeId);
      }
      pinVoltages[id] = pVolt;

      let voltage = 0;
      let current = 0;
      let power = 0;
      const pinCurrents: Record<string, number> = {};
      let extra: Record<string, number | boolean | string> | undefined;

      switch (type) {
        case 'ground':
          pinCurrents.gnd = 0;
          break;

        case 'dc_voltage':
        case 'ac_voltage': {
          const vp = pVolt.p ?? 0;
          const vn = pVolt.n ?? 0;
          const k = compAuxRow.get(id);
          const iDel = k !== undefined && xSol[k] !== undefined && Number.isFinite(xSol[k]) ? xSol[k] : 0;
          voltage = vp - vn;
          current = iDel;
          power = voltage * iDel;
          pinCurrents.p = -iDel;
          pinCurrents.n = iDel;
          break;
        }

        case 'dc_current': {
          const vp = pVolt.p ?? 0;
          const vn = pVolt.n ?? 0;
          const iSrc = safeParam(params, 'current', 0.01);
          voltage = vp - vn;
          current = iSrc;
          power = voltage * iSrc;
          pinCurrents.p = -iSrc;
          pinCurrents.n = iSrc;
          break;
        }

        case 'clock': {
          const vOut = pVolt.out ?? 0;
          const vTarget = this.getClockVoltage(cc, this.simTime);
          const iOut = (vTarget - vOut) / R_DIGITAL_OUT;
          voltage = vOut;
          current = iOut;
          power = vOut * iOut;
          pinCurrents.out = -iOut;
          extra = { high: vTarget > DIGITAL_THRESHOLD };
          break;
        }

        case 'resistor': {
          const r = Math.max(1e-6, safeParam(params, 'resistance', 1000));
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          current = voltage / r;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          break;
        }

        case 'potentiometer': {
          const rTotal = Math.max(2, safeParam(params, 'resistance', 10000));
          const wiper = clamp(safeParam(params, 'wiper', 0.5), 0, 1);
          const rAw = Math.max(1, rTotal * wiper);
          const rWb = Math.max(1, rTotal * (1 - wiper));
          const va = pVolt.a ?? 0;
          const vb = pVolt.b ?? 0;
          const vw = pVolt.wiper ?? 0;
          const iAw = (va - vw) / rAw;
          const iWb = (vw - vb) / rWb;
          voltage = va - vb;
          current = iAw;
          power = iAw * (va - vw) + iWb * (vw - vb);
          pinCurrents.a = iAw;
          pinCurrents.b = -iWb;
          pinCurrents.wiper = iWb - iAw;
          extra = { wiperVoltage: vw, wiper };
          break;
        }

        case 'capacitor': {
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          if (!isDcOp && dt > 0) {
            const i = this.capVoltages.has(id)
              ? (safeParam(params, 'capacitance', 1e-5) / dt) *
                  (voltage - (this.capVoltages.get(id) ?? 0)) +
                voltage * G_CAP_BLEED
              : voltage * G_CAP_BLEED;
            // After commit, capVoltages already equals current voltage, so reconstruct
            // current cleanly via last change? Even better, save capCurrents if needed.
            // Here we compute from the exact snapshot stored before commit if not dcOp.
            current = this.lastCapCurrents.get(id) ?? i;
          } else {
            current = voltage * G_CAP_BLEED;
          }
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          break;
        }

        case 'inductor': {
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          if (isDcOp || dt <= 0) {
            current = voltage / R_INDUCTOR_CU;
          } else {
            current = this.indCurrents.get(id) ?? 0;
          }
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          break;
        }

        case 'lamp': {
          const r = Math.max(1e-3, safeParam(params, 'resistance', 100));
          const ratedPower = Math.max(1e-6, safeParam(params, 'ratedPower', 1));
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          current = voltage / r;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          extra = { brightness: clamp(power / ratedPower, 0, 1) };
          break;
        }

        case 'fuse': {
          const blown = this.fuseBlown.get(id) ?? false;
          const r = blown ? 1e9 : 0.05;
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          current = voltage / r;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          extra = { blown };
          break;
        }

        case 'spst_switch': {
          const closed = safeParam(params, 'closed', 1) >= 0.5;
          const r = closed ? 1e-3 : 1e9;
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          current = voltage / r;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          extra = { closed };
          break;
        }

        case 'spdt_switch': {
          const isNo = safeParam(params, 'position', 0) >= 0.5;
          const vCom = pVolt.com ?? 0;
          const vNo = pVolt.no ?? 0;
          const vNc = pVolt.nc ?? 0;
          const iNo = (vCom - vNo) / (isNo ? 1e-3 : 1e9);
          const iNc = (vCom - vNc) / (isNo ? 1e9 : 1e-3);
          voltage = isNo ? vCom - vNo : vCom - vNc;
          current = isNo ? iNo : iNc;
          power = iNo * (vCom - vNo) + iNc * (vCom - vNc);
          pinCurrents.com = iNo + iNc;
          pinCurrents.no = -iNo;
          pinCurrents.nc = -iNc;
          extra = { position: isNo ? 'no' : 'nc' };
          break;
        }

        case 'voltmeter': {
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          current = voltage / 1e7;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          extra = { reading: voltage };
          break;
        }

        case 'ammeter': {
          voltage = (pVolt.a ?? 0) - (pVolt.b ?? 0);
          current = voltage / 1e-3;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.b = -current;
          extra = { reading: current };
          break;
        }

        case 'diode':
        case 'led': {
          voltage = (pVolt.a ?? 0) - (pVolt.k ?? 0);
          const model =
            type === 'diode'
              ? { is: 1e-12, n: 1.2 }
              : getLedModelParams(safeParam(params, 'color', 0));
          current = evalShockley(voltage, model.is, model.n).current + voltage * G_MIN;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.k = -current;
          if (type === 'led') {
            extra = {
              brightness: clamp(current / 0.02, 0, 1),
              on: current > 0.0005,
            };
          }
          break;
        }

        case 'zener': {
          const vz = Math.max(0.5, safeParam(params, 'vz', 5.1));
          voltage = (pVolt.a ?? 0) - (pVolt.k ?? 0);
          const iFwd = evalShockley(voltage, 1e-12, 1.2).current;
          const vka = -voltage;
          const ibv = 1e-3;
          const nzVt = 1.5 * VT;
          const uRev = (vka - vz) / nzVt;
          const uRevMax = Math.min(80, Math.log(MAX_DIODE_CURRENT / ibv));
          let iRev: number;
          if (uRev <= uRevMax) {
            iRev = uRev < -60 ? 0 : ibv * Math.exp(uRev);
          } else {
            const expMax = Math.exp(uRevMax);
            const gMax = (ibv / nzVt) * expMax;
            iRev = ibv * expMax + gMax * (vka - (vz + uRevMax * nzVt));
          }
          current = iFwd - iRev + voltage * G_MIN;
          power = voltage * current;
          pinCurrents.a = current;
          pinCurrents.k = -current;
          extra = { clamping: iRev > 0.0002 };
          break;
        }

        case 'npn_bjt':
        case 'pnp_bjt': {
          const beta = Math.max(1, safeParam(params, 'beta', 100));
          const alphaF = beta / (beta + 1);
          const alphaR = 0.5;
          const is = 1e-14;
          const vb = pVolt.b ?? 0;
          const vc = pVolt.c ?? 0;
          const ve = pVolt.e ?? 0;
          let iC: number;
          let iB: number;
          let iE: number;
          if (type === 'npn_bjt') {
            const iF = evalShockley(vb - ve, is, 1.0).current;
            const iR = evalShockley(vb - vc, is, 1.0).current;
            iC = alphaF * iF - iR;
            iE = -iF + alphaR * iR;
            iB = (1 - alphaF) * iF + (1 - alphaR) * iR;
            voltage = vc - ve;
            current = iC;
            extra = { vbe: vb - ve, vce: vc - ve, ic: iC, ib: iB };
          } else {
            const iF = evalShockley(ve - vb, is, 1.0).current;
            const iR = evalShockley(vc - vb, is, 1.0).current;
            iC = iR - alphaF * iF;
            iE = iF - alphaR * iR;
            iB = -((1 - alphaF) * iF + (1 - alphaR) * iR);
            voltage = ve - vc;
            current = -iC;
            extra = { veb: ve - vb, vec: ve - vc, ic: -iC, ib: -iB };
          }
          power = iC * vc + iB * vb + iE * ve;
          pinCurrents.b = iB;
          pinCurrents.c = iC;
          pinCurrents.e = iE;
          break;
        }

        case 'nmos': {
          const vg = pVolt.g ?? 0;
          const vd = pVolt.d ?? 0;
          const vs = pVolt.s ?? 0;
          const vth = Math.max(0.05, safeParam(params, 'vth', 2));
          const kp = Math.max(1e-8, safeParam(params, 'kp', 0.01));
          const normal = vd >= vs;
          const vgs = vg - (normal ? vs : vd);
          const vds = Math.abs(vd - vs);
          let ids = 0;
          if (vgs > vth) {
            const vov = vgs - vth;
            const mod = 1 + 0.02 * vds;
            ids =
              vds < vov
                ? kp * (vov * vds - 0.5 * vds * vds) * mod
                : 0.5 * kp * vov * vov * mod;
          }
          const signedId = normal ? ids : -ids;
          voltage = vd - vs;
          current = signedId;
          power = voltage * signedId;
          pinCurrents.g = (vg - vs) * G_MIN;
          pinCurrents.d = signedId;
          pinCurrents.s = -signedId;
          extra = { vgs, vds: vd - vs, conducting: vgs > vth };
          break;
        }

        case 'pmos': {
          const vg = pVolt.g ?? 0;
          const vd = pVolt.d ?? 0;
          const vs = pVolt.s ?? 0;
          const vth = Math.max(0.05, Math.abs(safeParam(params, 'vth', 2)));
          const kp = Math.max(1e-8, safeParam(params, 'kp', 0.01));
          const normal = vs >= vd;
          const vsg = (normal ? vs : vd) - vg;
          const vsd = Math.abs(vs - vd);
          let isd = 0;
          if (vsg > vth) {
            const vov = vsg - vth;
            const mod = 1 + 0.02 * vsd;
            isd =
              vsd < vov
                ? kp * (vov * vsd - 0.5 * vsd * vsd) * mod
                : 0.5 * kp * vov * vov * mod;
          }
          const signedIsd = normal ? isd : -isd;
          voltage = vs - vd;
          current = signedIsd;
          power = voltage * signedIsd;
          pinCurrents.g = (vg - vs) * G_MIN;
          pinCurrents.s = signedIsd;
          pinCurrents.d = -signedIsd;
          extra = { vsg, vsd: vs - vd, conducting: vsg > vth };
          break;
        }

        case 'opamp': {
          const vInp = pVolt.inp ?? 0;
          const vInn = pVolt.inn ?? 0;
          const vOut = pVolt.out ?? 0;
          const gain = Math.max(1, safeParam(params, 'gain', 100000));
          const vRail = Math.max(0.5, safeParam(params, 'vRail', 15));
          const vDiff = vInp - vInn;
          const vTarget = vRail * Math.tanh(clamp((gain * vDiff) / vRail, -20, 20));
          const iIn = vDiff / R_OPAMP_IN;
          const iOut = (vTarget - vOut) / R_OPAMP_OUT;
          voltage = vOut;
          current = iOut;
          power = Math.abs(vOut * iOut);
          pinCurrents.inp = iIn;
          pinCurrents.inn = -iIn;
          pinCurrents.out = -iOut;
          extra = { vDiff, saturated: Math.abs(vTarget) >= 0.99 * vRail };
          break;
        }

        case 'comparator': {
          const vInp = pVolt.inp ?? 0;
          const vInn = pVolt.inn ?? 0;
          const vOut = pVolt.out ?? 0;
          const vRail = Math.max(0.5, safeParam(params, 'vRail', 5));
          const vDiff = vInp - vInn;
          const vTarget = 0.5 * vRail * (1 + Math.tanh(clamp(200 * vDiff, -20, 20)));
          const iIn = vDiff / R_OPAMP_IN;
          const iOut = (vTarget - vOut) / R_OPAMP_OUT;
          voltage = vOut;
          current = iOut;
          power = Math.abs(vOut * iOut);
          pinCurrents.inp = iIn;
          pinCurrents.inn = -iIn;
          pinCurrents.out = -iOut;
          extra = { high: vOut > 0.5 * vRail, vDiff };
          break;
        }

        case 'transformer': {
          const ratio = Math.max(1e-4, safeParam(params, 'ratio', 0.5));
          const k = compAuxRow.get(id);
          const iS =
            k !== undefined && xSol[k] !== undefined && Number.isFinite(xSol[k])
              ? xSol[k]
              : 0;
          const iP = ratio * iS;
          const vP = (pVolt.p1 ?? 0) - (pVolt.p2 ?? 0);
          const vS = (pVolt.s1 ?? 0) - (pVolt.s2 ?? 0);
          voltage = vS;
          current = iS;
          power = Math.abs(vS * iS);
          pinCurrents.p1 = iP;
          pinCurrents.p2 = -iP;
          pinCurrents.s1 = -iS;
          pinCurrents.s2 = iS;
          extra = {
            ratio,
            primaryVoltage: vP,
            secondaryVoltage: vS,
            primaryCurrent: iP,
            secondaryCurrent: iS,
          };
          break;
        }

        case 'relay': {
          const rCoil = Math.max(1, safeParam(params, 'coilResistance', 100));
          const energized = this.relayEnergized.get(id) ?? false;
          const vCoil = (pVolt.c1 ?? 0) - (pVolt.c2 ?? 0);
          const iCoil = vCoil / rCoil;
          const vCom = pVolt.com ?? 0;
          const iNo = (vCom - (pVolt.no ?? 0)) / (energized ? 1e-2 : 1e9);
          const iNc = (vCom - (pVolt.nc ?? 0)) / (energized ? 1e9 : 1e-2);
          voltage = vCoil;
          current = iCoil;
          power = vCoil * iCoil;
          pinCurrents.c1 = iCoil;
          pinCurrents.c2 = -iCoil;
          pinCurrents.com = iNo + iNc;
          pinCurrents.no = -iNo;
          pinCurrents.nc = -iNc;
          extra = { energized, coilCurrent: iCoil };
          break;
        }

        case 'logic_input': {
          const high = safeParam(params, 'state', 0) >= 0.5;
          const vOut = pVolt.out ?? 0;
          const vTarget = high ? DIGITAL_HIGH : 0;
          const iOut = (vTarget - vOut) / R_DIGITAL_OUT;
          voltage = vOut;
          current = iOut;
          power = vOut * iOut;
          pinCurrents.out = -iOut;
          extra = { high };
          break;
        }

        case 'not_gate': {
          const vIn = pVolt.in ?? 0;
          const vOut = pVolt.out ?? 0;
          const q = this.gateOutputs.get(id) ?? false;
          const iOut = ((q ? DIGITAL_HIGH : 0) - vOut) / R_DIGITAL_OUT;
          voltage = vOut;
          current = iOut;
          power = vOut * iOut;
          pinCurrents.in = vIn / R_DIGITAL_IN;
          pinCurrents.out = -iOut;
          extra = { high: q };
          break;
        }

        case 'and_gate':
        case 'or_gate':
        case 'nand_gate':
        case 'nor_gate':
        case 'xor_gate': {
          const v1 = pVolt.in1 ?? 0;
          const v2 = pVolt.in2 ?? 0;
          const vOut = pVolt.out ?? 0;
          const q = this.gateOutputs.get(id) ?? false;
          const iOut = ((q ? DIGITAL_HIGH : 0) - vOut) / R_DIGITAL_OUT;
          voltage = vOut;
          current = iOut;
          power = vOut * iOut;
          pinCurrents.in1 = v1 / R_DIGITAL_IN;
          pinCurrents.in2 = v2 / R_DIGITAL_IN;
          pinCurrents.out = -iOut;
          extra = { high: q };
          break;
        }

        case 'd_flipflop': {
          const state = this.dffStates.get(id) ?? { q: false, prevClk: 0 };
          const vQ = pVolt.q ?? 0;
          const vQb = pVolt.qb ?? 0;
          const iQ = ((state.q ? DIGITAL_HIGH : 0) - vQ) / R_DIGITAL_OUT;
          const iQb = ((!state.q ? DIGITAL_HIGH : 0) - vQb) / R_DIGITAL_OUT;
          voltage = vQ;
          current = iQ;
          power = vQ * iQ + vQb * iQb;
          pinCurrents.d = (pVolt.d ?? 0) / R_DIGITAL_IN;
          pinCurrents.clk = (pVolt.clk ?? 0) / R_DIGITAL_IN;
          pinCurrents.q = -iQ;
          pinCurrents.qb = -iQb;
          extra = { q: state.q };
          break;
        }

        case 'logic_led': {
          const vIn = pVolt.in ?? 0;
          const on = vIn > DIGITAL_THRESHOLD;
          voltage = vIn;
          current = vIn / R_DIGITAL_IN;
          power = vIn * current;
          pinCurrents.in = current;
          extra = { on, brightness: clamp(vIn / DIGITAL_HIGH, 0, 1) };
          break;
        }

        case 'seven_seg': {
          const b3 = (pVolt.b3 ?? 0) > DIGITAL_THRESHOLD ? 1 : 0;
          const b2 = (pVolt.b2 ?? 0) > DIGITAL_THRESHOLD ? 1 : 0;
          const b1 = (pVolt.b1 ?? 0) > DIGITAL_THRESHOLD ? 1 : 0;
          const b0 = (pVolt.b0 ?? 0) > DIGITAL_THRESHOLD ? 1 : 0;
          const digit = (b3 << 3) | (b2 << 2) | (b1 << 1) | b0;
          const hex = digit.toString(16).toUpperCase();
          const segmentMask = SEVEN_SEG_MASKS[digit] ?? 0;
          voltage = pVolt.b0 ?? 0;
          current =
            ((pVolt.b3 ?? 0) + (pVolt.b2 ?? 0) + (pVolt.b1 ?? 0) + (pVolt.b0 ?? 0)) /
            R_DIGITAL_IN;
          power = 0;
          pinCurrents.b3 = (pVolt.b3 ?? 0) / R_DIGITAL_IN;
          pinCurrents.b2 = (pVolt.b2 ?? 0) / R_DIGITAL_IN;
          pinCurrents.b1 = (pVolt.b1 ?? 0) / R_DIGITAL_IN;
          pinCurrents.b0 = (pVolt.b0 ?? 0) / R_DIGITAL_IN;
          extra = { digit, hex, segmentMask };
          break;
        }
      }

      components[id] = {
        id,
        voltage,
        current,
        power,
        pinVoltages: pVolt,
        pinCurrents,
        ...(extra ? { extra } : {}),
      };
    }

    // Compute Kirchhoff-consistent signed wire currents & segment metrics.
    const wires: Record<string, WireSimState> = {};
    for (const cw of net.wires) {
      const startVoltage = getV(cw.startNode);
      const endVoltage = getV(cw.endNode);
      const segmentCurrents: number[] = [];
      const segmentVoltages: number[] = [];
      let sumI = 0;

      for (const seg of cw.segments) {
        const va = getV(seg.startNode);
        const vb = getV(seg.endNode);
        segmentVoltages.push(0.5 * (va + vb));

        if (seg.subSegmentIndices.length === 0) {
          segmentCurrents.push(0);
          continue;
        }
        let segSum = 0;
        for (const subIdx of seg.subSegmentIndices) {
          const sub = net.wireSubSegments[subIdx];
          const iSub = (getV(sub.startNode) - getV(sub.endNode)) * G_WIRE;
          segSum += iSub;
        }
        const iSeg = segSum / seg.subSegmentIndices.length;
        segmentCurrents.push(iSeg);
        sumI += iSeg;
      }

      const wireCurrent =
        segmentCurrents.length > 0 ? sumI / segmentCurrents.length : 0;

      wires[cw.id] = {
        id: cw.id,
        current: wireCurrent,
        startVoltage,
        endVoltage,
        segmentCurrents,
        segmentVoltages,
      };
    }

    return {
      time: this.simTime,
      converged,
      iterations,
      autoGrounded: net.autoGrounded,
      warnings,
      nodeVoltages,
      pinVoltages,
      components,
      wires,
    };
  }

  private lastCapCurrents = new Map<string, number>();
}
