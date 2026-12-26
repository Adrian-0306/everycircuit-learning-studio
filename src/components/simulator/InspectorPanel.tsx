import React from 'react';
import {
  Activity,
  FlipHorizontal2,
  RotateCw,
  Trash2,
  Zap,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { COMPONENT_CATALOG, formatEngineeringValue } from '../../engine/componentCatalog';
import type {
  CircuitComponent,
  CircuitDocument,
  ComponentSimState,
  ProbeChannel,
  ProbeMetric,
  SimulationSnapshot,
  Wire,
} from '../../engine/types';
import { RotaryKnob } from './RotaryKnob';

export interface InspectorPanelProps {
  circuit: CircuitDocument;
  snapshot: SimulationSnapshot | null;
  selectedComponent: CircuitComponent | null;
  selectedWire: Wire | null;
  onUpdateLabel: (componentId: string, label: string) => void;
  onUpdateParam: (componentId: string, key: string, value: number) => void;
  onRotateSelected: () => void;
  onFlipSelected: () => void;
  onDeleteSelected: () => void;
  onAddProbe: (probe: Omit<ProbeChannel, 'id' | 'color' | 'visible'>) => void;
  onResetSimulation: () => void;
  compact?: boolean;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  circuit,
  snapshot,
  selectedComponent,
  selectedWire,
  onUpdateLabel,
  onUpdateParam,
  onRotateSelected,
  onFlipSelected,
  onDeleteSelected,
  onAddProbe,
  onResetSimulation,
  compact = false,
}) => {
  const widthClass = compact ? 'w-56' : 'w-64';

  if (selectedWire) {
    const ws = snapshot?.wires[selectedWire.id];
    const current = ws?.current ?? 0;
    const vStart = ws?.startVoltage ?? 0;
    const vEnd = ws?.endVoltage ?? 0;

    return (
      <aside
        className={`flex h-full ${widthClass} shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)]`}
      >
        <div className="border-b border-[var(--border-subtle)] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
                Wire Segment
              </span>
              <h3 className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                {selectedWire.id}
              </h3>
            </div>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400"
              title="Delete wire (Del)"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3">
          <div className="grid grid-cols-2 gap-1.5">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
              <div className="text-[10px] text-[var(--text-muted)]">Current</div>
              <div className="font-mono text-xs font-semibold text-amber-400">
                {formatEngineeringValue(current, 'A', 3)}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
              <div className="text-[10px] text-[var(--text-muted)]">Vertices</div>
              <div className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                {selectedWire.points.length}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
              <div className="text-[10px] text-[var(--text-muted)]">Start V</div>
              <div className="font-mono text-xs font-semibold text-emerald-400">
                {formatEngineeringValue(vStart, 'V', 3)}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2">
              <div className="text-[10px] text-[var(--text-muted)]">End V</div>
              <div className="font-mono text-xs font-semibold text-emerald-400">
                {formatEngineeringValue(vEnd, 'V', 3)}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Oscilloscope Probe
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['current', 'voltage'] as ProbeMetric[]).map((metric) => (
                <button
                  key={metric}
                  type="button"
                  onClick={() =>
                    onAddProbe({
                      label: `${selectedWire.id} ${metric === 'current' ? 'I' : 'V'}`,
                      metric,
                      targetKind: 'wire',
                      targetId: selectedWire.id,
                    })
                  }
                  className="flex items-center justify-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-cyan-400 hover:text-cyan-300"
                >
                  <Activity className="h-3 w-3 text-cyan-400" />
                  Probe {metric === 'current' ? 'I' : 'V'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  if (!selectedComponent) {
    return (
      <aside
        className={`flex h-full ${widthClass} shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)]`}
      >
        <div className="border-b border-[var(--border-subtle)] px-3 py-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Inspector
          </span>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Zap className="h-3.5 w-3.5 text-amber-400" />
              Circuit Summary
            </div>
            <div className="space-y-1 font-mono text-[11px] text-[var(--text-secondary)]">
              <div className="flex justify-between">
                <span>Components:</span>
                <span className="text-[var(--text-primary)]">{circuit.components.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Wires:</span>
                <span className="text-[var(--text-primary)]">{circuit.wires.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Probes:</span>
                <span className="text-[var(--text-primary)]">{circuit.probes?.length ?? 0}</span>
              </div>
              <div className="flex justify-between">
                <span>Sim Time:</span>
                <span className="text-cyan-400">
                  {snapshot ? formatEngineeringValue(snapshot.time, 's', 3) : '0 s'}
                </span>
              </div>
            </div>
          </div>

          {snapshot && (
            <div
              className={`rounded-lg border p-2.5 text-[11px] ${
                snapshot.converged
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {snapshot.converged ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {snapshot.converged ? 'Solver Converged' : 'Convergence Warning'}
              </div>
              <div className="mt-1 font-mono text-[10px] opacity-85">
                {snapshot.iterations} NR iter
                {snapshot.autoGrounded ? ' • Auto-grounded' : ''}
              </div>
              {snapshot.warnings.length > 0 && (
                <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[10px]">
                  {snapshot.warnings.slice(0, 3).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-2.5 text-[11px]">
            <div className="mb-1.5 font-semibold text-[var(--text-secondary)]">
              Shortcuts
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10.5px] text-[var(--text-muted)]">
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  V
                </kbd>{' '}
                Select
              </span>
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  W
                </kbd>{' '}
                Wire
              </span>
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  P
                </kbd>{' '}
                Probe
              </span>
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  H
                </kbd>{' '}
                Pan
              </span>
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  R
                </kbd>{' '}
                Rotate
              </span>
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  F
                </kbd>{' '}
                Flip
              </span>
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  Space
                </kbd>{' '}
                Play/Pause
              </span>
              <span>
                <kbd className="rounded bg-[var(--bg-panel)] px-1 font-mono text-[var(--text-primary)]">
                  Del
                </kbd>{' '}
                Delete
              </span>
            </div>
            <p className="mt-2 text-[10px] leading-snug text-[var(--text-muted)]">
              Tip: Click switches or logic inputs directly on the canvas to toggle them live.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const entry = COMPONENT_CATALOG[selectedComponent.type];
  const sim: ComponentSimState | undefined = snapshot?.components[selectedComponent.id];
  const extra = sim?.extra ?? {};
  const isBlownFuse = selectedComponent.type === 'fuse' && Boolean(extra.blown);

  return (
    <aside
      className={`flex h-full ${widthClass} shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)]`}
    >
      {/* Header */}
      <div className="border-b border-[var(--border-subtle)] px-3 py-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400">
            {entry.name}
          </span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={onRotateSelected}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Rotate 90° (R)"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onFlipSelected}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Flip horizontal (F)"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="rounded p-1 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400"
              title="Delete (Del)"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={selectedComponent.label}
          onChange={(e) => onUpdateLabel(selectedComponent.id, e.target.value)}
          className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 font-mono text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-cyan-400"
          aria-label="Component label"
        />
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {/* Live Telemetry */}
        <div>
          <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Live Readouts
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-center">
              <div className="text-[9.5px] text-[var(--text-muted)]">V</div>
              <div className="truncate font-mono text-[11px] font-semibold text-emerald-400">
                {sim ? formatEngineeringValue(sim.voltage, 'V', 2) : '—'}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-center">
              <div className="text-[9.5px] text-[var(--text-muted)]">I</div>
              <div className="truncate font-mono text-[11px] font-semibold text-amber-400">
                {sim ? formatEngineeringValue(sim.current, 'A', 2) : '—'}
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-center">
              <div className="text-[9.5px] text-[var(--text-muted)]">P</div>
              <div className="truncate font-mono text-[11px] font-semibold text-sky-400">
                {sim ? formatEngineeringValue(sim.power, 'W', 2) : '—'}
              </div>
            </div>
          </div>

          {isBlownFuse && (
            <div className="mt-2 flex items-center justify-between rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-300">
              <span className="font-semibold">Fuse Blown!</span>
              <button
                type="button"
                onClick={onResetSimulation}
                className="rounded bg-rose-500/30 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-500/50"
              >
                Reset
              </button>
            </div>
          )}

          {typeof extra.brightness === 'number' && (
            <div className="mt-2 flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[10.5px]">
              <span className="text-[var(--text-muted)]">Brightness</span>
              <span className="font-mono font-semibold text-amber-300">
                {Math.round(extra.brightness * 100)}%
              </span>
            </div>
          )}

          {typeof extra.energized === 'boolean' && (
            <div className="mt-2 flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[10.5px]">
              <span className="text-[var(--text-muted)]">Relay Coil</span>
              <span
                className={`font-semibold ${
                  extra.energized ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                }`}
              >
                {extra.energized ? 'Energized (NO)' : 'Idle (NC)'}
              </span>
            </div>
          )}

          {extra.digit !== undefined && (
            <div className="mt-2 flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[10.5px]">
              <span className="text-[var(--text-muted)]">Hex Digit</span>
              <span className="font-mono text-sm font-bold text-rose-400">
                {typeof extra.digit === 'number'
                  ? extra.digit.toString(16).toUpperCase()
                  : String(extra.digit)}
              </span>
            </div>
          )}
        </div>

        {/* Parameters via RotaryKnob */}
        {entry.params.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Parameters
            </div>
            {entry.params.map((spec) => (
              <RotaryKnob
                key={spec.key}
                spec={spec}
                value={selectedComponent.params[spec.key] ?? spec.defaultValue}
                onChange={(nextVal) =>
                  onUpdateParam(selectedComponent.id, spec.key, nextVal)
                }
                compact={compact}
              />
            ))}
          </div>
        )}

        {/* Probe Actions */}
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Oscilloscope Probes
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(['voltage', 'current', 'power'] as ProbeMetric[]).map((metric) => {
              const short = metric === 'voltage' ? 'V' : metric === 'current' ? 'I' : 'P';
              return (
                <button
                  key={metric}
                  type="button"
                  onClick={() =>
                    onAddProbe({
                      label: `${selectedComponent.label} ${short}`,
                      metric,
                      targetKind: 'component',
                      targetId: selectedComponent.id,
                    })
                  }
                  className="flex items-center justify-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-cyan-400 hover:text-cyan-300"
                >
                  <Activity className="h-3 w-3 text-cyan-400" />
                  {short}
                </button>
              );
            })}
          </div>

          {entry.pins.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {entry.pins.map((pin) => {
                const pv = sim?.pinVoltages?.[pin.id];
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() =>
                      onAddProbe({
                        label: `${selectedComponent.label}.${pin.name}`,
                        metric: 'voltage',
                        targetKind: 'node',
                        targetId: selectedComponent.id,
                        componentPinId: pin.id,
                      })
                    }
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] hover:border-cyan-400 hover:text-cyan-300"
                    title={`Probe voltage at pin ${pin.name}`}
                  >
                    {pin.name}
                    {pv !== undefined ? `: ${formatEngineeringValue(pv, 'V', 2)}` : ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
