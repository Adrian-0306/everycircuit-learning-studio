import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createDefaultComponent,
  getComponentPinPositions,
} from '../../engine/componentCatalog';
import { CircuitSolver } from '../../engine/mna';
import type {
  CircuitComponent,
  CircuitDocument,
  ComponentType,
  ProbeChannel,
  Rotation,
  SimulationSnapshot,
  Wire,
  WirePoint,
} from '../../engine/types';
import {
  clamp,
  findComponentAtScreen,
  findPinAtScreen,
  findWireAtScreen,
  fitCircuitToViewport,
  hitTestInteractiveBody,
  isInteractiveToggle,
  routeOrthogonalWire,
  screenToGrid,
  simplifyWirePoints,
  snapToGrid,
  zoomAtPoint,
  type Camera,
} from '../../canvas/geometry';
import {
  advanceChargePhases,
  renderSchematic,
  type EditorTool,
  type FlowMode,
  type WireDraftState,
} from '../../canvas/renderer';
import { ComponentPalette } from './ComponentPalette';
import { InspectorPanel } from './InspectorPanel';
import { Oscilloscope, type ScopeSample } from './Oscilloscope';
import { SimulatorToolbar, type PresetOption } from './SimulatorToolbar';

export interface SimulatorWorkspaceProps {
  mode?: 'sandbox' | 'embedded';
  initialCircuit?: CircuitDocument;
  circuitKey?: string;
  onSnapshot?: (snapshot: SimulationSnapshot, circuit: CircuitDocument) => void;
  availablePresets?: Array<{
    id: string;
    name: string;
    category: string;
    circuit: CircuitDocument;
  }>;
  compact?: boolean;
  onSaveCustomCircuit?: (circuit: CircuitDocument) => void;
}

const PROBE_COLORS = [
  '#22d3ee', // cyan
  '#facc15', // yellow
  '#10b981', // emerald
  '#f472b6', // pink
  '#a78bfa', // violet
  '#fb923c', // orange
  '#38bdf8', // sky
  '#f87171', // coral
];

const MAX_TRACE_POINTS = 1200;
const MAX_HISTORY = 60;

function cloneDoc(doc: CircuitDocument): CircuitDocument {
  return JSON.parse(JSON.stringify(doc)) as CircuitDocument;
}

function createEmptyCircuit(): CircuitDocument {
  return {
    id: `custom_${Date.now()}`,
    name: 'Untitled Circuit',
    components: [],
    wires: [],
    probes: [],
    stepSize: 1e-4,
    timeScale: 1,
  };
}

function nextRotation(r: Rotation): Rotation {
  return (((r + 90) % 360) as Rotation);
}

function readProbeValue(
  probe: ProbeChannel,
  snapshot: SimulationSnapshot,
): number | null {
  if (probe.targetKind === 'component') {
    const cs = snapshot.components[probe.targetId];
    if (!cs) return null;
    if (probe.metric === 'voltage') return cs.voltage;
    if (probe.metric === 'current') return cs.current;
    return cs.power;
  }
  if (probe.targetKind === 'wire') {
    const ws = snapshot.wires[probe.targetId];
    if (!ws) return null;
    if (probe.metric === 'current') return ws.current;
    return ws.startVoltage;
  }
  // node target
  if (probe.componentPinId) {
    const pv =
      snapshot.components[probe.targetId]?.pinVoltages?.[probe.componentPinId] ??
      snapshot.pinVoltages?.[probe.targetId]?.[probe.componentPinId];
    return typeof pv === 'number' ? pv : null;
  }
  const nv = snapshot.nodeVoltages[probe.targetId];
  return typeof nv === 'number' ? nv : null;
}

function makeWireId(existing: Wire[]): string {
  const used = new Set(existing.map((w) => w.id));
  let idx = existing.length + 1;
  while (used.has(`w_${idx}`)) idx++;
  return `w_${idx}`;
}

function makeProbeId(existing: ProbeChannel[]): string {
  const used = new Set(existing.map((p) => p.id));
  let idx = existing.length + 1;
  while (used.has(`ch_${idx}`)) idx++;
  return `ch_${idx}`;
}

