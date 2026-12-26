import React, { useRef } from 'react';
import {
  Activity,
  BookmarkPlus,
  Cable,
  Download,
  Eye,
  FlipHorizontal2,
  FolderOpen,
  Hand,
  Maximize,
  MousePointer2,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  RotateCw,
  StepForward,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { EditorTool, FlowMode } from '../../canvas/renderer';
import type { CircuitDocument } from '../../engine/types';

export interface PresetOption {
  id: string;
  name: string;
  category: string;
  circuit: CircuitDocument;
}

export interface SimulatorToolbarProps {
  running: boolean;
  simSpeed: number;
  flowMode: FlowMode;
  showVoltageBadges: boolean;
  activeTool: EditorTool;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  scopeExpanded: boolean;
  availablePresets?: PresetOption[];
  onToggleRun: () => void;
  onStep: () => void;
  onReset: () => void;
  onChangeSimSpeed: (speed: number) => void;
  onToggleFlowMode: () => void;
  onToggleVoltageBadges: () => void;
  onSelectTool: (tool: EditorTool) => void;
  onRotate: () => void;
  onFlip: () => void;
  onFitView: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onLoadPreset?: (preset: PresetOption) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onClear: () => void;
  onToggleScope: () => void;
  onSaveCustomCircuit?: () => void;
  compact?: boolean;
}

const TOOL_BUTTONS: Array<{
  id: EditorTool;
  label: string;
  shortcut: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: MousePointer2 },
  { id: 'wire', label: 'Wire', shortcut: 'W', icon: Cable },
  { id: 'probe', label: 'Probe', shortcut: 'P', icon: Activity },
  { id: 'pan', label: 'Pan', shortcut: 'H', icon: Hand },
  { id: 'delete', label: 'Delete', shortcut: 'Del', icon: Trash2 },
];

export const SimulatorToolbar: React.FC<SimulatorToolbarProps> = ({
  running,
  simSpeed,
  flowMode,
  showVoltageBadges,
  activeTool,
  canUndo,
  canRedo,
  hasSelection,
  scopeExpanded,
  availablePresets,
  onToggleRun,
  onStep,
  onReset,
  onChangeSimSpeed,
  onToggleFlowMode,
  onToggleVoltageBadges,
  onSelectTool,
  onRotate,
  onFlip,
  onFitView,
  onUndo,
  onRedo,
  onLoadPreset,
  onExportJson,
  onImportJson,
  onClear,
  onToggleScope,
  onSaveCustomCircuit,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const groupedPresets = React.useMemo(() => {
    const map = new Map<string, PresetOption[]>();
    for (const p of availablePresets ?? []) {
      const list = map.get(p.category) ?? [];
      list.push(p);
      map.set(p.category, list);
    }
    return Array.from(map.entries());
  }, [availablePresets]);

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5">
      {/* Transport Controls */}
      <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
        <button
          type="button"
          onClick={onToggleRun}
          className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold transition ${
            running
              ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
              : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
          }`}
          title="Play / Pause (Space)"
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {!compact && <span>{running ? 'Pause' : 'Play'}</span>}
        </button>

        <button
          type="button"
          onClick={onStep}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title="Step simulation forward"
        >
          <StepForward className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onReset}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title="Reset simulation (t = 0)"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Sim Speed */}
      <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1">
        <span className="font-mono text-[10px] text-[var(--text-muted)]">Speed</span>
        <input
          type="range"
          min={-2}
          max={1}
          step={0.05}
          value={Math.log10(Math.max(0.01, simSpeed))}
          onChange={(e) => {
            const v = Math.pow(10, Number(e.target.value));
            onChangeSimSpeed(Number(v.toPrecision(2)));
          }}
          className="h-1 w-16 cursor-pointer appearance-none rounded bg-slate-700 accent-cyan-400"
          aria-label="Simulation speed"
        />
        <span className="w-9 text-right font-mono text-[10px] text-cyan-400">
          {simSpeed >= 1 ? simSpeed.toFixed(1) : simSpeed.toFixed(2)}×
        </span>
      </div>

      {/* Flow Mode + Voltage Badges */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleFlowMode}
          className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
            flowMode === 'conventional'
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
          }`}
          title="Toggle conventional (+→−) vs. electron (−→+) charge dot direction"
        >
          {flowMode === 'conventional' ? '+→− Conv' : '−→+ e⁻'}
        </button>

        <button
          type="button"
          onClick={onToggleVoltageBadges}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
            showVoltageBadges
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Toggle floating node voltage badges"
        >
          <Eye className="h-3.5 w-3.5" />
          {!compact && <span>V-Badges</span>}
        </button>
      </div>

      {/* Tool Selector */}
      <div className="flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
        {TOOL_BUTTONS.map((t) => {
          const Icon = t.icon;
          const isAct = activeTool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTool(t.id)}
              className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                isAct
                  ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
              title={`${t.label} (${t.shortcut})`}
            >
              <Icon className="h-3.5 w-3.5" />
              {!compact && <span className="hidden lg:inline">{t.label}</span>}
            </button>
          );
        })}
      </div>

      {/* Transform & View */}
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onRotate}
          disabled={!hasSelection}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
          title="Rotate 90° (R)"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFlip}
          disabled={!hasSelection}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
          title="Flip horizontal (F)"
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title="Fit circuit to view"
        >
          <Maximize className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Undo / Redo */}
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
          title="Redo (Ctrl+Y)"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Presets Dropdown */}
      {availablePresets && availablePresets.length > 0 && onLoadPreset && (
        <div className="flex items-center gap-1">
          <FolderOpen className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <select
            defaultValue=""
            onChange={(e) => {
              const found = availablePresets.find((p) => p.id === e.target.value);
              if (found) onLoadPreset(found);
              e.target.value = '';
            }}
            className="max-w-[155px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none focus:border-cyan-400"
            aria-label="Load preset circuit"
          >
            <option value="" disabled>
              Load Preset…
            </option>
            {groupedPresets.map(([cat, list]) => (
              <optgroup key={cat} label={cat}>
                {list.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      <div className="flex-1" />

      {/* Right actions: Save/Load JSON, Custom Save, Scope Toggle, Clear */}
      <div className="flex items-center gap-1">
        {onSaveCustomCircuit && (
          <button
            type="button"
            onClick={onSaveCustomCircuit}
            className="flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 text-[11px] font-medium text-cyan-300 hover:bg-cyan-500/25"
            title="Save circuit to library"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {!compact && <span>Save</span>}
          </button>
        )}

        <button
          type="button"
          onClick={onExportJson}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title="Export circuit JSON"
        >
          <Download className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title="Import circuit JSON"
        >
          <Upload className="h-3.5 w-3.5" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportJson(file);
            e.target.value = '';
          }}
        />

        <button
          type="button"
          onClick={onToggleScope}
          className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
            scopeExpanded
              ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
          }`}
          title="Toggle Oscilloscope drawer"
        >
          <Activity className="h-3.5 w-3.5" />
          {!compact && <span>Scope</span>}
        </button>

        <button
          type="button"
          onClick={onClear}
          className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400"
          title="Clear canvas"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
