import { COMPONENT_CATALOG, getComponentPinPositions } from '../engine/componentCatalog';
import {
  GRID_PX,
  type CircuitComponent,
  type CircuitDocument,
  type Wire,
  type WirePoint,
} from '../engine/types';

export interface Camera {
  /** Screen X pixel position of world origin (0, 0). */
  x: number;
  /** Screen Y pixel position of world origin (0, 0). */
  y: number;
  /** Scale multiplier where 1.0 means 1 grid unit = GRID_PX (20) screen pixels. */
  zoom: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface Rect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface PinHit {
  componentId: string;
  pinId: string;
  grid: WirePoint;
  screen: ScreenPoint;
  distance: number;
}

export interface WireHit {
  wireId: string;
  segmentIndex: number;
  distance: number;
  closestGrid: WirePoint;
}

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4.0;

export function normalizeZero(n: number): number {
  return n === 0 ? 0 : n;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function gridKey(x: number, y: number): string {
  return `${normalizeZero(Math.round(x))},${normalizeZero(Math.round(y))}`;
}

export function gridToWorld(pt: WirePoint): ScreenPoint {
  return { x: pt.x * GRID_PX, y: pt.y * GRID_PX };
}

export function gridToScreen(pt: WirePoint, camera: Camera): ScreenPoint {
  return {
    x: camera.x + pt.x * GRID_PX * camera.zoom,
    y: camera.y + pt.y * GRID_PX * camera.zoom,
  };
}

export function screenToGrid(sx: number, sy: number, camera: Camera): WirePoint {
  return {
    x: (sx - camera.x) / (GRID_PX * camera.zoom),
    y: (sy - camera.y) / (GRID_PX * camera.zoom),
  };
}

export function snapToGrid(pt: WirePoint): WirePoint {
  return {
    x: normalizeZero(Math.round(pt.x)),
    y: normalizeZero(Math.round(pt.y)),
  };
}

export function zoomAtPoint(
  camera: Camera,
  screenX: number,
  screenY: number,
  factor: number,
  minZoom = MIN_ZOOM,
  maxZoom = MAX_ZOOM,
): Camera {
  const nextZoom = clamp(camera.zoom * factor, minZoom, maxZoom);
  const ratio = nextZoom / camera.zoom;
  return {
    x: screenX - (screenX - camera.x) * ratio,
    y: screenY - (screenY - camera.y) * ratio,
    zoom: nextZoom,
  };
}

/**
 * Axis-aligned bounding box of a placed component in grid units.
 */
export function getComponentBounds(comp: CircuitComponent, paddingGrid = 0.25): Rect {
  const entry = COMPONENT_CATALOG[comp.type];
  const halfW =
    comp.rotation === 90 || comp.rotation === 270
      ? entry.heightGrid / 2
      : entry.widthGrid / 2;
  const halfH =
    comp.rotation === 90 || comp.rotation === 270
      ? entry.widthGrid / 2
      : entry.heightGrid / 2;

  let minX = comp.x - halfW;
  let maxX = comp.x + halfW;
  let minY = comp.y - halfH;
  let maxY = comp.y + halfH;

  // Ensure all pin positions are enclosed as well
  const pins = getComponentPinPositions(comp);
  for (const pt of Object.values(pins)) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  return {
    minX: minX - paddingGrid,
    minY: minY - paddingGrid,
    maxX: maxX + paddingGrid,
    maxY: maxY + paddingGrid,
  };
}

export function getCircuitBounds(doc: CircuitDocument): Rect | null {
  if (doc.components.length === 0 && doc.wires.length === 0) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const comp of doc.components) {
    const b = getComponentBounds(comp, 0.8);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  }

  for (const wire of doc.wires) {
    for (const pt of wire.points) {
      if (pt.x - 0.5 < minX) minX = pt.x - 0.5;
      if (pt.y - 0.5 < minY) minY = pt.y - 0.5;
      if (pt.x + 0.5 > maxX) maxX = pt.x + 0.5;
      if (pt.y + 0.5 > maxY) maxY = pt.y + 0.5;
    }
  }

  if (!Number.isFinite(minX)) return null;
  return { minX, minY, maxX, maxY };
}

export function fitCircuitToViewport(
  doc: CircuitDocument,
  viewportWidth: number,
  viewportHeight: number,
  paddingPx = 64,
): Camera {
  const w = Math.max(120, viewportWidth);
  const h = Math.max(120, viewportHeight);
  const bounds = getCircuitBounds(doc);

  if (!bounds) {
    return { x: w / 2, y: h / 2, zoom: 1.25 };
  }

  const worldW = Math.max(4, bounds.maxX - bounds.minX) * GRID_PX;
  const worldH = Math.max(4, bounds.maxY - bounds.minY) * GRID_PX;
  const availW = Math.max(80, w - paddingPx * 2);
  const availH = Math.max(80, h - paddingPx * 2);

  const zoom = clamp(Math.min(availW / worldW, availH / worldH), 0.35, 2.2);
  const centerX = ((bounds.minX + bounds.maxX) / 2) * GRID_PX;
  const centerY = ((bounds.minY + bounds.maxY) / 2) * GRID_PX;

  return {
    x: w / 2 - centerX * zoom,
    y: h / 2 - centerY * zoom,
    zoom,
  };
}

export function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { distance: number; t: number; cx: number; cy: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-12) {
    return { distance: Math.hypot(px - x1, py - y1), t: 0, cx: x1, cy: y1 };
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return { distance: Math.hypot(px - cx, py - cy), t, cx, cy };
}

export function findPinAtScreen(
  components: CircuitComponent[],
  sx: number,
  sy: number,
  camera: Camera,
  thresholdPx = 12,
): PinHit | null {
  let best: PinHit | null = null;
  for (let i = components.length - 1; i >= 0; i--) {
    const comp = components[i];
    const pins = getComponentPinPositions(comp);
    for (const [pinId, pt] of Object.entries(pins)) {
      const sp = gridToScreen(pt, camera);
      const dist = Math.hypot(sx - sp.x, sy - sp.y);
      if (dist <= thresholdPx && (!best || dist < best.distance)) {
        best = {
          componentId: comp.id,
          pinId,
          grid: pt,
          screen: sp,
          distance: dist,
        };
      }
    }
  }
  return best;
}

/**
 * Returns true if clicking the body of this component toggles its interactive state.
 */
export function isInteractiveToggle(comp: CircuitComponent): boolean {
  return (
    comp.type === 'spst_switch' ||
    comp.type === 'spdt_switch' ||
    comp.type === 'logic_input'
  );
}

/**
 * Hit-test the interactive toggle region (center body) of switches / logic inputs.
 */
export function hitTestInteractiveBody(
  comp: CircuitComponent,
  sx: number,
  sy: number,
  camera: Camera,
): boolean {
  if (!isInteractiveToggle(comp)) return false;
  const center = gridToScreen({ x: comp.x, y: comp.y }, camera);
  const radius = Math.max(14, 1.05 * GRID_PX * camera.zoom);
  return Math.hypot(sx - center.x, sy - center.y) <= radius;
}

export function findComponentAtScreen(
  components: CircuitComponent[],
  sx: number,
  sy: number,
  camera: Camera,
  paddingPx = 6,
): CircuitComponent | null {
  const g = screenToGrid(sx, sy, camera);
  const padGrid = paddingPx / (GRID_PX * camera.zoom);

  for (let i = components.length - 1; i >= 0; i--) {
    const comp = components[i];
    const b = getComponentBounds(comp, 0.1 + padGrid);
    if (g.x >= b.minX && g.x <= b.maxX && g.y >= b.minY && g.y <= b.maxY) {
      return comp;
    }
  }
  return null;
}

export function findWireAtScreen(
  wires: Wire[],
  sx: number,
  sy: number,
  camera: Camera,
  thresholdPx = 8,
): WireHit | null {
  let best: WireHit | null = null;
  for (let wIdx = wires.length - 1; wIdx >= 0; wIdx--) {
    const wire = wires[wIdx];
    for (let i = 0; i < wire.points.length - 1; i++) {
      const p1 = gridToScreen(wire.points[i], camera);
      const p2 = gridToScreen(wire.points[i + 1], camera);
      const hit = pointToSegmentDistance(sx, sy, p1.x, p1.y, p2.x, p2.y);
      if (hit.distance <= thresholdPx && (!best || hit.distance < best.distance)) {
        best = {
          wireId: wire.id,
          segmentIndex: i,
          distance: hit.distance,
          closestGrid: screenToGrid(hit.cx, hit.cy, camera),
        };
      }
    }
  }
  return best;
}

/**
 * Check whether grid vertex pt lies strictly inside or on segment [a, b].
 */
export function isPointOnSegment(pt: WirePoint, a: WirePoint, b: WirePoint): boolean {
  const cross = (pt.y - a.y) * (b.x - a.x) - (pt.x - a.x) * (b.y - a.y);
  if (Math.abs(cross) > 1e-6) return false;
  const minX = Math.min(a.x, b.x) - 1e-6;
  const maxX = Math.max(a.x, b.x) + 1e-6;
  const minY = Math.min(a.y, b.y) - 1e-6;
  const maxY = Math.max(a.y, b.y) + 1e-6;
  return pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY;
}

/**
 * Orthogonal 2-segment L-shaped Manhattan wire routing between two integer grid points.
 */
export function routeOrthogonalWire(
  start: WirePoint,
  end: WirePoint,
  preferHorizontal = true,
): WirePoint[] {
  const s = snapToGrid(start);
  const e = snapToGrid(end);

  if (s.x === e.x && s.y === e.y) {
    return [s];
  }
  if (s.x === e.x || s.y === e.y) {
    return [s, e];
  }

  const corner: WirePoint = preferHorizontal
    ? { x: e.x, y: s.y }
    : { x: s.x, y: e.y };

  return [s, corner, e];
}

/**
 * Remove consecutive duplicate points and redundant collinear intermediate vertices.
 */
export function simplifyWirePoints(points: WirePoint[]): WirePoint[] {
  if (points.length <= 2) return points.map(snapToGrid);
  const dedup: WirePoint[] = [];
  for (const raw of points) {
    const p = snapToGrid(raw);
    const prev = dedup[dedup.length - 1];
    if (!prev || prev.x !== p.x || prev.y !== p.y) {
      dedup.push(p);
    }
  }
  if (dedup.length <= 2) return dedup;

  const out: WirePoint[] = [dedup[0]];
  for (let i = 1; i < dedup.length - 1; i++) {
    const a = out[out.length - 1];
    const b = dedup[i];
    const c = dedup[i + 1];
    const collinear = (a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y);
    if (!collinear) {
      out.push(b);
    }
  }
  out.push(dedup[dedup.length - 1]);
  return out;
}

export function getWireEndpointsKeySet(
  components: CircuitComponent[],
  wires: Wire[],
): Set<string> {
  const counts = new Map<string, number>();
  const bump = (pt: WirePoint) => {
    const k = gridKey(pt.x, pt.y);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  };

  for (const comp of components) {
    const pins = getComponentPinPositions(comp);
    for (const pt of Object.values(pins)) bump(pt);
  }
  for (const wire of wires) {
    if (wire.points.length === 0) continue;
    bump(wire.points[0]);
    if (wire.points.length > 1) bump(wire.points[wire.points.length - 1]);
  }

  const junctions = new Set<string>();
  for (const [k, count] of counts.entries()) {
    if (count >= 3) junctions.add(k);
  }

  // Also detect T-junctions where a wire endpoint or pin lies strictly on another wire's segment
  const candidatePoints: WirePoint[] = [];
  for (const comp of components) {
    const pins = getComponentPinPositions(comp);
    for (const pt of Object.values(pins)) candidatePoints.push(pt);
  }
  for (const wire of wires) {
    if (wire.points.length > 0) candidatePoints.push(wire.points[0]);
    if (wire.points.length > 1) candidatePoints.push(wire.points[wire.points.length - 1]);
  }

  for (const wire of wires) {
    for (let i = 0; i < wire.points.length - 1; i++) {
      const a = wire.points[i];
      const b = wire.points[i + 1];
      for (const pt of candidatePoints) {
        if ((pt.x === a.x && pt.y === a.y) || (pt.x === b.x && pt.y === b.y)) continue;
        if (isPointOnSegment(pt, a, b)) {
          junctions.add(gridKey(pt.x, pt.y));
        }
      }
    }
  }

  return junctions;
}
