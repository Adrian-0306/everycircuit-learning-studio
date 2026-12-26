/**
 * Shared circuit engine contracts and grid coordinate constants.
 *
 * Coordinate invariant:
 * - 1 integer grid unit = GRID_PX (20) world pixels.
 * - CircuitComponent.x, CircuitComponent.y, PinOffset.dx, PinOffset.dy,
 *   and Wire.points ({ x, y }) are ALL stored in integer grid units.
 *
 * Rotation invariant (clockwise degrees, +x right, +y down):
 * - First apply optional flipX: dx0 = flipX ? -dx : dx
 * - 0 deg:   (dx0,  dy)
 * - 90 deg:  (-dy,  dx0)
 * - 180 deg: (-dx0, -dy)
 * - 270 deg: (dy,   -dx0)
 */

export const GRID_PX = 20;

export type ComponentCategory =
  | 'sources'
  | 'passive'
  | 'meters_switches'
  | 'semiconductors'
  | 'analog_ic'
  | 'digital';

export type ComponentType =
  // Sources (5)
  | 'ground'
  | 'dc_voltage'
  | 'ac_voltage'
  | 'dc_current'
  | 'clock'
  // Passive (6)
  | 'resistor'
  | 'potentiometer'
  | 'capacitor'
  | 'inductor'
  | 'lamp'
  | 'fuse'
  // Meters & Switches (4)
  | 'spst_switch'
  | 'spdt_switch'
  | 'voltmeter'
  | 'ammeter'
  // Semiconductors (7)
  | 'diode'
  | 'led'
  | 'zener'
  | 'npn_bjt'
  | 'pnp_bjt'
  | 'nmos'
  | 'pmos'
  // Analog ICs & Magnetics (4)
  | 'opamp'
  | 'comparator'
  | 'transformer'
  | 'relay'
  // Digital Logic (10)
  | 'logic_input'
  | 'not_gate'
  | 'and_gate'
  | 'or_gate'
  | 'nand_gate'
  | 'nor_gate'
  | 'xor_gate'
  | 'd_flipflop'
  | 'logic_led'
  | 'seven_seg';

export type Rotation = 0 | 90 | 180 | 270;

export interface PinOffset {
  id: string;
  name: string;
  /** X offset in integer grid units relative to component center (rotation 0, unflipped). */
  dx: number;
  /** Y offset in integer grid units relative to component center (rotation 0, unflipped). */
  dy: number;
}

export type ParamScale = 'linear' | 'log' | 'enum' | 'toggle';

export interface ParamOption {
  label: string;
  value: number;
}

export interface ParamSpec {
  key: string;
  label: string;
  unit?: string;
  defaultValue: number;
  min?: number;
  max?: number;
  step?: number;
  scale?: ParamScale;
  options?: ParamOption[];
  description?: string;
}

export interface ComponentCatalogEntry {
  type: ComponentType;
  name: string;
  shortName: string;
  prefix: string;
  category: ComponentCategory;
  description: string;
  widthGrid: number;
  heightGrid: number;
  pins: PinOffset[];
  params: ParamSpec[];
}

export interface CircuitComponent {
  id: string;
  type: ComponentType;
  label: string;
  /** Component center X coordinate in integer grid units. */
  x: number;
  /** Component center Y coordinate in integer grid units. */
  y: number;
  rotation: Rotation;
  flipX?: boolean;
  params: Record<string, number>;
}

export interface WirePoint {
  /** X coordinate in integer grid units. */
  x: number;
  /** Y coordinate in integer grid units. */
  y: number;
}

export interface Wire {
  id: string;
  points: WirePoint[];
}

export type ProbeMetric = 'voltage' | 'current' | 'power';

export interface ProbeChannel {
  id: string;
  label: string;
  metric: ProbeMetric;
  targetKind: 'node' | 'component' | 'wire';
  targetId: string;
  color: string;
  visible: boolean;
  componentPinId?: string;
}

export interface CircuitDocument {
  id: string;
  name: string;
  description?: string;
  components: CircuitComponent[];
  wires: Wire[];
  probes?: ProbeChannel[];
  timeScale?: number;
  stepSize?: number;
}

export interface ComponentSimState {
  id: string;
  voltage: number;
  current: number;
  power: number;
  pinVoltages: Record<string, number>;
  pinCurrents: Record<string, number>;
  extra?: Record<string, number | boolean | string>;
}

export interface WireSimState {
  id: string;
  current: number;
  startVoltage: number;
  endVoltage: number;
  segmentCurrents?: number[];
  segmentVoltages?: number[];
}

export interface SimulationSnapshot {
  time: number;
  converged: boolean;
  iterations: number;
  autoGrounded: boolean;
  warnings: string[];
  nodeVoltages: Record<string, number>;
  pinVoltages: Record<string, Record<string, number>>;
  components: Record<string, ComponentSimState>;
  wires: Record<string, WireSimState>;
}
