import {
  COMPONENT_CATALOG,
  formatEngineeringValue,
  getComponentPinPositions,
} from '../engine/componentCatalog';
import {
  GRID_PX,
  type CircuitComponent,
  type CircuitDocument,
  type ComponentType,
  type ProbeChannel,
  type Rotation,
  type SimulationSnapshot,
  type WirePoint,
} from '../engine/types';
import {
  clamp,
  getWireEndpointsKeySet,
  gridKey,
  type Camera,
} from './geometry';
import { drawComponentSymbol, voltageToColor } from './symbols';

export type FlowMode = 'conventional' | 'electron';
export type EditorTool = 'select' | 'wire' | 'probe' | 'pan' | 'delete';

export interface WireDraftState {
  start: WirePoint;
  points: WirePoint[];
  end: WirePoint;
}

export interface PlacingGhostState {
  type: ComponentType;
  x: number;
  y: number;
  rotation: Rotation;
  flipX: boolean;
}

export interface RenderOptions {
  width: number;
  height: number;
  dpr: number;
  camera: Camera;
  circuit: CircuitDocument;
  snapshot: SimulationSnapshot | null;
  flowMode: FlowMode;
  showVoltageBadges: boolean;
  dotPhases: Map<string, number>;
  selectedComponentIds: Set<string>;
  selectedWireIds: Set<string>;
  hoveredComponentId: string | null;
  hoveredWireId: string | null;
  hoveredPin: { componentId: string; pinId: string; grid: WirePoint } | null;
  wireDraft: WireDraftState | null;
  placingGhost: PlacingGhostState | null;
  activeTool: EditorTool;
  simTime: number;
}

/**
 * Compute visual dot speed in grid-units/second from signed branch current.
 * Uses logarithmic compression so both µA signals and multi-amp loads animate clearly.
 */
export function currentToDotSpeed(current: number, flowMode: FlowMode): number {
  const absI = Math.abs(current);
  if (!Number.isFinite(absI) || absI < 1e-7) return 0;
  const raw = Math.sign(current) * Math.log10(1 + absI * 1000) * 1.65;
  const capped = clamp(raw, -7.5, 7.5);
  return flowMode === 'electron' ? -capped : capped;
}

/**
 * Advance animated charge-dot phase offsets for every wire segment and component lead.
 */
export function advanceChargePhases(
  phases: Map<string, number>,
  circuit: CircuitDocument,
  snapshot: SimulationSnapshot | null,
  dtSeconds: number,
  flowMode: FlowMode,
): void {
  if (!snapshot) return;
  const dt = clamp(dtSeconds, 0, 0.06);

  for (const wire of circuit.wires) {
    const ws = snapshot.wires[wire.id];
    const segCount = Math.max(0, wire.points.length - 1);
    for (let i = 0; i < segCount; i++) {
      const curr = ws?.segmentCurrents?.[i] ?? ws?.current ?? 0;
      const speed = currentToDotSpeed(curr, flowMode);
      const key = `w:${wire.id}:${i}`;
      const prev = phases.get(key) ?? 0;
      phases.set(key, (prev + speed * dt) % 1000);
    }
  }

  for (const comp of circuit.components) {
    const cs = snapshot.components[comp.id];
    if (!cs) continue;
    const curr = cs.current ?? 0;
    const speed = currentToDotSpeed(curr, flowMode);
    const key = `c:${comp.id}`;
    const prev = phases.get(key) ?? 0;
    phases.set(key, (prev + speed * dt) % 1000);
  }
}

function drawBlueprintGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: Camera,
): void {
  ctx.fillStyle = '#080d14';
  ctx.fillRect(0, 0, width, height);

  const stepPx = GRID_PX * camera.zoom;
  if (stepPx < 6) return;

  const startGx = Math.floor(-camera.x / stepPx) - 1;
  const endGx = Math.ceil((width - camera.x) / stepPx) + 1;
  const startGy = Math.floor(-camera.y / stepPx) - 1;
  const endGy = Math.ceil((height - camera.y) / stepPx) + 1;

  // Minor grid lines when zoomed in enough
  if (stepPx >= 14) {
    ctx.strokeStyle = 'rgba(29, 42, 64, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = startGx; gx <= endGx; gx++) {
      const sx = Math.round(camera.x + gx * stepPx) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let gy = startGy; gy <= endGy; gy++) {
      const sy = Math.round(camera.y + gy * stepPx) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();
  }

  // Major grid lines every 5 grid units
  const majorStartX = Math.floor(startGx / 5) * 5;
  const majorStartY = Math.floor(startGy / 5) * 5;
  ctx.strokeStyle = 'rgba(38, 56, 86, 0.58)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = majorStartX; gx <= endGx; gx += 5) {
    const sx = Math.round(camera.x + gx * stepPx) + 0.5;
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, height);
  }
  for (let gy = majorStartY; gy <= endGy; gy += 5) {
    const sy = Math.round(camera.y + gy * stepPx) + 0.5;
    ctx.moveTo(0, sy);
    ctx.lineTo(width, sy);
  }
  ctx.stroke();

  // Crisp subtle blueprint dots at grid intersections
  if (stepPx >= 11) {
    ctx.fillStyle = 'rgba(71, 98, 138, 0.42)';
    const dotSize = stepPx >= 24 ? 1.8 : 1.3;
    for (let gx = startGx; gx <= endGx; gx++) {
      const sx = camera.x + gx * stepPx;
      for (let gy = startGy; gy <= endGy; gy++) {
        const sy = camera.y + gy * stepPx;
        ctx.fillRect(sx - dotSize / 2, sy - dotSize / 2, dotSize, dotSize);
      }
    }
  }
}

function drawChargeDotsAlongSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  phaseGrid: number,
  current: number,
  flowMode: FlowMode,
): void {
  const absI = Math.abs(current);
  if (absI < 1e-7) return;

  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenPx = Math.hypot(dx, dy);
  if (lenPx < 8) return;

  const spacingPx = GRID_PX * 1.15;
  const phasePx = ((phaseGrid * GRID_PX) % spacingPx + spacingPx) % spacingPx;
  const ux = dx / lenPx;
  const uy = dy / lenPx;

  const glowAlpha = clamp(0.35 + Math.log10(1 + absI * 1000) * 0.16, 0.35, 0.95);
  const dotRadius = flowMode === 'electron' ? 2.8 : 2.9;
  const coreColor = flowMode === 'electron' ? '#fde047' : '#facc15';
  const haloColor = flowMode === 'electron' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(250, 204, 21, 0.55)';

  ctx.save();
  for (let d = phasePx; d < lenPx; d += spacingPx) {
    const px = x1 + ux * d;
    const py = y1 + uy * d;
    // Soft glow halo
    ctx.fillStyle = haloColor;
    ctx.globalAlpha = glowAlpha * 0.55;
    ctx.beginPath();
    ctx.arc(px, py, dotRadius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Bright core dot
    ctx.fillStyle = coreColor;
    ctx.globalAlpha = glowAlpha;
    ctx.beginPath();
    ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function getComponentValueTag(comp: CircuitComponent): string | null {
  switch (comp.type) {
    case 'dc_voltage':
      return formatEngineeringValue(comp.params.voltage ?? 0, 'V', 3);
    case 'ac_voltage':
      return `${formatEngineeringValue(comp.params.amplitude ?? 0, 'V', 2)} · ${formatEngineeringValue(comp.params.frequency ?? 0, 'Hz', 2)}`;
    case 'dc_current':
      return formatEngineeringValue(comp.params.current ?? 0, 'A', 3);
    case 'clock':
      return formatEngineeringValue(comp.params.frequency ?? 1, 'Hz', 2);
    case 'resistor':
      return formatEngineeringValue(comp.params.resistance ?? 1000, 'Ω', 3);
    case 'potentiometer':
      return `${formatEngineeringValue(comp.params.resistance ?? 10000, 'Ω', 2)} (${Math.round((comp.params.wiper ?? 0.5) * 100)}%)`;
    case 'capacitor':
      return formatEngineeringValue(comp.params.capacitance ?? 1e-5, 'F', 2);
    case 'inductor':
      return formatEngineeringValue(comp.params.inductance ?? 0.01, 'H', 2);
    case 'lamp':
      return `${formatEngineeringValue(comp.params.ratedPower ?? 1, 'W', 2)}`;
    case 'fuse':
      return `${formatEngineeringValue(comp.params.ratedCurrent ?? 0.5, 'A', 2)}`;
    case 'zener':
      return `Vz=${formatEngineeringValue(comp.params.vz ?? 5.1, 'V', 2)}`;
    case 'transformer':
      return `1:${Number((comp.params.ratio ?? 0.5).toPrecision(2))}`;
    case 'npn_bjt':
    case 'pnp_bjt':
      return `β=${Math.round(comp.params.beta ?? 100)}`;
    default:
      return null;
  }
}

function drawComponentLabel(
  ctx: CanvasRenderingContext2D,
  comp: CircuitComponent,
): void {
  if (comp.type === 'ground') return;
  const entry = COMPONENT_CATALOG[comp.type];
  const halfH =
    comp.rotation === 90 || comp.rotation === 270
      ? entry.widthGrid / 2
      : entry.heightGrid / 2;
  const halfW =
    comp.rotation === 90 || comp.rotation === 270
      ? entry.heightGrid / 2
      : entry.widthGrid / 2;

  const isVertical = comp.rotation === 90 || comp.rotation === 270 || entry.heightGrid > entry.widthGrid;
  const valTag = getComponentValueTag(comp);

  ctx.save();
  ctx.textBaseline = 'middle';
  if (isVertical) {
    const x = comp.x * GRID_PX + halfW * GRID_PX + 10;
    const y = comp.y * GRID_PX;
    ctx.textAlign = 'left';
    ctx.font = '600 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(comp.label, x, valTag ? y - 6 : y);
    if (valTag) {
      ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(valTag, x, y + 6);
    }
  } else {
    const x = comp.x * GRID_PX;
    const y = comp.y * GRID_PX - halfH * GRID_PX - 11;
    ctx.textAlign = 'center';
    ctx.font = '600 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(comp.label, x, valTag ? y - 9 : y);
    if (valTag) {
      ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(valTag, x, y + 2);
    }
  }
  ctx.restore();
}

function drawVoltageBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  voltage: number,
): void {
  const label = formatEngineeringValue(voltage, 'V', 2);
  ctx.save();
  ctx.font = '600 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  const tw = ctx.measureText(label).width;
  const bw = tw + 8;
  const bh = 14;
  const bx = x - bw / 2;
  const by = y - bh - 7;

  const col = voltageToColor(voltage);
  ctx.fillStyle = 'rgba(7, 11, 17, 0.9)';
  ctx.strokeStyle = col;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = col;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, by + bh / 2 + 0.5);
  ctx.restore();
}

export function renderSchematic(
  ctx: CanvasRenderingContext2D,
  opts: RenderOptions,
): void {
  const {
    width,
    height,
    dpr,
    camera,
    circuit,
    snapshot,
    flowMode,
    showVoltageBadges,
    dotPhases,
    selectedComponentIds,
    selectedWireIds,
    hoveredComponentId,
    hoveredWireId,
    hoveredPin,
    wireDraft,
    placingGhost,
    activeTool,
    simTime,
  } = opts;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Blueprint dark background + grid
  drawBlueprintGrid(ctx, width, height, camera);

  // Enter world coordinate space (1 grid unit = GRID_PX px)
  ctx.save();
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.zoom, camera.zoom);

  // Lookup active probe colors per component / pin / wire
  const probePinColors = new Map<string, string[]>();
  const probeCompColors = new Map<string, string[]>();
  const probeWireColors = new Map<string, string[]>();

  for (const probe of (circuit.probes ?? []) as ProbeChannel[]) {
    if (probe.targetKind === 'node') {
      if (probe.componentPinId) {
        const key = `${probe.targetId}:${probe.componentPinId}`;
        const list = probePinColors.get(key) ?? [];
        list.push(probe.color);
        probePinColors.set(key, list);
      } else {
        const list = probeCompColors.get(probe.targetId) ?? [];
        list.push(probe.color);
        probeCompColors.set(probe.targetId, list);
      }
    } else if (probe.targetKind === 'component') {
      const list = probeCompColors.get(probe.targetId) ?? [];
      list.push(probe.color);
      probeCompColors.set(probe.targetId, list);
    } else if (probe.targetKind === 'wire') {
      const list = probeWireColors.get(probe.targetId) ?? [];
      list.push(probe.color);
      probeWireColors.set(probe.targetId, list);
    }
  }

  // 2. Wires with voltage gradients + selection highlights + charge dots
  for (const wire of circuit.wires) {
    if (wire.points.length < 2) continue;
    const isSelected = selectedWireIds.has(wire.id);
    const isHovered = hoveredWireId === wire.id;
    const ws = snapshot?.wires[wire.id];
    const probeCols = probeWireColors.get(wire.id);

    // Glow under selected / hovered / probed wire
    if (isSelected || isHovered || (probeCols && probeCols.length > 0)) {
      ctx.save();
      ctx.strokeStyle = isSelected
        ? 'rgba(34, 211, 238, 0.45)'
        : probeCols?.[0]
          ? probeCols[0]
          : 'rgba(125, 211, 252, 0.28)';
      ctx.globalAlpha = isSelected ? 0.55 : probeCols?.[0] ? 0.35 : 0.4;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(wire.points[0].x * GRID_PX, wire.points[0].y * GRID_PX);
      for (let i = 1; i < wire.points.length; i++) {
        ctx.lineTo(wire.points[i].x * GRID_PX, wire.points[i].y * GRID_PX);
      }
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < wire.points.length - 1; i++) {
      const p1 = wire.points[i];
      const p2 = wire.points[i + 1];
      const x1 = p1.x * GRID_PX;
      const y1 = p1.y * GRID_PX;
      const x2 = p2.x * GRID_PX;
      const y2 = p2.y * GRID_PX;

      const v1 = ws?.segmentVoltages?.[i] ?? ws?.startVoltage ?? 0;
      const v2 = ws?.segmentVoltages?.[i + 1] ?? ws?.endVoltage ?? v1;
      const curr = ws?.segmentCurrents?.[i] ?? ws?.current ?? 0;

      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, voltageToColor(v1));
      grad.addColorStop(1, voltageToColor(v2));

      ctx.save();
      ctx.strokeStyle = isSelected ? '#22d3ee' : grad;
      ctx.lineWidth = isSelected ? 3.2 : 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();

      const phase = dotPhases.get(`w:${wire.id}:${i}`) ?? 0;
      drawChargeDotsAlongSegment(ctx, x1, y1, x2, y2, phase, curr, flowMode);
    }
  }

  // 3. Solder junction dots (3+ connections or T-junctions)
  const junctions = getWireEndpointsKeySet(circuit.components, circuit.wires);
  for (const jKey of junctions) {
    const [gx, gy] = jKey.split(',').map(Number);
    ctx.save();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(gx * GRID_PX, gy * GRID_PX, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#080d14';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Component symbols + component lead charge dots + labels
  for (const comp of circuit.components) {
    const sim = snapshot?.components[comp.id];
    const isSelected = selectedComponentIds.has(comp.id);
    const isHovered = hoveredComponentId === comp.id;

    drawComponentSymbol(ctx, comp, sim, {
      selected: isSelected,
      hovered: isHovered,
      simTime,
    });

    // Subtle charge dots across simple 2-pin branch component leads
    if (sim && Math.abs(sim.current ?? 0) > 1e-6) {
      const pins = getComponentPinPositions(comp);
      const pinKeys = Object.keys(pins);
      if (pinKeys.length === 2) {
        const pA = pins[pinKeys[0]];
        const pB = pins[pinKeys[1]];
        const phase = dotPhases.get(`c:${comp.id}`) ?? 0;
        drawChargeDotsAlongSegment(
          ctx,
          pA.x * GRID_PX,
          pA.y * GRID_PX,
          pB.x * GRID_PX,
          pB.y * GRID_PX,
          phase,
          sim.current,
          flowMode,
        );
      }
    }

    // Active component probe ring indicator
    const compProbeCols = probeCompColors.get(comp.id);
    if (compProbeCols && compProbeCols.length > 0) {
      ctx.save();
      ctx.strokeStyle = compProbeCols[0];
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(comp.x * GRID_PX, comp.y * GRID_PX, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawComponentLabel(ctx, comp);
  }

  // 5. Pins (terminal dots, hover rings, probe rings, optional voltage badges)
  const badgedNodes = new Set<string>();
  for (const comp of circuit.components) {
    const pins = getComponentPinPositions(comp);
    const sim = snapshot?.components[comp.id];
    for (const [pinId, pt] of Object.entries(pins)) {
      const px = pt.x * GRID_PX;
      const py = pt.y * GRID_PX;
      const v = sim?.pinVoltages?.[pinId] ?? snapshot?.pinVoltages?.[comp.id]?.[pinId] ?? 0;
      const isPinHovered =
        hoveredPin?.componentId === comp.id && hoveredPin?.pinId === pinId;
      const probeCols = probePinColors.get(`${comp.id}:${pinId}`);

      if (isPinHovered) {
        ctx.save();
        ctx.fillStyle =
          activeTool === 'probe'
            ? 'rgba(250, 204, 21, 0.35)'
            : 'rgba(34, 211, 238, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (probeCols && probeCols.length > 0) {
        probeCols.forEach((col, idx) => {
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(px, py, 6.5 + idx * 3.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      }

      // Pin dot
      ctx.save();
      ctx.fillStyle = voltageToColor(v);
      ctx.beginPath();
      ctx.arc(px, py, isPinHovered ? 4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#080d14';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Node voltage badge (deduped per grid location)
      if (showVoltageBadges && snapshot) {
        const nk = gridKey(pt.x, pt.y);
        if (!badgedNodes.has(nk)) {
          badgedNodes.add(nk);
          drawVoltageBadge(ctx, px, py, v);
        }
      }
    }
  }

  // 6. Wire drawing L-shaped orthogonal preview
  if (wireDraft && wireDraft.points.length >= 2) {
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(wireDraft.points[0].x * GRID_PX, wireDraft.points[0].y * GRID_PX);
    for (let i = 1; i < wireDraft.points.length; i++) {
      ctx.lineTo(wireDraft.points[i].x * GRID_PX, wireDraft.points[i].y * GRID_PX);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    for (const pt of [wireDraft.start, wireDraft.end]) {
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(pt.x * GRID_PX, pt.y * GRID_PX, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 7. Placing component ghost preview
  if (placingGhost) {
    const ghostComp: CircuitComponent = {
      id: '__ghost__',
      type: placingGhost.type,
      label: COMPONENT_CATALOG[placingGhost.type].prefix,
      x: placingGhost.x,
      y: placingGhost.y,
      rotation: placingGhost.rotation,
      flipX: placingGhost.flipX,
      params: Object.fromEntries(
        COMPONENT_CATALOG[placingGhost.type].params.map((p) => [p.key, p.defaultValue]),
      ),
    };
    drawComponentSymbol(ctx, ghostComp, undefined, { ghost: true, hovered: true });
  }

  ctx.restore(); // exit world space
  ctx.restore(); // reset transform
}
