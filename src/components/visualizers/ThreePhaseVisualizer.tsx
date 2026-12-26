import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { formatEngineeringValue } from '../../engine/componentCatalog';

const SQRT3 = Math.sqrt(3);

function useIsDarkMode(): boolean {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true,
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const obs = new MutationObserver(() => {
      setDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function ThreePhaseVisualizer() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);

  const [connection, setConnection] = useState<'star' | 'delta'>('star');
  const [vLine, setVLine] = useState(400); // V_L (V rms)
  const [zPhase, setZPhase] = useState(25); // Z_p (Ohms)
  const [phiDeg, setPhiDeg] = useState(30); // Phase angle deg
  const [playing, setPlaying] = useState(true);

  const calc = useMemo(() => {
    const phiRad = (phiDeg * Math.PI) / 180;
    const vPhase = connection === 'star' ? vLine / SQRT3 : vLine;
    const iPhase = zPhase > 0 ? vPhase / zPhase : 0;
    const iLine = connection === 'star' ? iPhase : SQRT3 * iPhase;
    const pf = Math.cos(phiRad);
    const pTotal = SQRT3 * vLine * iLine * pf;
    const qTotal = SQRT3 * vLine * iLine * Math.sin(phiRad);
    const sTotal = SQRT3 * vLine * iLine;
    return { vPhase, iPhase, iLine, pf, pTotal, qTotal, sTotal, phiRad };
  }, [connection, vLine, zPhase, phiDeg]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (playing) {
        angleRef.current = (angleRef.current + dt * 1.45) % (Math.PI * 2);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = 680;
          const h = 240;
          canvas.width = w * dpr;
          canvas.height = h * dpr;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const bg = isDark ? '#060a10' : '#f8fafc';
          const grid = isDark ? '#142032' : '#e2e8f0';
          const axis = isDark ? '#334155' : '#94a3b8';
          const textCol = isDark ? '#cbd5e1' : '#334155';

          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          const phases = [
            { name: 'L1', shift: 0, color: '#ef4444' },
            { name: 'L2', shift: (-2 * Math.PI) / 3, color: '#eab308' },
            { name: 'L3', shift: (-4 * Math.PI) / 3, color: '#3b82f6' },
          ];

          const cx = 128;
          const cy = h / 2;
          const rPh = 72;
          const waveX0 = 264;
          const waveW = 392;

          // Phasor circle
          ctx.strokeStyle = grid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, rPh, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = axis;
          ctx.beginPath();
          ctx.moveTo(cx - rPh - 18, cy);
          ctx.lineTo(cx + rPh + 18, cy);
          ctx.moveTo(cx, cy - rPh - 18);
          ctx.lineTo(cx, cy + rPh + 18);
          ctx.stroke();

          // Wave grid
          ctx.strokeStyle = grid;
          for (let i = 0; i <= 4; i++) {
            const gy = cy - rPh + (i / 4) * (2 * rPh);
            ctx.beginPath();
            ctx.moveTo(waveX0, gy);
            ctx.lineTo(waveX0 + waveW, gy);
            ctx.stroke();
          }
          for (let i = 0; i <= 6; i++) {
            const gx = waveX0 + (i / 6) * waveW;
            ctx.beginPath();
            ctx.moveTo(gx, cy - rPh);
            ctx.lineTo(gx, cy + rPh);
            ctx.stroke();
          }
          ctx.strokeStyle = axis;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(waveX0, cy);
          ctx.lineTo(waveX0 + waveW, cy);
          ctx.stroke();

          const theta = angleRef.current;

          // Optional V_L1-L2 resultant phasor in Star mode
          if (connection === 'star') {
            const a1 = theta;
            const a2 = theta - (2 * Math.PI) / 3;
            const x1 = Math.cos(a1) * rPh * 0.72;
            const y1 = -Math.sin(a1) * rPh * 0.72;
            const x2 = Math.cos(a2) * rPh * 0.72;
            const y2 = -Math.sin(a2) * rPh * 0.72;
            const rx = cx + (x1 - x2) * 0.72;
            const ry = cy + (y1 - y2) * 0.72;
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = isDark ? '#22d3ee' : '#0284c7';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(rx, ry);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = isDark ? '#22d3ee' : '#0284c7';
            ctx.font = 'bold 10px ui-monospace, monospace';
            ctx.fillText('VL', rx + 5, ry + 3);
          }

          const phScale = connection === 'star' ? 0.72 : 0.92;
          for (const ph of phases) {
            const ang = theta + ph.shift;
            const ex = cx + Math.cos(ang) * rPh * phScale;
            const ey = cy - Math.sin(ang) * rPh * phScale;

            // Voltage phasor
            ctx.strokeStyle = ph.color;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            ctx.fillStyle = ph.color;
            ctx.beginPath();
            ctx.arc(ex, ey, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = 'bold 10.5px ui-monospace, monospace';
            ctx.fillText(ph.name, ex + Math.cos(ang) * 10 - 6, ey - Math.sin(ang) * 10 + 4);

            // Current phasor (dashed, shifted by phi)
            const iAng = ang - calc.phiRad;
            const ix = cx + Math.cos(iAng) * rPh * phScale * 0.62;
            const iy = cy - Math.sin(iAng) * rPh * phScale * 0.62;
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = ph.color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(ix, iy);
            ctx.stroke();
            ctx.setLineDash([]);

            // Sine wave (2 full cycles)
            ctx.strokeStyle = ph.color;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            const samples = 180;
            for (let i = 0; i <= samples; i++) {
              const u = i / samples;
              const px = waveX0 + u * waveW;
              const py = cy - Math.sin(ang - u * Math.PI * 4) * rPh * phScale;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // Projection dot
            ctx.fillStyle = ph.color;
            ctx.beginPath();
            ctx.arc(waveX0, ey, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = textCol;
          ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
          ctx.fillText(
            connection === 'star' ? 'Star (Y): VL = √3 · VP, IL = IP' : 'Delta (Δ): VL = VP, IL = √3 · IP',
            26,
            18,
          );
          ctx.fillText('Balanced 120° Three-Phase Waveforms (solid V, dashed I phasor)', waveX0, 18);
          ctx.font = '10px ui-monospace, monospace';
          ctx.fillText('L1 (0°) · L2 (−120°) · L3 (−240°)', waveX0, h - 10);
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [calc.phiRad, connection, isDark, playing]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm text-slate-900 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Balanced Three-Phase (Star / Delta) Analyzer
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            John Bird Ch. 23 · Compare Y and Δ voltage/current √3 relationships and total 3φ power.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setConnection('star')}
              className={`px-3 py-1 rounded-md transition ${
                connection === 'star'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-cyan-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Star (Y)
            </button>
            <button
              type="button"
              onClick={() => setConnection('delta')}
              className={`px-3 py-1 rounded-md transition ${
                connection === 'delta'
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-cyan-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Delta (Δ)
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2 mb-4">
        <canvas ref={canvasRef} className="w-full h-auto block rounded" />
      </div>

      {/* Key √3 Readouts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        <ReadoutCard
          label="Line Voltage VL"
          value={`${vLine.toFixed(1)} V`}
          sub={connection === 'star' ? '= √3 × VP' : '= VP'}
        />
        <ReadoutCard
          label="Phase Voltage VP"
          value={`${calc.vPhase.toFixed(1)} V`}
          sub={connection === 'star' ? '= VL / √3' : '= VL'}
        />
        <ReadoutCard
          label="Line Current IL"
          value={formatEngineeringValue(calc.iLine, 'A', 3)}
          sub={connection === 'star' ? '= IP' : '= √3 × IP'}
        />
        <ReadoutCard
          label="Phase Current IP"
          value={formatEngineeringValue(calc.iPhase, 'A', 3)}
          sub={connection === 'star' ? '= IL' : '= IL / √3'}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        <ReadoutCard label="Active Power P" value={formatEngineeringValue(calc.pTotal, 'W', 3)} sub="√3·VL·IL·cos φ" accent />
        <ReadoutCard label="Reactive Power Q" value={formatEngineeringValue(calc.qTotal, 'var', 3)} sub="√3·VL·IL·sin φ" />
        <ReadoutCard label="Apparent Power S" value={formatEngineeringValue(calc.sTotal, 'VA', 3)} sub="√3·VL·IL" />
        <ReadoutCard
          label="Power Factor"
          value={calc.pf.toFixed(3)}
          sub={phiDeg === 0 ? 'Unity' : phiDeg > 0 ? 'Lagging (inductive)' : 'Leading (capacitive)'}
        />
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <label className="block rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2">
          <div className="flex justify-between mb-1">
            <span>Line Voltage (VL)</span>
            <span className="font-mono font-semibold text-sky-600 dark:text-cyan-400">{vLine} V</span>
          </div>
          <input type="range" min={100} max={690} step={10} value={vLine} onChange={(e) => setVLine(Number(e.target.value))} className="w-full accent-sky-600 dark:accent-cyan-400" />
        </label>
        <label className="block rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2">
          <div className="flex justify-between mb-1">
            <span>Phase Impedance (Zp)</span>
            <span className="font-mono font-semibold text-sky-600 dark:text-cyan-400">{zPhase} Ω</span>
          </div>
          <input type="range" min={5} max={200} step={1} value={zPhase} onChange={(e) => setZPhase(Number(e.target.value))} className="w-full accent-sky-600 dark:accent-cyan-400" />
        </label>
        <label className="block rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2">
          <div className="flex justify-between mb-1">
            <span>Load Phase Angle (φ)</span>
            <span className="font-mono font-semibold text-sky-600 dark:text-cyan-400">{phiDeg}°</span>
          </div>
          <input type="range" min={-60} max={60} step={1} value={phiDeg} onChange={(e) => setPhiDeg(Number(e.target.value))} className="w-full accent-sky-600 dark:accent-cyan-400" />
        </label>
      </div>
    </div>
  );
}

function ReadoutCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-2.5 ${
        accent
          ? 'border-sky-300 dark:border-cyan-700/70 bg-sky-50 dark:bg-cyan-950/35'
          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
      }`}
    >
      <div className="text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</div>
      <div className="font-mono text-sm font-bold mt-0.5">{value}</div>
      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{sub}</div>
    </div>
  );
}
