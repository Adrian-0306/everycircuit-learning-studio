import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Maximize2,
  Pause,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { formatEngineeringValue } from '../../engine/componentCatalog';
import type { ProbeChannel, ProbeMetric } from '../../engine/types';

export interface ScopeSample {
  t: number;
  v: number;
}

export interface OscilloscopeProps {
  probes: ProbeChannel[];
  /** Mutable ref containing rolling ring-buffer samples per probe channel id. */
  tracesRef: React.MutableRefObject<Map<string, ScopeSample[]>>;
  /** Incremented or timestamp passed to nudge redraws cleanly while running. */
  simTime: number;
  running: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
  onToggleChannelVisible: (probeId: string) => void;
  onRemoveChannel: (probeId: string) => void;
  onClearTraces: () => void;
}

const TIMEBASES: Array<{ label: string; secPerDiv: number }> = [
  { label: '50 µs/div', secPerDiv: 5e-5 },
  { label: '100 µs/div', secPerDiv: 1e-4 },
  { label: '500 µs/div', secPerDiv: 5e-4 },
  { label: '1 ms/div', secPerDiv: 1e-3 },
  { label: '5 ms/div', secPerDiv: 5e-3 },
  { label: '10 ms/div', secPerDiv: 1e-2 },
  { label: '50 ms/div', secPerDiv: 5e-2 },
  { label: '100 ms/div', secPerDiv: 1e-1 },
  { label: '500 ms/div', secPerDiv: 5e-1 },
  { label: '1 s/div', secPerDiv: 1 },
];

const METRIC_UNIT: Record<ProbeMetric, string> = {
  voltage: 'V',
  current: 'A',
  power: 'W',
};

const METRIC_BADGE: Record<ProbeMetric, string> = {
  voltage: 'V',
  current: 'I',
  power: 'P',
};

interface ChannelStats {
  latest: number;
  peak: number;
  min: number;
  max: number;
  rms: number;
  avg: number;
  freq: number | null;
}

function computeStats(samples: ScopeSample[], tMin: number): ChannelStats | null {
  if (!samples || samples.length === 0) return null;
  let count = 0;
  let sum = 0;
  let sumSq = 0;
  let min = Infinity;
  let max = -Infinity;
  let latest = samples[samples.length - 1].v;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.t < tMin) continue;
    const v = Number.isFinite(s.v) ? s.v : 0;
    count++;
    sum += v;
    sumSq += v * v;
    if (v < min) min = v;
    if (v > max) max = v;
    latest = v;
  }

  if (count === 0) {
    return { latest, peak: Math.abs(latest), min: latest, max: latest, rms: Math.abs(latest), avg: latest, freq: null };
  }

  const avg = sum / count;
  const rms = Math.sqrt(sumSq / count);
  const peak = Math.max(Math.abs(min), Math.abs(max));

  // Estimate frequency via rising crossings across average with hysteresis
  let freq: number | null = null;
  const span = max - min;
  if (span > 1e-6 && count >= 12) {
    const hyst = span * 0.08;
    let armed = false;
    let firstT: number | null = null;
    let lastT: number | null = null;
    let crossings = 0;

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (s.t < tMin) continue;
      if (s.v < avg - hyst) {
        armed = true;
      } else if (armed && s.v > avg + hyst) {
        armed = false;
        if (firstT === null) firstT = s.t;
        lastT = s.t;
        crossings++;
      }
    }

    if (crossings >= 2 && firstT !== null && lastT !== null && lastT > firstT) {
      freq = (crossings - 1) / (lastT - firstT);
    }
  }

  return { latest, peak, min, max, rms, avg, freq };
}