export const SimulatorWorkspace: React.FC<SimulatorWorkspaceProps> = ({
  mode = 'sandbox',
  initialCircuit,
  circuitKey,
  onSnapshot,
  availablePresets,
  compact = false,
  onSaveCustomCircuit,
}) => {
  const startingCircuit = useMemo(
    () => (initialCircuit ? cloneDoc(initialCircuit) : createEmptyCircuit()),
    // Only evaluate once per mount; circuitKey effect handles switches cleanly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [circuit, setCircuit] = useState<CircuitDocument>(startingCircuit);
  const [snapshot, setSnapshot] = useState<SimulationSnapshot | null>(null);
  const [running, setRunning] = useState(true);
  const [simSpeed, setSimSpeed] = useState(1);
  const [flowMode, setFlowMode] = useState<FlowMode>('conventional');
  const [showVoltageBadges, setShowVoltageBadges] = useState(false);
  const [activeTool, setActiveTool] = useState<EditorTool>('select');
  const [placingType, setPlacingType] = useState<ComponentType | null>(null);
  const [placingRotation, setPlacingRotation] = useState<Rotation>(0);
  const [placingFlipX, setPlacingFlipX] = useState(false);
  const [selectedCompIds, setSelectedCompIds] = useState<Set<string>>(new Set());
  const [selectedWireIds, setSelectedWireIds] = useState<Set<string>>(new Set());
  const [scopeExpanded, setScopeExpanded] = useState(
    (startingCircuit.probes?.length ?? 0) > 0,
  );
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Imperative refs for 60 FPS animation loop & pointer interactions
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const viewportSizeRef = useRef({ width: 800, height: 500 });
  const cameraRef = useRef<Camera>({ x: 400, y: 250, zoom: 1.2 });
  const solverRef = useRef<CircuitSolver | null>(null);
  const circuitRef = useRef<CircuitDocument>(startingCircuit);
  const snapshotRef = useRef<SimulationSnapshot | null>(null);
  const dotPhasesRef = useRef<Map<string, number>>(new Map());
  const tracesRef = useRef<Map<string, ScopeSample[]>>(new Map());
  const runningRef = useRef(running);
  const simSpeedRef = useRef(simSpeed);
  const flowModeRef = useRef(flowMode);
  const showBadgesRef = useRef(showVoltageBadges);
  const activeToolRef = useRef(activeTool);
  const selectedCompIdsRef = useRef(selectedCompIds);
  const selectedWireIdsRef = useRef(selectedWireIds);
  const placingRef = useRef<{
    type: ComponentType | null;
    rotation: Rotation;
    flipX: boolean;
    grid: WirePoint;
  }>({ type: null, rotation: 0, flipX: false, grid: { x: 0, y: 0 } });
  const onSnapshotRef = useRef(onSnapshot);

  // Hover & drag refs
  const hoveredCompIdRef = useRef<string | null>(null);
  const hoveredWireIdRef = useRef<string | null>(null);
  const hoveredPinRef = useRef<{
    componentId: string;
    pinId: string;
    grid: WirePoint;
  } | null>(null);
  const wireDraftRef = useRef<WireDraftState | null>(null);
  const preferHorizWireRef = useRef(true);
  const dragActionRef = useRef<
    | null
    | {
        kind: 'pan';
        startX: number;
        startY: number;
        startCamX: number;
        startCamY: number;
      }
    | {
        kind: 'move';
        componentId: string;
        startGrid: WirePoint;
        origX: number;
        origY: number;
        moved: boolean;
        beforeDoc: CircuitDocument;
      }
  >(null);

  // Undo / Redo stacks
  const undoStackRef = useRef<CircuitDocument[]>([]);
  const redoStackRef = useRef<CircuitDocument[]>([]);
  const lastLoadedKeyRef = useRef<string | undefined>(circuitKey);

  // Keep refs synchronized with React state
  useEffect(() => {
    circuitRef.current = circuit;
  }, [circuit]);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);
  useEffect(() => {
    simSpeedRef.current = simSpeed;
  }, [simSpeed]);
  useEffect(() => {
    flowModeRef.current = flowMode;
  }, [flowMode]);
  useEffect(() => {
    showBadgesRef.current = showVoltageBadges;
  }, [showVoltageBadges]);
  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);
  useEffect(() => {
    selectedCompIdsRef.current = selectedCompIds;
  }, [selectedCompIds]);
  useEffect(() => {
    selectedWireIdsRef.current = selectedWireIds;
  }, [selectedWireIds]);
  useEffect(() => {
    placingRef.current.type = placingType;
    placingRef.current.rotation = placingRotation;
    placingRef.current.flipX = placingFlipX;
  }, [placingType, placingRotation, placingFlipX]);
  useEffect(() => {
    onSnapshotRef.current = onSnapshot;
  }, [onSnapshot]);

  const syncHistoryMeta = useCallback(() => {
    setHistoryMeta({
      canUndo: undoStackRef.current.length > 0,
      canRedo: redoStackRef.current.length > 0,
    });
  }, []);

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const appendTraceSamples = useCallback(
    (snap: SimulationSnapshot, doc: CircuitDocument) => {
      const probes = doc.probes ?? [];
      if (probes.length === 0) return;
      for (const probe of probes) {
        const val = readProbeValue(probe, snap);
        if (val === null || !Number.isFinite(val)) continue;
        let arr = tracesRef.current.get(probe.id);
        if (!arr) {
          arr = [];
          tracesRef.current.set(probe.id, arr);
        }
        const last = arr[arr.length - 1];
        if (last && Math.abs(snap.time - last.t) < 1e-12) {
          last.v = val;
        } else {
          arr.push({ t: snap.time, v: val });
          if (arr.length > MAX_TRACE_POINTS) {
            arr.splice(0, arr.length - MAX_TRACE_POINTS);
          }
        }
      }
    },
    [],
  );

  const fitView = useCallback((targetDoc?: CircuitDocument) => {
    const doc = targetDoc ?? circuitRef.current;
    const { width, height } = viewportSizeRef.current;
    cameraRef.current = fitCircuitToViewport(doc, width, height, 60);
  }, []);

  const commitCircuit = useCallback(
    (
      nextDoc: CircuitDocument,
      opts?: { recordHistory?: boolean; beforeDoc?: CircuitDocument; resetTraces?: boolean },
    ) => {
      if (opts?.recordHistory !== false) {
        const prev = opts?.beforeDoc ?? cloneDoc(circuitRef.current);
        undoStackRef.current.push(prev);
        if (undoStackRef.current.length > MAX_HISTORY) {
          undoStackRef.current.shift();
        }
        redoStackRef.current = [];
        syncHistoryMeta();
      }

      circuitRef.current = nextDoc;
      setCircuit(nextDoc);

      if (solverRef.current) {
        solverRef.current.setCircuit(nextDoc);
        const snap = solverRef.current.getSnapshot();
        snapshotRef.current = snap;
        setSnapshot(snap);
        if (opts?.resetTraces) {
          tracesRef.current.clear();
          dotPhasesRef.current.clear();
        }
        appendTraceSamples(snap, nextDoc);
        onSnapshotRef.current?.(snap, nextDoc);
      }
    },
    [appendTraceSamples, syncHistoryMeta],
  );

  // Initialize solver once on mount
  useEffect(() => {
    const solver = new CircuitSolver(startingCircuit);
    solverRef.current = solver;
    const initialSnap = solver.getSnapshot();
    snapshotRef.current = initialSnap;
    setSnapshot(initialSnap);
    appendTraceSamples(initialSnap, startingCircuit);
    onSnapshotRef.current?.(initialSnap, startingCircuit);

    // Measure & fit initial viewport
    if (viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect();
      viewportSizeRef.current = {
        width: Math.max(200, rect.width),
        height: Math.max(200, rect.height),
      };
      cameraRef.current = fitCircuitToViewport(
        startingCircuit,
        viewportSizeRef.current.width,
        viewportSizeRef.current.height,
        60,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reload circuit when circuitKey changes (e.g. navigating between textbook labs/presets)
  useEffect(() => {
    if (!initialCircuit) return;
    if (circuitKey !== undefined && circuitKey === lastLoadedKeyRef.current) {
      return;
    }
    if (circuitKey === undefined) return;
    lastLoadedKeyRef.current = circuitKey;

    const fresh = cloneDoc(initialCircuit);
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryMeta();
    setSelectedCompIds(new Set());
    setSelectedWireIds(new Set());
    wireDraftRef.current = null;
    setPlacingType(null);
    tracesRef.current.clear();
    dotPhasesRef.current.clear();
    setScopeExpanded((fresh.probes?.length ?? 0) > 0);
    commitCircuit(fresh, { recordHistory: false, resetTraces: true });
    fitView(fresh);
  }, [circuitKey, initialCircuit, commitCircuit, fitView, syncHistoryMeta]);

  // Keep viewportSizeRef synced on resize
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        viewportSizeRef.current = { width: w, height: h };
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Main 60 FPS simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastUiSyncMs = 0;

    const tick = (nowMs: number) => {
      const frameDtSec = clamp((nowMs - lastFrameMs) / 1000, 0, 0.05);
      lastFrameMs = nowMs;

      const solver = solverRef.current;
      const doc = circuitRef.current;

      if (solver && runningRef.current) {
        const baseStep = doc.stepSize ?? 1e-4;
        const docTimeScale = doc.timeScale ?? 1;
        // Scale substeps modestly for speed without sacrificing stability
        const speedMult = simSpeedRef.current * docTimeScale;
        const targetSimDt = clamp(frameDtSec * speedMult * 0.15, baseStep * 0.25, baseStep * 16);
        const substeps = clamp(Math.ceil(targetSimDt / baseStep), 1, 14);
        const stepDt = targetSimDt / substeps;

        const snap = solver.stepFrame(substeps, stepDt);
        snapshotRef.current = snap;
        appendTraceSamples(snap, doc);
        advanceChargePhases(dotPhasesRef.current, doc, snap, frameDtSec, flowModeRef.current);

        // Throttled UI telemetry & goal evaluation (~12 Hz)
        if (nowMs - lastUiSyncMs >= 82) {
          lastUiSyncMs = nowMs;
          setSnapshot(snap);
          onSnapshotRef.current?.(snap, doc);
        }
      }

      // Render schematic canvas at 60 FPS
      const canvas = canvasRef.current;
      if (canvas) {
        const { width, height } = viewportSizeRef.current;
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.floor(width * dpr);
        const targetH = Math.floor(height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderSchematic(ctx, {
            width,
            height,
            dpr,
            camera: cameraRef.current,
            circuit: doc,
            snapshot: snapshotRef.current,
            flowMode: flowModeRef.current,
            showVoltageBadges: showBadgesRef.current,
            dotPhases: dotPhasesRef.current,
            selectedComponentIds: selectedCompIdsRef.current,
            selectedWireIds: selectedWireIdsRef.current,
            hoveredComponentId: hoveredCompIdRef.current,
            hoveredWireId: hoveredWireIdRef.current,
            hoveredPin: hoveredPinRef.current,
            wireDraft: wireDraftRef.current,
            placingGhost: placingRef.current.type
              ? {
                  type: placingRef.current.type,
                  x: placingRef.current.grid.x,
                  y: placingRef.current.grid.y,
                  rotation: placingRef.current.rotation,
                  flipX: placingRef.current.flipX,
                }
              : null,
            activeTool: activeToolRef.current,
            simTime: snapshotRef.current?.time ?? 0,
          });
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [appendTraceSamples]);

  // Actions
  const handleReset = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    solver.reset();
    const snap = solver.getSnapshot();
    snapshotRef.current = snap;
    tracesRef.current.clear();
    dotPhasesRef.current.clear();
    appendTraceSamples(snap, circuitRef.current);
    setSnapshot(snap);
    onSnapshotRef.current?.(snap, circuitRef.current);
  }, [appendTraceSamples]);

  const handleStep = useCallback(() => {
    const solver = solverRef.current;
    if (!solver) return;
    setRunning(false);
    const baseStep = circuitRef.current.stepSize ?? 1e-4;
    const snap = solver.stepFrame(4, baseStep);
    snapshotRef.current = snap;
    appendTraceSamples(snap, circuitRef.current);
    advanceChargePhases(dotPhasesRef.current, circuitRef.current, snap, 0.03, flowModeRef.current);
    setSnapshot(snap);
    onSnapshotRef.current?.(snap, circuitRef.current);
  }, [appendTraceSamples]);

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    redoStackRef.current.push(cloneDoc(circuitRef.current));
    syncHistoryMeta();
    commitCircuit(prev, { recordHistory: false });
  }, [commitCircuit, syncHistoryMeta]);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push(cloneDoc(circuitRef.current));
    syncHistoryMeta();
    commitCircuit(next, { recordHistory: false });
  }, [commitCircuit, syncHistoryMeta]);

  const handleUpdateLabel = useCallback(
    (componentId: string, label: string) => {
      const next = cloneDoc(circuitRef.current);
      const comp = next.components.find((c) => c.id === componentId);
      if (!comp) return;
      comp.label = label;
      commitCircuit(next, { recordHistory: false });
    },
    [commitCircuit],
  );

  const handleUpdateParam = useCallback(
    (componentId: string, key: string, value: number) => {
      const doc = circuitRef.current;
      const next: CircuitDocument = {
        ...doc,
        components: doc.components.map((c) =>
          c.id === componentId ? { ...c, params: { ...c.params, [key]: value } } : c,
        ),
      };
      // Live update without flooding undo stack during knob drags
      commitCircuit(next, { recordHistory: false });
    },
    [commitCircuit],
  );

  const handleRotate = useCallback(() => {
    if (placingRef.current.type) {
      setPlacingRotation((r) => nextRotation(r));
      return;
    }
    if (wireDraftRef.current) {
      preferHorizWireRef.current = !preferHorizWireRef.current;
      const d = wireDraftRef.current;
      d.points = routeOrthogonalWire(d.start, d.end, preferHorizWireRef.current);
      return;
    }
    const sel = selectedCompIdsRef.current;
    if (sel.size === 0) return;
    const before = cloneDoc(circuitRef.current);
    const next = cloneDoc(circuitRef.current);
    for (const c of next.components) {
      if (sel.has(c.id)) c.rotation = nextRotation(c.rotation);
    }
    commitCircuit(next, { recordHistory: true, beforeDoc: before });
  }, [commitCircuit]);

  const handleFlip = useCallback(() => {
    if (placingRef.current.type) {
      setPlacingFlipX((f) => !f);
      return;
    }
    const sel = selectedCompIdsRef.current;
    if (sel.size === 0) return;
    const before = cloneDoc(circuitRef.current);
    const next = cloneDoc(circuitRef.current);
    for (const c of next.components) {
      if (sel.has(c.id)) c.flipX = !c.flipX;
    }
    commitCircuit(next, { recordHistory: true, beforeDoc: before });
  }, [commitCircuit]);

  const handleDeleteSelected = useCallback(() => {
    const selC = selectedCompIdsRef.current;
    const selW = selectedWireIdsRef.current;
    if (selC.size === 0 && selW.size === 0) return;
    const before = cloneDoc(circuitRef.current);
    const next = cloneDoc(circuitRef.current);
    next.components = next.components.filter((c) => !selC.has(c.id));
    next.wires = next.wires.filter((w) => !selW.has(w.id));
    next.probes = (next.probes ?? []).filter((p) => {
      if (p.targetKind === 'component' || p.targetKind === 'node') {
        return !selC.has(p.targetId);
      }
      if (p.targetKind === 'wire') {
        return !selW.has(p.targetId);
      }
      return true;
    });
    setSelectedCompIds(new Set());
    setSelectedWireIds(new Set());
    commitCircuit(next, { recordHistory: true, beforeDoc: before });
  }, [commitCircuit]);

  const handleAddProbe = useCallback(
    (spec: Omit<ProbeChannel, 'id' | 'color' | 'visible'>) => {
      const doc = circuitRef.current;
      const existing = doc.probes ?? [];
      const dup = existing.find(
        (p) =>
          p.targetKind === spec.targetKind &&
          p.targetId === spec.targetId &&
          p.metric === spec.metric &&
          p.componentPinId === spec.componentPinId,
      );
      if (dup) {
        setScopeExpanded(true);
        flashStatus(`Already probing ${dup.label}`);
        return;
      }
      const next = cloneDoc(doc);
      const probes = [...(next.probes ?? [])];
      const newProbe: ProbeChannel = {
        ...spec,
        id: makeProbeId(probes),
        color: PROBE_COLORS[probes.length % PROBE_COLORS.length],
        visible: true,
      };
      probes.push(newProbe);
      next.probes = probes;
      setScopeExpanded(true);
      commitCircuit(next, { recordHistory: false });
      flashStatus(`Added probe: ${newProbe.label}`);
    },
    [commitCircuit, flashStatus],
  );

  const handleToggleProbeVisible = useCallback(
    (probeId: string) => {
      const next = cloneDoc(circuitRef.current);
      next.probes = (next.probes ?? []).map((p) =>
        p.id === probeId ? { ...p, visible: !p.visible } : p,
      );
      commitCircuit(next, { recordHistory: false });
    },
    [commitCircuit],
  );

  const handleRemoveProbe = useCallback(
    (probeId: string) => {
      tracesRef.current.delete(probeId);
      const next = cloneDoc(circuitRef.current);
      next.probes = (next.probes ?? []).filter((p) => p.id !== probeId);
      commitCircuit(next, { recordHistory: false });
    },
    [commitCircuit],
  );

  const handleLoadPreset = useCallback(
    (preset: PresetOption) => {
      const fresh = cloneDoc(preset.circuit);
      undoStackRef.current = [];
      redoStackRef.current = [];
      syncHistoryMeta();
      setSelectedCompIds(new Set());
      setSelectedWireIds(new Set());
      wireDraftRef.current = null;
      setPlacingType(null);
      setScopeExpanded((fresh.probes?.length ?? 0) > 0);
      commitCircuit(fresh, { recordHistory: false, resetTraces: true });
      fitView(fresh);
      flashStatus(`Loaded "${preset.name}"`);
    },
    [commitCircuit, fitView, flashStatus, syncHistoryMeta],
  );

  const handleExportJson = useCallback(() => {
    const doc = circuitRef.current;
    const blob = new Blob([JSON.stringify(doc, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'circuit'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportJson = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as CircuitDocument;
          if (!Array.isArray(parsed.components) || !Array.isArray(parsed.wires)) {
            flashStatus('Invalid circuit JSON file');
            return;
          }
          parsed.id = parsed.id || `imported_${Date.now()}`;
          parsed.name = parsed.name || file.name.replace(/\.json$/i, '');
          setSelectedCompIds(new Set());
          setSelectedWireIds(new Set());
          setScopeExpanded((parsed.probes?.length ?? 0) > 0);
          commitCircuit(parsed, { recordHistory: true, resetTraces: true });
          fitView(parsed);
          flashStatus(`Imported "${parsed.name}"`);
        } catch {
          flashStatus('Failed to parse circuit JSON');
        }
      };
      reader.readAsText(file);
    },
    [commitCircuit, fitView, flashStatus],
  );

  const handleClear = useCallback(() => {
    const before = cloneDoc(circuitRef.current);
    const empty = createEmptyCircuit();
    setSelectedCompIds(new Set());
    setSelectedWireIds(new Set());
    wireDraftRef.current = null;
    commitCircuit(empty, { recordHistory: true, beforeDoc: before, resetTraces: true });
    fitView(empty);
  }, [commitCircuit, fitView]);

  // Global keyboard shortcuts (ignoring events inside inputs/textareas/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === ' ') {
        e.preventDefault();
        setRunning((r) => !r);
      } else if (key === 'v') {
        setActiveTool('select');
        setPlacingType(null);
      } else if (key === 'w') {
        setActiveTool('wire');
        setPlacingType(null);
      } else if (key === 'p') {
        setActiveTool('probe');
        setPlacingType(null);
      } else if (key === 'h') {
        setActiveTool('pan');
        setPlacingType(null);
      } else if (key === 'r') {
        handleRotate();
      } else if (key === 'f') {
        handleFlip();
      } else if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if (key === 'escape') {
        wireDraftRef.current = null;
        setPlacingType(null);
        setActiveTool('select');
        setSelectedCompIds(new Set());
        setSelectedWireIds(new Set());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteSelected, handleFlip, handleRedo, handleRotate, handleUndo]);

  // Canvas pointer & wheel handlers
  const getLocalCoords = (e: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { sx: 0, sy: 0 };
    return { sx: e.clientX - rect.left, sy: e.clientY - rect.top };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { sx, sy } = getLocalCoords(e);
    const cam = cameraRef.current;
    const doc = circuitRef.current;
    const tool = activeToolRef.current;

    // Middle mouse or Pan tool always pans
    if (e.button === 1 || tool === 'pan') {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragActionRef.current = {
        kind: 'pan',
        startX: sx,
        startY: sy,
        startCamX: cam.x,
        startCamY: cam.y,
      };
      return;
    }

    if (e.button !== 0) return;

    // Placing component from palette
    if (placingRef.current.type) {
      const snapped = snapToGrid(screenToGrid(sx, sy, cam));
      const newComp = createDefaultComponent(
        placingRef.current.type,
        snapped.x,
        snapped.y,
        {
          rotation: placingRef.current.rotation,
          flipX: placingRef.current.flipX,
        },
      );
      const before = cloneDoc(doc);
      const next = cloneDoc(doc);
      next.components.push(newComp);
      commitCircuit(next, { recordHistory: true, beforeDoc: before });
      setSelectedCompIds(new Set([newComp.id]));
      setSelectedWireIds(new Set());
      if (!e.shiftKey) {
        setPlacingType(null);
      }
      return;
    }

    const pinHit = findPinAtScreen(doc.components, sx, sy, cam, 13);
    const compHit = findComponentAtScreen(doc.components, sx, sy, cam, 6);
    const wireHit = findWireAtScreen(doc.wires, sx, sy, cam, 8);

    // Delete tool
    if (tool === 'delete') {
      if (compHit) {
        setSelectedCompIds(new Set([compHit.id]));
        setSelectedWireIds(new Set());
        const before = cloneDoc(doc);
        const next = cloneDoc(doc);
        next.components = next.components.filter((c) => c.id !== compHit.id);
        next.probes = (next.probes ?? []).filter((p) => p.targetId !== compHit.id);
        commitCircuit(next, { recordHistory: true, beforeDoc: before });
        setSelectedCompIds(new Set());
      } else if (wireHit) {
        const before = cloneDoc(doc);
        const next = cloneDoc(doc);
        next.wires = next.wires.filter((w) => w.id !== wireHit.wireId);
        next.probes = (next.probes ?? []).filter((p) => p.targetId !== wireHit.wireId);
        commitCircuit(next, { recordHistory: true, beforeDoc: before });
        setSelectedWireIds(new Set());
      }
      return;
    }

    // Probe tool
    if (tool === 'probe') {
      if (pinHit) {
        const comp = doc.components.find((c) => c.id === pinHit.componentId);
        handleAddProbe({
          label: `${comp?.label ?? pinHit.componentId}.${pinHit.pinId}`,
          metric: 'voltage',
          targetKind: 'node',
          targetId: pinHit.componentId,
          componentPinId: pinHit.pinId,
        });
      } else if (compHit) {
        handleAddProbe({
          label: `${compHit.label} V`,
          metric: 'voltage',
          targetKind: 'component',
          targetId: compHit.id,
        });
      } else if (wireHit) {
        handleAddProbe({
          label: `${wireHit.wireId} I`,
          metric: 'current',
          targetKind: 'wire',
          targetId: wireHit.wireId,
        });
      }
      return;
    }

    // Wire tool
    if (tool === 'wire') {
      const snapped = pinHit ? pinHit.grid : snapToGrid(screenToGrid(sx, sy, cam));
      const draft = wireDraftRef.current;
      if (!draft) {
        wireDraftRef.current = {
          start: snapped,
          end: snapped,
          points: [snapped],
        };
      } else {
        const pts = simplifyWirePoints(
          routeOrthogonalWire(draft.start, snapped, preferHorizWireRef.current),
        );
        if (pts.length >= 2) {
          const before = cloneDoc(doc);
          const next = cloneDoc(doc);
          next.wires.push({ id: makeWireId(next.wires), points: pts });
          commitCircuit(next, { recordHistory: true, beforeDoc: before });
        }
        wireDraftRef.current = null;
      }
      return;
    }

    // Select tool
    if (compHit) {
      setSelectedCompIds(new Set([compHit.id]));
      setSelectedWireIds(new Set());
      e.currentTarget.setPointerCapture(e.pointerId);
      dragActionRef.current = {
        kind: 'move',
        componentId: compHit.id,
        startGrid: snapToGrid(screenToGrid(sx, sy, cam)),
        origX: compHit.x,
        origY: compHit.y,
        moved: false,
        beforeDoc: cloneDoc(doc),
      };
      return;
    }

    if (wireHit) {
      setSelectedWireIds(new Set([wireHit.wireId]));
      setSelectedCompIds(new Set());
      return;
    }

    // Empty canvas click: clear selection and allow dragging to pan
    setSelectedCompIds(new Set());
    setSelectedWireIds(new Set());
    e.currentTarget.setPointerCapture(e.pointerId);
    dragActionRef.current = {
      kind: 'pan',
      startX: sx,
      startY: sy,
      startCamX: cam.x,
      startCamY: cam.y,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { sx, sy } = getLocalCoords(e);
    const cam = cameraRef.current;
    const doc = circuitRef.current;
    const gridPos = snapToGrid(screenToGrid(sx, sy, cam));
    placingRef.current.grid = gridPos;

    // Active drag handling
    const drag = dragActionRef.current;
    if (drag?.kind === 'pan') {
      cameraRef.current = {
        ...cam,
        x: drag.startCamX + (sx - drag.startX),
        y: drag.startCamY + (sy - drag.startY),
      };
      return;
    }

    if (drag?.kind === 'move') {
      const dx = gridPos.x - drag.startGrid.x;
      const dy = gridPos.y - drag.startGrid.y;
      if (dx !== 0 || dy !== 0) {
        drag.moved = true;
        const next: CircuitDocument = {
          ...doc,
          components: doc.components.map((c) =>
            c.id === drag.componentId ? { ...c, x: drag.origX + dx, y: drag.origY + dy } : c,
          ),
        };
        commitCircuit(next, { recordHistory: false });
      }
      return;
    }

    // Hover feedback
    const pinHit = findPinAtScreen(doc.components, sx, sy, cam, 13);
    hoveredPinRef.current = pinHit
      ? { componentId: pinHit.componentId, pinId: pinHit.pinId, grid: pinHit.grid }
      : null;

    const compHit = findComponentAtScreen(doc.components, sx, sy, cam, 6);
    hoveredCompIdRef.current = compHit?.id ?? null;

    const wireHit = !compHit ? findWireAtScreen(doc.wires, sx, sy, cam, 8) : null;
    hoveredWireIdRef.current = wireHit?.wireId ?? null;

    // Live wire drafting preview
    if (wireDraftRef.current) {
      const endPt = pinHit ? pinHit.grid : gridPos;
      wireDraftRef.current.end = endPt;
      wireDraftRef.current.points = routeOrthogonalWire(
        wireDraftRef.current.start,
        endPt,
        preferHorizWireRef.current,
      );
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragActionRef.current;
    dragActionRef.current = null;
    if (!drag) return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (drag.kind === 'move') {
      const { sx, sy } = getLocalCoords(e);
      if (drag.moved) {
        undoStackRef.current.push(drag.beforeDoc);
        if (undoStackRef.current.length > MAX_HISTORY) undoStackRef.current.shift();
        redoStackRef.current = [];
        syncHistoryMeta();
      } else {
        // Click without dragging toggles interactive switches & logic inputs!
        const comp = circuitRef.current.components.find((c) => c.id === drag.componentId);
        if (comp && isInteractiveToggle(comp) && hitTestInteractiveBody(comp, sx, sy, cameraRef.current)) {
          if (comp.type === 'spst_switch') {
            const nextVal = (comp.params.closed ?? 1) >= 0.5 ? 0 : 1;
            handleUpdateParam(comp.id, 'closed', nextVal);
          } else if (comp.type === 'spdt_switch') {
            const nextVal = (comp.params.position ?? 0) >= 0.5 ? 0 : 1;
            handleUpdateParam(comp.id, 'position', nextVal);
          } else if (comp.type === 'logic_input') {
            const nextVal = (comp.params.state ?? 0) >= 0.5 ? 0 : 1;
            handleUpdateParam(comp.id, 'state', nextVal);
          }
        }
      }
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const { sx, sy } = getLocalCoords(e);
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    cameraRef.current = zoomAtPoint(cameraRef.current, sx, sy, factor);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('application/x-circuit-component') as ComponentType;
    if (!type) return;
    const { sx, sy } = getLocalCoords(e);
    const snapped = snapToGrid(screenToGrid(sx, sy, cameraRef.current));
    const newComp = createDefaultComponent(type, snapped.x, snapped.y);
    const before = cloneDoc(circuitRef.current);
    const next = cloneDoc(circuitRef.current);
    next.components.push(newComp);
    commitCircuit(next, { recordHistory: true, beforeDoc: before });
    setSelectedCompIds(new Set([newComp.id]));
    setSelectedWireIds(new Set());
  };

  const selectedComponent = useMemo<CircuitComponent | null>(() => {
    if (selectedCompIds.size !== 1) return null;
    const id = Array.from(selectedCompIds)[0];
    return circuit.components.find((c) => c.id === id) ?? null;
  }, [circuit.components, selectedCompIds]);

  const selectedWire = useMemo<Wire | null>(() => {
    if (selectedWireIds.size !== 1) return null;
    const id = Array.from(selectedWireIds)[0];
    return circuit.wires.find((w) => w.id === id) ?? null;
  }, [circuit.wires, selectedWireIds]);

  const cursorClass = placingType
    ? 'cursor-crosshair'
    : activeTool === 'wire'
      ? 'cursor-crosshair'
      : activeTool === 'probe'
        ? 'cursor-cell'
        : activeTool === 'pan'
          ? 'cursor-grab active:cursor-grabbing'
          : activeTool === 'delete'
            ? 'cursor-not-allowed'
            : 'cursor-default';

  return (
    <div className="flex h-full min-h-[460px] w-full flex-col overflow-hidden bg-[var(--bg-base)] text-[var(--text-primary)]">
      <SimulatorToolbar
        running={running}
        simSpeed={simSpeed}
        flowMode={flowMode}
        showVoltageBadges={showVoltageBadges}
        activeTool={activeTool}
        canUndo={historyMeta.canUndo}
        canRedo={historyMeta.canRedo}
        hasSelection={selectedCompIds.size > 0 || selectedWireIds.size > 0}
        scopeExpanded={scopeExpanded}
        availablePresets={availablePresets}
        onToggleRun={() => setRunning((r) => !r)}
        onStep={handleStep}
        onReset={handleReset}
        onChangeSimSpeed={setSimSpeed}
        onToggleFlowMode={() =>
          setFlowMode((m) => (m === 'conventional' ? 'electron' : 'conventional'))
        }
        onToggleVoltageBadges={() => setShowVoltageBadges((v) => !v)}
        onSelectTool={(tool) => {
          setActiveTool(tool);
          setPlacingType(null);
          if (tool !== 'wire') wireDraftRef.current = null;
        }}
        onRotate={handleRotate}
        onFlip={handleFlip}
        onFitView={() => fitView()}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onLoadPreset={handleLoadPreset}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onClear={handleClear}
        onToggleScope={() => setScopeExpanded((v) => !v)}
        onSaveCustomCircuit={
          onSaveCustomCircuit ? () => onSaveCustomCircuit(cloneDoc(circuitRef.current)) : undefined
        }
        compact={compact}
      />

      {/* Middle Workbench: Palette | Canvas | Inspector */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {mode === 'sandbox' && (
          <ComponentPalette
            activePlacementType={placingType}
            onSelectPlacementType={(type) => {
              setPlacingType(type);
              if (type) setActiveTool('select');
            }}
            compact={compact}
          />
        )}

        {/* Canvas Viewport */}
        <div
          ref={viewportRef}
          className="relative min-w-0 flex-1 overflow-hidden bg-[#080d14]"
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }}
          onDrop={handleDrop}
        >
          <canvas
            ref={canvasRef}
            className={`block h-full w-full touch-none ${cursorClass}`}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            onWheel={handleCanvasWheel}
            onContextMenu={(e) => {
              e.preventDefault();
              if (wireDraftRef.current) {
                wireDraftRef.current = null;
              } else if (placingType) {
                setPlacingType(null);
              }
            }}
          />

          {/* Subtle legend overlay in top-left of canvas */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-2 rounded-md border border-slate-700/60 bg-[#080d14]/85 px-2.5 py-1 text-[10px] text-slate-300 backdrop-blur-sm">
            <span className="font-semibold text-white">{circuit.name}</span>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-rose-500" />
              −10V
            </span>
            <span className="h-1.5 w-8 rounded-full bg-gradient-to-r from-rose-500 via-slate-400 to-emerald-500" />
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              +10V
            </span>
            <span className="text-slate-600">|</span>
            <span className="flex items-center gap-1 text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_5px_#facc15]" />
              {flowMode === 'conventional' ? 'Conventional' : 'Electron'}
            </span>
          </div>

          {/* Transient status toast */}
          {statusMessage && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-cyan-400/40 bg-[#0b1220]/95 px-3 py-1 text-[11px] font-medium text-cyan-200 shadow-lg">
              {statusMessage}
            </div>
          )}

          {/* Embedded mode quick hint for clicking switches */}
          {mode === 'embedded' && (
            <div className="pointer-events-none absolute right-2.5 top-2.5 rounded-md border border-slate-700/60 bg-[#080d14]/85 px-2 py-1 text-[10px] text-slate-400">
              Scroll zoom • Drag pan • Click parts to tune
            </div>
          )}
        </div>

        <InspectorPanel
          circuit={circuit}
          snapshot={snapshot}
          selectedComponent={selectedComponent}
          selectedWire={selectedWire}
          onUpdateLabel={handleUpdateLabel}
          onUpdateParam={handleUpdateParam}
          onRotateSelected={handleRotate}
          onFlipSelected={handleFlip}
          onDeleteSelected={handleDeleteSelected}
          onAddProbe={handleAddProbe}
          onResetSimulation={handleReset}
          compact={compact}
        />
      </div>

      {/* Collapsible Multi-Channel Oscilloscope Drawer */}
      <Oscilloscope
        probes={circuit.probes ?? []}
        tracesRef={tracesRef}
        simTime={snapshot?.time ?? 0}
        running={running}
        expanded={scopeExpanded}
        onToggleExpanded={() => setScopeExpanded((v) => !v)}
        onToggleChannelVisible={handleToggleProbeVisible}
        onRemoveChannel={handleRemoveProbe}
        onClearTraces={() => {
          tracesRef.current.clear();
          flashStatus('Cleared oscilloscope buffers');
        }}
      />
    </div>
  );
};

// Keep helper exported in case tests or callers want pin lookup parity
export { getComponentPinPositions };
