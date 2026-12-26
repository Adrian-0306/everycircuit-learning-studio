/**
 * Netlist compiler mapping integer grid coordinates of component pins and wire
 * segments (with full collinear T-junction splitting) onto integer MNA nodes.
 *
 * Node 0 is always the reference ground (0 V).
 * Every wire sub-segment is modeled as a tiny series resistance R_WIRE = 1e-4 Ω
 * (G_WIRE = 1e4 S) so wire loops are never singular and every segment yields a
 * Kirchhoff-consistent signed current for animated charge dots.
 */

import { getComponentPinPositions } from './componentCatalog';
import type { CircuitComponent, CircuitDocument, WirePoint } from './types';

export const R_WIRE = 1e-4;
export const G_WIRE = 1 / R_WIRE; // 1e4 S
export const G_MIN = 1e-10; // Shunt conductance to ground on every non-ground node

export interface WireSubSegment {
  wireId: string;
  segmentIndex: number;
  startKey: string;
  endKey: string;
  startNode: number;
  endNode: number;
  start: WirePoint;
  end: WirePoint;
}

export interface CompiledWireSegment {
  segmentIndex: number;
  startKey: string;
  endKey: string;
  startNode: number;
  endNode: number;
  subSegmentIndices: number[];
}

export interface CompiledWire {
  id: string;
  startKey: string;
  endKey: string;
  startNode: number;
  endNode: number;
  segments: CompiledWireSegment[];
}

export interface CompiledComponent {
  comp: CircuitComponent;
  pinPositions: Record<string, WirePoint>;
  pinKeys: Record<string, string>;
  pinNodes: Record<string, number>;
}

export interface CompiledNetlist {
  /** Number of non-ground nodes (node indices are 1..nodeCount; 0 is ground). */
  nodeCount: number;
  /** Map from grid coord key "x,y" to integer MNA node index (0 = ground). */
  coordToNode: Map<string, number>;
  /** All unique grid coord keys participating in the netlist. */
  allCoordKeys: string[];
  /** Representative grid coord key for each integer node (index 0 = ground). */
  nodeRepresentativeKey: string[];
  /** True when no explicit ground component existed and one was auto-assigned. */
  autoGrounded: boolean;
  /** Soft diagnostic warnings generated during netlist compilation. */
  warnings: string[];
  /** Compiled component metadata with resolved MNA pin nodes. */
  components: CompiledComponent[];
  /** Flattened list of wire sub-segments after T-junction splitting. */
  wireSubSegments: WireSubSegment[];
  /** Per-wire mapping back to original polyline segments. */
  wires: CompiledWire[];
}

/**
 * Canonical integer grid coordinate key, normalizing -0 to 0.
 */
export function coordKey(x: number, y: number): string {
  const ix = Math.round(x);
  const iy = Math.round(y);
  return `${ix === 0 ? 0 : ix},${iy === 0 ? 0 : iy}`;
}

/**
 * Returns true if integer point p lies strictly on the open line segment (a, b).
 * Uses exact integer cross/dot products so horizontal, vertical, and diagonal
 * collinear T-junctions are all detected cleanly.
 */
export function isPointStrictlyOnSegment(
  p: WirePoint,
  a: WirePoint,
  b: WirePoint,
): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) {
    return false;
  }

  // Fast bounding-box rejection before arithmetic.
  const minX = a.x < b.x ? a.x : b.x;
  const maxX = a.x > b.x ? a.x : b.x;
  const minY = a.y < b.y ? a.y : b.y;
  const maxY = a.y > b.y ? a.y : b.y;
  if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) {
    return false;
  }

  const px = p.x - a.x;
  const py = p.y - a.y;

  // Exact collinearity test: cross((b - a), (p - a)) === 0
  if (dx * py - dy * px !== 0) {
    return false;
  }

  // Strict interior test: 0 < dot(p - a, b - a) < |b - a|^2
  const dot = px * dx + py * dy;
  const lenSq = dx * dx + dy * dy;
  return dot > 0 && dot < lenSq;
}

/**
 * Compiles a CircuitDocument into an MNA-ready netlist with full T-junction
 * wire splitting and automatic ground selection when no ground part is placed.
 */