export const Oscilloscope: React.FC<OscilloscopeProps> = ({
  probes,
  tracesRef,
  simTime,
  running,
  expanded,
  onToggleExpanded,
  onToggleChannelVisible,
  onRemoveChannel,
  onClearTraces,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [timebaseIdx, setTimebaseIdx] = useState(4); // 5 ms/div default
  const [autoScale, setAutoScale] = useState(true);
  const [frozen, setFrozen] = useState(false);
  const frozenTimeRef = useRef<number>(simTime);
  const [statsTick, setStatsTick] = useState(0);

  useEffect(() => {
    if (!frozen) {
      frozenTimeRef.current = simTime;
    }
  }, [frozen, simTime]);

  const secPerDiv = TIMEBASES[timebaseIdx].secPerDiv;
  const totalWindowSec = secPerDiv * 10; // 10 horizontal divisions

  // Throttle numeric stats updates to ~6 Hz so text remains legible
  useEffect(() => {
    if (!expanded) return;
    const id = window.setInterval(() => setStatsTick((t) => t + 1), 160);
    return () => window.clearInterval(id);
  }, [expanded]);

  const channelStats = useMemo(() => {
    const out = new Map<string, ChannelStats | null>();
    const endT = frozen ? frozenTimeRef.current : simTime;
    const tMin = endT - totalWindowSec;
    for (const p of probes) {
      const samples = tracesRef.current.get(p.id) ?? [];
      out.set(p.id, computeStats(samples, tMin));
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [probes, statsTick, totalWindowSec, frozen, simTime]);

  // Draw waveforms on high-DPI canvas
  useEffect(() => {
    if (!expanded) return;
    let rafId = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const width = Math.max(120, Math.floor(rect.width));
      const height = Math.max(90, Math.floor(rect.height));
      const dpr = window.devicePixelRatio || 1;

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Dark scope screen
      ctx.fillStyle = '#05080d';
      ctx.fillRect(0, 0, width, height);

      const padLeft = 52;
      const padRight = 10;
      const padTop = 10;
      const padBottom = 18;
      const plotW = Math.max(40, width - padLeft - padRight);
      const plotH = Math.max(40, height - padTop - padBottom);

      // Graticule (10 x 6 divisions)
      ctx.strokeStyle = '#111e2e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const x = Math.round(padLeft + (i / 10) * plotW) + 0.5;
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
      }
      for (let j = 0; j <= 6; j++) {
        const y = Math.round(padTop + (j / 6) * plotH) + 0.5;
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
      }
      ctx.stroke();

      // Center axes
      ctx.strokeStyle = '#263b57';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      const midY = Math.round(padTop + plotH / 2) + 0.5;
      ctx.moveTo(padLeft, midY);
      ctx.lineTo(padLeft + plotW, midY);
      const midX = Math.round(padLeft + plotW / 2) + 0.5;
      ctx.moveTo(midX, padTop);
      ctx.lineTo(midX, padTop + plotH);
      ctx.stroke();

      // Time window
      const latestGlobalT = frozen
        ? frozenTimeRef.current
        : Math.max(
            simTime,
            ...probes.map((p) => {
              const arr = tracesRef.current.get(p.id);
              return arr && arr.length > 0 ? arr[arr.length - 1].t : 0;
            }),
          );
      const tMax = Math.max(totalWindowSec, latestGlobalT);
      const tMin = tMax - totalWindowSec;

      // Determine Y scale per metric group or global auto-scale
      const visibleProbes = probes.filter((p) => p.visible);
      let globalAbsMax = 10;
      if (autoScale && visibleProbes.length > 0) {
        let maxFound = 0;
        for (const p of visibleProbes) {
          const arr = tracesRef.current.get(p.id);
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const s = arr[i];
            if (s.t < tMin || s.t > tMax) continue;
            const a = Math.abs(s.v);
            if (Number.isFinite(a) && a > maxFound) maxFound = a;
          }
        }
        globalAbsMax = maxFound > 1e-9 ? maxFound * 1.18 : 1;
      }

      // Y-axis labels
      const primaryUnit =
        visibleProbes.length === 1
          ? METRIC_UNIT[visibleProbes[0].metric]
          : visibleProbes.every((p) => p.metric === visibleProbes[0]?.metric)
            ? METRIC_UNIT[visibleProbes[0]?.metric ?? 'voltage']
            : '';

      ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        formatEngineeringValue(globalAbsMax, primaryUnit, 2),
        padLeft - 5,
        padTop + 4,
      );
      ctx.fillText('0', padLeft - 5, midY);
      ctx.fillText(
        formatEngineeringValue(-globalAbsMax, primaryUnit, 2),
        padLeft - 5,
        padTop + plotH - 4,
      );

      // X-axis time span labels
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(formatEngineeringValue(tMin, 's', 2), padLeft + 18, padTop + plotH + 4);
      ctx.fillText(
        `${TIMEBASES[timebaseIdx].label}`,
        padLeft + plotW / 2,
        padTop + plotH + 4,
      );
      ctx.fillText(
        formatEngineeringValue(tMax, 's', 2),
        padLeft + plotW - 18,
        padTop + plotH + 4,
      );

      // Draw traces clipped to plot area
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, plotH);
      ctx.clip();

      for (const p of visibleProbes) {
        const samples = tracesRef.current.get(p.id);
        if (!samples || samples.length < 2) continue;

        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 4;
        ctx.beginPath();

        let started = false;
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          if (s.t < tMin - secPerDiv * 0.5) continue;
          if (s.t > tMax + secPerDiv * 0.1) break;
          const x = padLeft + ((s.t - tMin) / totalWindowSec) * plotW;
          const yNorm = Number.isFinite(s.v) ? s.v / globalAbsMax : 0;
          const y = midY - Math.max(-1.05, Math.min(1.05, yNorm)) * (plotH / 2);

          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      if (running && !frozen) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [expanded, probes, tracesRef, running, frozen, timebaseIdx, autoScale, totalWindowSec, secPerDiv, simTime]);

  return (
    <div className="flex flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-1.5">
        <button
          type="button"
          onClick={onToggleExpanded}
          className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] hover:text-cyan-400"
        >
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          <span>Oscilloscope</span>
          <span className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
            {probes.length} ch
          </span>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          )}
        </button>

        {expanded && (
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={timebaseIdx}
              onChange={(e) => setTimebaseIdx(Number(e.target.value))}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-cyan-400"
              aria-label="Oscilloscope timebase"
            >
              {TIMEBASES.map((tb, idx) => (
                <option key={tb.label} value={idx}>
                  {tb.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setAutoScale((v) => !v)}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition ${
                autoScale
                  ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/40'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
              title="Toggle vertical auto-scale"
            >
              <Maximize2 className="h-3 w-3" />
              Auto
            </button>

            <button
              type="button"
              onClick={() => setFrozen((f) => !f)}
              className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition ${
                frozen
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40'
                  : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
              title={frozen ? 'Resume scope updates' : 'Freeze oscilloscope display'}
            >
              {frozen ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {frozen ? 'Frozen' : 'Live'}
            </button>

            <button
              type="button"
              onClick={onClearTraces}
              className="rounded bg-[var(--bg-elevated)] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-rose-400"
              title="Clear trace buffers"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>

      {expanded && (
        <div className="flex flex-col md:flex-row">
          {/* Canvas Display */}
          <div
            ref={containerRef}
            className="relative h-40 min-w-0 flex-1 bg-[#05080d] md:h-44"
          >
            {probes.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1 px-4 text-center">
                <Activity className="h-5 w-5 text-slate-600" />
                <p className="text-xs text-slate-400">
                  No probes attached yet. Press{' '}
                  <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                    P
                  </kbd>{' '}
                  or click a component&apos;s Probe button to trace waveforms live.
                </p>
              </div>
            ) : (
              <canvas ref={canvasRef} className="block h-full w-full" />
            )}
          </div>

          {/* Channel Chips & Live Measurements */}
          {probes.length > 0 && (
            <div className="flex max-h-44 w-full flex-col gap-1.5 overflow-y-auto border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-2 md:w-72 md:border-l md:border-t-0">
              {probes.map((p) => {
                const st = channelStats.get(p.id);
                const unit = METRIC_UNIT[p.metric];
                return (
                  <div
                    key={p.id}
                    className={`rounded-md border px-2 py-1.5 text-[10.5px] transition ${
                      p.visible
                        ? 'border-[var(--border-strong)] bg-[var(--bg-panel)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]/50 opacity-55'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="truncate font-semibold text-[var(--text-primary)]">
                          {p.label}
                        </span>
                        <span className="rounded bg-[var(--bg-elevated)] px-1 font-mono text-[9.5px] text-[var(--text-muted)]">
                          {METRIC_BADGE[p.metric]}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onToggleChannelVisible(p.id)}
                          className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                          title={p.visible ? 'Hide trace' : 'Show trace'}
                        >
                          {p.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveChannel(p.id)}
                          className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-rose-400"
                          title="Remove probe"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {st && (
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[9.5px] text-[var(--text-secondary)]">
                        <div>
                          Pk:{' '}
                          <span className="text-[var(--text-primary)]">
                            {formatEngineeringValue(st.peak, unit, 2)}
                          </span>
                        </div>
                        <div>
                          RMS:{' '}
                          <span className="text-[var(--text-primary)]">
                            {formatEngineeringValue(st.rms, unit, 2)}
                          </span>
                        </div>
                        <div>
                          Avg:{' '}
                          <span className="text-[var(--text-primary)]">
                            {formatEngineeringValue(st.avg, unit, 2)}
                          </span>
                        </div>
                        <div>
                          f:{' '}
                          <span className="text-cyan-400">
                            {st.freq !== null
                              ? formatEngineeringValue(st.freq, 'Hz', 2)
                              : '—'}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
