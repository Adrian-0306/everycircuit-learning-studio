import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Sparkles } from 'lucide-react';
import { formatEngineeringValue } from '../../engine/componentCatalog';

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

export function PhasorSineVisualizer() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0);

  const [r, setR] = useState(100); // Ohms
  const [lMh, setLMh] = useState(250); // mH
  const [cUf, setCUf] = useState(40); // uF
  const [freq, setFreq] = useState(50); // Hz
  const [vRms, setVRms] = useState(100); // V
  const [playing, setPlaying] = useState(true);

  const ac = useMemo(() => {
    const omega = 2 * Math.PI * freq;
    const l = lMh * 1e-3;
    const c = cUf * 1e-6;
    const xL = omega * l;
    const xC = c > 0 ? 1 / (omega * c) : 0;
    const xNet = xL - xC;
    const z = Math.hypot(r, xNet);
    const phiRad = Math.atan2(xNet, r);
    const phiDeg = (phiRad * 180) / Math.PI;
    const iRms = z > 0 ? vRms / z : 0;
    const vR = iRms * r;
    const vL = iRms * xL;
    const vC = iRms * xC;
    const p = vRms * iRms * Math.cos(phiRad);
    const q = vRms * iRms * Math.sin(phiRad);
    const s = vRms * iRms;
    const pf = Math.cos(phiRad);
    const f0 = l > 0 && c > 0 ? 1 / (2 * Math.PI * Math.sqrt(l * c)) : null;
    const isResonant = f0 !== null && Math.abs(freq - f0) / f0 < 0.05;
    return { xL, xC, xNet, z, phiRad, phiDeg, iRms, vR, vL, vC, p, q, s, pf, f0, isResonant };
  }, [r, lMh, cUf, freq, vRms]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (playing) {
        // Visually readable angular velocity proportional to freq
        const visualSpeed = 0.8 + (freq / 500) * 2.4;
        angleRef.current = (angleRef.current + dt * visualSpeed * 1.4) % (Math.PI * 2);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = 680;
          const h = 250;
          canvas.width = w * dpr;
          canvas.height = h * dpr;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const bg = isDark ? '#060a10' : '#f8fafc';
          const grid = isDark ? '#142032' : '#e2e8f0';
          const axis = isDark ? '#334155' : '#94a3b8';
          const textCol = isDark ? '#cbd5e1' : '#334155';
          const vColor = isDark ? '#22d3ee' : '#0284c7';
          const iColor = '#f59e0b';
          const vrColor = '#10b981';
          const vxColor = '#a78bfa';

          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Layout: left phasor circle, right sinewave chart
          const cx = 128;
          const cy = h / 2;
          const radius = 84;
          const waveX0 = 264;
          const waveW = 392;

          // Phasor grid circle
          ctx.strokeStyle = grid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = axis;
          ctx.beginPath();
          ctx.moveTo(cx - radius - 14, cy);
          ctx.lineTo(cx + radius + 14, cy);
          ctx.moveTo(cx, cy - radius - 14);
          ctx.lineTo(cx, cy + radius + 14);
          ctx.stroke();

          // Wave chart grid
          ctx.strokeStyle = grid;
          for (let i = 0; i <= 4; i++) {
            const gy = cy - radius + (i / 4) * (2 * radius);
            ctx.beginPath();
            ctx.moveTo(waveX0, gy);
            ctx.lineTo(waveX0 + waveW, gy);
            ctx.stroke();
          }
          for (let i = 0; i <= 8; i++) {
            const gx = waveX0 + (i / 8) * waveW;
            ctx.beginPath();
            ctx.moveTo(gx, cy - radius);
            ctx.lineTo(gx, cy + radius);
            ctx.stroke();
          }
          ctx.strokeStyle = axis;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(waveX0, cy);
          ctx.lineTo(waveX0 + waveW, cy);
          ctx.stroke();

          const theta = angleRef.current; // Supply voltage phasor angle
          const iTheta = theta - ac.phiRad; // Current lags by +phi when inductive

          const vLen = radius * 0.92;
          // Scale current phasor visually so it's always crisp alongside V
          const iLen = Math.min(radius * 0.85, Math.max(radius * 0.38, radius * 0.68));
          const vrLen = vRms > 0 ? Math.min(vLen, (ac.vR / vRms) * vLen) : 0;

          const drawArrow = (ang: number, len: number, col: string, width: number, label: string) => {
            const ex = cx + Math.cos(ang) * len;
            const ey = cy - Math.sin(ang) * len;
            ctx.strokeStyle = col;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(ex, ey);
            ctx.stroke();

            const head = 7;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex - head * Math.cos(ang - 0.35), ey + head * Math.sin(ang - 0.35));
            ctx.lineTo(ex - head * Math.cos(ang + 0.35), ey + head * Math.sin(ang + 0.35));
            ctx.closePath();
            ctx.fill();

            ctx.font = 'bold 11px ui-monospace, monospace';
            ctx.fillText(label, ex + Math.cos(ang) * 10 - 4, ey - Math.sin(ang) * 10 + 4);
            return { ex, ey };
          };

          // Component phasors V_R and V_L-V_C
          const vrTip = drawArrow(iTheta, vrLen, vrColor, 1.8, 'Vr');
          const vTip = drawArrow(theta, vLen, vColor, 2.8, 'V');
          // Dashed reactive leg completing right triangle to V tip
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = vxColor;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(vrTip.ex, vrTip.ey);
          ctx.lineTo(vTip.ex, vTip.ey);
          ctx.stroke();
          ctx.setLineDash([]);

          const iTip = drawArrow(iTheta, iLen, iColor, 2.4, 'I');

          // Phase arc between I and V
          ctx.strokeStyle = vxColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          const aStart = -theta;
          const aEnd = -iTheta;
          ctx.arc(cx, cy, 24, Math.min(aStart, aEnd), Math.max(aStart, aEnd));
          ctx.stroke();

          // Horizontal projection lines connecting phasors to sinewave origin
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = vColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(vTip.ex, vTip.ey);
          ctx.lineTo(waveX0, vTip.ey);
          ctx.stroke();

          ctx.strokeStyle = iColor;
          ctx.beginPath();
          ctx.moveTo(iTip.ex, iTip.ey);
          ctx.lineTo(waveX0, iTip.ey);
          ctx.stroke();
          ctx.setLineDash([]);

          // Sinewaves across 2 full cycles (0..4π)
          const samples = 220;
          ctx.strokeStyle = vColor;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let i = 0; i <= samples; i++) {
            const u = i / samples;
            const px = waveX0 + u * waveW;
            const py = cy - Math.sin(theta - u * Math.PI * 4) * vLen;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          ctx.strokeStyle = iColor;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          for (let i = 0; i <= samples; i++) {
            const u = i / samples;
            const px = waveX0 + u * waveW;
            const py = cy - Math.sin(iTheta - u * Math.PI * 4) * iLen;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Anchor dots at wave start
          ctx.fillStyle = vColor;
          ctx.beginPath();
          ctx.arc(waveX0, vTip.ey, 4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = iColor;
          ctx.beginPath();
          ctx.arc(waveX0, iTip.ey, 4, 0, Math.PI * 2);
          ctx.fill();

          // Labels
          ctx.fillStyle = textCol;
          ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
          ctx.fillText('Rotating Phasors (CCW)', 62, 18);
          ctx.fillText('Time-Domain Waveforms (2 cycles)', waveX0 + 95, 18);
          ctx.font = '10px ui-monospace, monospace';
          ctx.fillStyle = vxColor;
          ctx.fillText(
            `φ = ${ac.phiDeg.toFixed(1)}° (${Math.abs(ac.phiDeg) < 1 ? 'in phase' : ac.phiDeg > 0 ? 'I lags V' : 'I leads V'})`,
            waveX0,
            h - 10,
          );
          ctx.fillStyle = textCol;
          ctx.fillText(`v(t), i(t)`, waveX0 + waveW - 60, h - 10);
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [ac.phiDeg, ac.phiRad, ac.vR, freq, isDark, playing, vRms]);

  // Triangle coordinates for SVG Impedance & Power triangles (collision-free across all φ)
  const buildTriangle = (adj: number, opp: number, hyp: number) => {
    const ox = 72;
    const scale = 92 / Math.max(hyp, 1);
    const w = Math.max(8, adj * scale);
    const h = opp * scale;
    const isPos = h >= 0;
    const baseY = isPos ? 108 : 30;
    const topY = baseY - h;
    const isFlat = Math.abs(h) < 28;
    const midY = (baseY + topY) / 2;

    const baseLabel = {
      x: ox + w / 2,
      y: isPos ? baseY + 18 : baseY - 12,
    };

    const oppLabel = {
      x: ox + w + 8,
      y: isFlat
        ? isPos
          ? baseY - 4
          : baseY + 12
        : midY + 4,
    };

    const hypLabel = isFlat
      ? {
          x: ox + w / 2,
          y: isPos ? Math.min(baseY - 22, topY - 10) : Math.max(baseY + 26, topY + 16),
          anchor: 'middle' as const,
        }
      : {
          x: ox + Math.max(0, w / 2 - 6),
          y: isPos ? Math.min(baseY - 14, midY - 6) : Math.max(baseY + 18, midY + 14),
          anchor: 'end' as const,
        };

    return { ox, w, h, baseY, topY, baseLabel, oppLabel, hypLabel };
  };

  const impTri = buildTriangle(r, ac.xNet, ac.z);
  const powTri = buildTriangle(ac.p, ac.q, ac.s);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm text-slate-900 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Series RLC Phasor, Sinewave &amp; Triangle Visualizer
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            John Bird Ch. 16–18 · Synchronized rotating phasors, impedance &amp; power triangles, resonance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ac.f0 !== null && (
            <button
              type="button"
              onClick={() => setFreq(Math.min(500, Math.max(10, Math.round(ac.f0! * 10) / 10)))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition ${
                ac.isResonant
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-sky-400 dark:hover:border-cyan-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {ac.isResonant
                ? `At Resonance (f₀ = ${ac.f0.toFixed(1)} Hz)`
                : `Tune f₀ (${ac.f0.toFixed(1)} Hz)`}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium transition"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>

      {/* Synchronized Phasor + Sine Canvas */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2 mb-4">
        <canvas ref={canvasRef} className="w-full h-auto block rounded" />
      </div>

      {/* Readouts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-4">
        {[
          { label: 'XL', value: formatEngineeringValue(ac.xL, 'Ω', 3) },
          { label: 'XC', value: formatEngineeringValue(ac.xC, 'Ω', 3) },
          { label: 'Impedance Z', value: formatEngineeringValue(ac.z, 'Ω', 3) },
          { label: 'Current I', value: formatEngineeringValue(ac.iRms, 'A', 3) },
          { label: 'Phase φ', value: `${ac.phiDeg.toFixed(1)}°` },
          { label: 'Power Factor', value: ac.pf.toFixed(3) },
          { label: 'Resonance f₀', value: ac.f0 ? `${ac.f0.toFixed(1)} Hz` : '—', highlight: ac.isResonant },
        ].map((item) => (
          <div
            key={item.label}
            className={`rounded-lg border p-2 ${
              item.highlight
                ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className="font-mono text-xs font-bold mt-0.5">{item.value}</div>
          </div>
        ))}
      </div>

      {/* Triangles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        {/* Impedance Triangle */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Impedance Triangle (Ω)
          </div>
          <svg viewBox="0 0 280 140" className="w-full h-32">
            <polygon
              points={`${impTri.ox},${impTri.baseY} ${impTri.ox + impTri.w},${impTri.baseY} ${impTri.ox + impTri.w},${impTri.topY}`}
              fill={isDark ? 'rgba(34,211,238,0.12)' : 'rgba(2,132,199,0.12)'}
              stroke="none"
            />
            <line x1={impTri.ox} y1={impTri.baseY} x2={impTri.ox + impTri.w} y2={impTri.baseY} stroke="#10b981" strokeWidth="2.5" />
            <line x1={impTri.ox + impTri.w} y1={impTri.baseY} x2={impTri.ox + impTri.w} y2={impTri.topY} stroke="#a78bfa" strokeWidth="2.5" />
            <line x1={impTri.ox} y1={impTri.baseY} x2={impTri.ox + impTri.w} y2={impTri.topY} stroke={isDark ? '#22d3ee' : '#0284c7'} strokeWidth="2.5" />
            <text x={impTri.baseLabel.x} y={impTri.baseLabel.y} textAnchor="middle" fontSize="10.5" fontFamily="ui-monospace, monospace" fill="#10b981">
              R = {r} Ω
            </text>
            <text x={impTri.oppLabel.x} y={impTri.oppLabel.y} fontSize="10.5" fontFamily="ui-monospace, monospace" fill="#a78bfa">
              X = {ac.xNet.toFixed(1)} Ω
            </text>
            <text x={impTri.hypLabel.x} y={impTri.hypLabel.y} textAnchor={impTri.hypLabel.anchor} fontSize="10.5" fontFamily="ui-monospace, monospace" fill={isDark ? '#22d3ee' : '#0284c7'}>
              Z = {ac.z.toFixed(1)} Ω
            </text>
          </svg>
        </div>

        {/* Power Triangle */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
            Power Triangle (W / var / VA)
          </div>
          <svg viewBox="0 0 280 140" className="w-full h-32">
            <polygon
              points={`${powTri.ox},${powTri.baseY} ${powTri.ox + powTri.w},${powTri.baseY} ${powTri.ox + powTri.w},${powTri.topY}`}
              fill="rgba(245,158,11,0.12)"
              stroke="none"
            />
            <line x1={powTri.ox} y1={powTri.baseY} x2={powTri.ox + powTri.w} y2={powTri.baseY} stroke="#10b981" strokeWidth="2.5" />
            <line x1={powTri.ox + powTri.w} y1={powTri.baseY} x2={powTri.ox + powTri.w} y2={powTri.topY} stroke="#f59e0b" strokeWidth="2.5" />
            <line x1={powTri.ox} y1={powTri.baseY} x2={powTri.ox + powTri.w} y2={powTri.topY} stroke={isDark ? '#38bdf8' : '#0369a1'} strokeWidth="2.5" />
            <text x={powTri.baseLabel.x} y={powTri.baseLabel.y} textAnchor="middle" fontSize="10.5" fontFamily="ui-monospace, monospace" fill="#10b981">
              P = {ac.p.toFixed(1)} W
            </text>
            <text x={powTri.oppLabel.x} y={powTri.oppLabel.y} fontSize="10.5" fontFamily="ui-monospace, monospace" fill="#f59e0b">
              Q = {ac.q.toFixed(1)} var
            </text>
            <text x={powTri.hypLabel.x} y={powTri.hypLabel.y} textAnchor={powTri.hypLabel.anchor} fontSize="10.5" fontFamily="ui-monospace, monospace" fill={isDark ? '#38bdf8' : '#0369a1'}>
              S = {ac.s.toFixed(1)} VA
            </text>
          </svg>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <ParamSlider label="Resistance R" value={r} min={10} max={500} step={5} display={`${r} Ω`} onChange={setR} />
        <ParamSlider label="Inductance L" value={lMh} min={0} max={500} step={5} display={`${lMh} mH`} onChange={setLMh} />
        <ParamSlider label="Capacitance C" value={cUf} min={1} max={500} step={1} display={`${cUf} µF`} onChange={setCUf} />
        <ParamSlider label="Frequency f" value={freq} min={10} max={500} step={1} display={`${freq} Hz`} onChange={setFreq} />
        <ParamSlider label="Supply Vrms" value={vRms} min={5} max={240} step={5} display={`${vRms} V`} onChange={setVRms} />
      </div>
    </div>
  );
}

function ParamSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2">
      <div className="flex items-center justify-between gap-1 mb-1">
        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-sky-600 dark:text-cyan-400">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-600 dark:accent-cyan-400 cursor-pointer"
      />
    </label>
  );
}