export function compileNetlist(doc: CircuitDocument): CompiledNetlist {
  const warnings: string[] = [];
  const junctionMap = new Map<string, WirePoint>();

  const registerPoint = (pt: WirePoint): string => {
    const ix = Math.round(pt.x);
    const iy = Math.round(pt.y);
    const nx = ix === 0 ? 0 : ix;
    const ny = iy === 0 ? 0 : iy;
    const key = `${nx},${ny}`;
    if (!junctionMap.has(key)) {
      junctionMap.set(key, { x: nx, y: ny });
    }
    return key;
  };

  // 1. Collect all component pin positions.
  const rawComponents: Array<{
    comp: CircuitComponent;
    pinPositions: Record<string, WirePoint>;
    pinKeys: Record<string, string>;
  }> = [];

  for (const comp of doc.components) {
    const rawPins = getComponentPinPositions(comp);
    const pinPositions: Record<string, WirePoint> = {};
    const pinKeys: Record<string, string> = {};
    for (const [pinId, pt] of Object.entries(rawPins)) {
      const key = registerPoint(pt);
      pinPositions[pinId] = junctionMap.get(key)!;
      pinKeys[pinId] = key;
    }
    rawComponents.push({ comp, pinPositions, pinKeys });
  }

  // 2. Collect all wire polyline vertices as candidate junction points.
  for (const wire of doc.wires) {
    for (const pt of wire.points) {
      registerPoint(pt);
    }
  }

  const allJunctionPoints = Array.from(junctionMap.values());
  const allCoordKeys = Array.from(junctionMap.keys());

  // 3. Assign integer MNA node indices; node 0 is ALWAYS ground.
  const coordToNode = new Map<string, number>();
  const nodeRepresentativeKey: string[] = [];
  let autoGrounded = false;

  const groundKeys = new Set<string>();
  for (const item of rawComponents) {
    if (item.comp.type === 'ground') {
      const gndKey = item.pinKeys.gnd;
      if (gndKey !== undefined) {
        groundKeys.add(gndKey);
      }
    }
  }

  const isImplicitGroundType = (type: string): boolean =>
    type === 'clock' ||
    type === 'logic_input' ||
    type === 'not_gate' ||
    type === 'and_gate' ||
    type === 'or_gate' ||
    type === 'nand_gate' ||
    type === 'nor_gate' ||
    type === 'xor_gate' ||
    type === 'd_flipflop' ||
    type === 'logic_led' ||
    type === 'seven_seg';

  if (groundKeys.size > 0) {
    let firstGndKey = '';
    for (const gKey of groundKeys) {
      if (!firstGndKey) {
        firstGndKey = gKey;
      }
      coordToNode.set(gKey, 0);
    }
    nodeRepresentativeKey.push(firstGndKey);
  } else if (rawComponents.some((item) => isImplicitGroundType(item.comp.type))) {
    // Digital logic and clock parts have an internal 0 V reference to node 0.
    // Never hijack one of their signal pins as ground.
    nodeRepresentativeKey.push('GND');
    autoGrounded = true;
    warnings.push(
      'No ground component found — using implicit 0 V reference for digital/clock components.',
    );
  } else if (allCoordKeys.length > 0) {
    // Auto-ground fallback: prefer negative pin of first voltage/current source.
    let chosenKey: string | undefined;
    let chosenLabel = '';

    for (const item of rawComponents) {
      const t = item.comp.type;
      if (t === 'dc_voltage' || t === 'ac_voltage' || t === 'dc_current') {
        const pinId =
          item.pinKeys.n !== undefined
            ? 'n'
            : item.pinKeys.b !== undefined
              ? 'b'
              : item.pinKeys.gnd !== undefined
                ? 'gnd'
                : undefined;
        if (pinId) {
          chosenKey = item.pinKeys[pinId];
          chosenLabel = `${item.comp.label}.${pinId}`;
          break;
        }
      }
    }

    // Fallback to any component's negative/reference/lowest-index pin.
    if (!chosenKey && rawComponents.length > 0) {
      const fallbackPins = ['gnd', 'n', 'b', 's', 'e', 'c2', 'p2'];
      for (const item of rawComponents) {
        for (const p of fallbackPins) {
          if (item.pinKeys[p] !== undefined) {
            chosenKey = item.pinKeys[p];
            chosenLabel = `${item.comp.label}.${p}`;
            break;
          }
        }
        if (chosenKey) break;
      }
    }

    if (!chosenKey && rawComponents.length > 0) {
      const first = rawComponents[0];
      const firstPinId = Object.keys(first.pinKeys)[0];
      if (firstPinId) {
        chosenKey = first.pinKeys[firstPinId];
        chosenLabel = `${first.comp.label}.${firstPinId}`;
      }
    }

    if (!chosenKey) {
      chosenKey = allCoordKeys[0];
      chosenLabel = `node(${chosenKey})`;
    }

    coordToNode.set(chosenKey, 0);
    nodeRepresentativeKey.push(chosenKey);
    autoGrounded = true;
    warnings.push(
      `No ground component found — auto-grounded ${chosenLabel} to 0 V.`,
    );
  }

  let nextNode = 1;
  for (const key of allCoordKeys) {
    if (!coordToNode.has(key)) {
      coordToNode.set(key, nextNode);
      nodeRepresentativeKey.push(key);
      nextNode++;
    }
  }
  const nodeCount = nextNode - 1;

  // 4. Finalize compiled components with MNA node indices.
  const components: CompiledComponent[] = rawComponents.map((item) => {
    const pinNodes: Record<string, number> = {};
    for (const [pinId, key] of Object.entries(item.pinKeys)) {
      pinNodes[pinId] = coordToNode.get(key) ?? 0;
    }
    return {
      comp: item.comp,
      pinPositions: item.pinPositions,
      pinKeys: item.pinKeys,
      pinNodes,
    };
  });

  // 5. Split wire polyline segments at any interior component pin or wire vertex.
  const wireSubSegments: WireSubSegment[] = [];
  const wires: CompiledWire[] = [];

  for (const wire of doc.wires) {
    if (wire.points.length === 0) {
      continue;
    }
    const firstKey = coordKey(wire.points[0].x, wire.points[0].y);
    const lastPt = wire.points[wire.points.length - 1];
    const lastKey = coordKey(lastPt.x, lastPt.y);

    const compiledSegments: CompiledWireSegment[] = [];

    for (let s = 0; s < wire.points.length - 1; s++) {
      const a = junctionMap.get(coordKey(wire.points[s].x, wire.points[s].y))!;
      const b = junctionMap.get(
        coordKey(wire.points[s + 1].x, wire.points[s + 1].y),
      )!;
      const aKey = coordKey(a.x, a.y);
      const bKey = coordKey(b.x, b.y);
      const aNode = coordToNode.get(aKey) ?? 0;
      const bNode = coordToNode.get(bKey) ?? 0;

      const subSegmentIndices: number[] = [];

      if (a.x !== b.x || a.y !== b.y) {
        // Find all interior junction points lying strictly on (a, b).
        const interior: Array<{ pt: WirePoint; distSq: number }> = [];
        for (const cand of allJunctionPoints) {
          if (isPointStrictlyOnSegment(cand, a, b)) {
            const ddx = cand.x - a.x;
            const ddy = cand.y - a.y;
            interior.push({ pt: cand, distSq: ddx * ddx + ddy * ddy });
          }
        }
        interior.sort((u, v) => u.distSq - v.distSq);

        const chain: WirePoint[] = [a, ...interior.map((e) => e.pt), b];
        for (let k = 0; k < chain.length - 1; k++) {
          const p0 = chain[k];
          const p1 = chain[k + 1];
          const k0 = coordKey(p0.x, p0.y);
          const k1 = coordKey(p1.x, p1.y);
          if (k0 === k1) {
            continue;
          }
          const idx = wireSubSegments.length;
          wireSubSegments.push({
            wireId: wire.id,
            segmentIndex: s,
            startKey: k0,
            endKey: k1,
            startNode: coordToNode.get(k0) ?? 0,
            endNode: coordToNode.get(k1) ?? 0,
            start: p0,
            end: p1,
          });
          subSegmentIndices.push(idx);
        }
      }

      compiledSegments.push({
        segmentIndex: s,
        startKey: aKey,
        endKey: bKey,
        startNode: aNode,
        endNode: bNode,
        subSegmentIndices,
      });
    }

    wires.push({
      id: wire.id,
      startKey: firstKey,
      endKey: lastKey,
      startNode: coordToNode.get(firstKey) ?? 0,
      endNode: coordToNode.get(lastKey) ?? 0,
      segments: compiledSegments,
    });
  }

  return {
    nodeCount,
    coordToNode,
    allCoordKeys,
    nodeRepresentativeKey,
    autoGrounded,
    warnings,
    components,
    wireSubSegments,
    wires,
  };
}
