import { useEffect, useMemo, useRef, useState } from 'react';
import { formatEngineeringValue } from '../../engine/componentCatalog';

type MachineTab = 'transformer' | 'dc_machine' | 'induction';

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

export function TransformerMachineVisualizer() {
  const [tab, setTab] = useState<MachineTab>('transformer');
  const isDark = useIsDarkMode();

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm text-slate-900 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Transformers &amp; Electrical Machines Lab
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            John Bird Ch. 24–26 · Interactive models for Transformers, DC Machines &amp; 3-Phase Induction Motors.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium">
          {(
            [
              ['transformer', 'Transformer'],
              ['dc_machine', 'DC Machine'],
              ['induction', 'Induction Motor'],
            ] as Array<[MachineTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1 rounded-md transition ${
                tab === id
                  ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-cyan-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'transformer' && <TransformerTab isDark={isDark} />}
      {tab === 'dc_machine' && <DcMachineTab isDark={isDark} />}
      {tab === 'induction' && <InductionMotorTab isDark={isDark} />}
    </div>
  );
}

/* ==================== TAB 1: TRANSFORMER ==================== */
function TransformerTab({ isDark }: { isDark: boolean }) {
  const [n1, setN1] = useState(500);
  const [n2, setN2] = useState(100);
  const [v1, setV1] = useState(230);
  const [freq, setFreq] = useState(50);
  const [areaCm2, setAreaCm2] = useState(25);
  const [bMax, setBMax] = useState(1.1);
  const [rLoad, setRLoad] = useState(10);

  const xf = useMemo(() => {
    const ratio = n1 / n2;
    const v2 = v1 * (n2 / n1);
    const phiMax = bMax * (areaCm2 * 1e-4); // Wb
    const e1 = 4.44 * freq * n1 * phiMax;
    const i2 = rLoad > 0 ? v2 / rLoad : 0;
    const i1 = i2 / ratio;
    const rReflected = ratio * ratio * rLoad;
    const pOut = v2 * i2;
    // Representative core + copper loss model for efficiency display
    const pCore = 18 * (freq / 50) * (bMax / 1.1) ** 2;
    const pCu = i1 * i1 * 1.2 + i2 * i2 * 0.08;
    const eta = pOut + pCore + pCu > 0 ? (pOut / (pOut + pCore + pCu)) * 100 : 0;
    return { ratio, v2, phiMax, e1, i1, i2, rReflected, pOut, pCore, pCu, eta };
  }, [n1, n2, v1, freq, areaCm2, bMax, rLoad]);

  return (
    <div>
      {/* Coupled Core Diagram */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 mb-4">
        <svg viewBox="0 0 540 165" className="w-full max-w-2xl mx-auto block" role="img" aria-label="Single-phase transformer magnetic core">
          <defs>
            <style>{`
              @keyframes xfFlux {
                0% { stroke-dashoffset: 0; }
                100% { stroke-dashoffset: -36; }
              }
            `}</style>
          </defs>
          {/* Laminated core */}
          <rect x="150" y="20" width="240" height="125" rx="8" fill="none" stroke={isDark ? '#334155' : '#64748b'} strokeWidth="26" />
          {/* Animated flux loop */}
          <rect
            x="150"
            y="20"
            width="240"
            height="125"
            rx="8"
            fill="none"
            stroke={isDark ? '#22d3ee' : '#0284c7'}
            strokeWidth="3"
            strokeDasharray="10 8"
            style={{ animation: `xfFlux ${Math.max(0.4, 2.2 - freq / 120)}s linear infinite` }}
          />
          {/* Primary winding */}
          {[42, 60, 78, 96, 114].map((y) => (
            <line key={`p-${y}`} x1="126" y1={y} x2="174" y2={y + 8} stroke="#f59e0b" strokeWidth="5.5" strokeLinecap="round" />
          ))}
          <text x="80" y="72" textAnchor="middle" fontSize="11.5" fontFamily="ui-monospace, monospace" fill="#f59e0b" fontWeight="600">
            V₁ = {v1} V
          </text>
          <text x="80" y="90" textAnchor="middle" fontSize="10.5" fontFamily="ui-monospace, monospace" className="fill-slate-600 dark:fill-slate-300">
            N₁ = {n1}
          </text>
          <text x="80" y="106" textAnchor="middle" fontSize="10.5" fontFamily="ui-monospace, monospace" className="fill-slate-500 dark:fill-slate-400">
            I₁ = {xf.i1.toFixed(2)} A
          </text>

          {/* Secondary winding */}
          {[46, 66, 86, 106].map((y) => (
            <line key={`s-${y}`} x1="366" y1={y} x2="414" y2={y + 8} stroke="#10b981" strokeWidth="5.5" strokeLinecap="round" />
          ))}
          <text x="462" y="72" textAnchor="middle" fontSize="11.5" fontFamily="ui-monospace, monospace" fill="#10b981" fontWeight="600">
            V₂ = {xf.v2.toFixed(1)} V
          </text>
          <text x="462" y="90" textAnchor="middle" fontSize="10.5" fontFamily="ui-monospace, monospace" className="fill-slate-600 dark:fill-slate-300">
            N₂ = {n2}
          </text>
          <text x="462" y="106" textAnchor="middle" fontSize="10.5" fontFamily="ui-monospace, monospace" className="fill-slate-500 dark:fill-slate-400">
            I₂ = {xf.i2.toFixed(2)} A
          </text>

          {/* Center Core Label */}
          <text x="270" y="74" textAnchor="middle" fontSize="11" fontFamily="ui-monospace, monospace" className="fill-slate-700 dark:fill-slate-200" fontWeight="600">
            Φm = {formatEngineeringValue(xf.phiMax, 'Wb', 3)}
          </text>
          <text x="270" y="92" textAnchor="middle" fontSize="10" fontFamily="ui-monospace, monospace" className="fill-sky-600 dark:fill-cyan-400">
            {xf.ratio > 1 ? 'Step-Down' : xf.ratio < 1 ? 'Step-Up' : 'Isolating'} ({xf.ratio.toFixed(2)}:1)
          </text>
          <text x="270" y="108" textAnchor="middle" fontSize="10" fontFamily="ui-monospace, monospace" className="fill-slate-500 dark:fill-slate-400">
            η ≈ {xf.eta.toFixed(1)}%
          </text>
        </svg>
      </div>

      {/* Readouts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
        <Metric label="V₂ Output" value={`${xf.v2.toFixed(1)} V`} accent />
        <Metric label="EMF E₁ (4.44fNΦ)" value={`${xf.e1.toFixed(1)} V`} />
        <Metric label="Peak Flux Φm" value={formatEngineeringValue(xf.phiMax, 'Wb', 3)} />
        <Metric label="I₁ / I₂" value={`${xf.i1.toFixed(2)} / ${xf.i2.toFixed(2)} A`} />
        <Metric label="Reflected R₁'" value={formatEngineeringValue(xf.rReflected, 'Ω', 3)} />
        <Metric label="Efficiency η" value={`${xf.eta.toFixed(1)}%`} />
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <MiniSlider label="Primary Turns (N₁)" value={n1} min={50} max={2000} step={25} display={`${n1}`} onChange={setN1} />
        <MiniSlider label="Secondary Turns (N₂)" value={n2} min={20} max={2000} step={10} display={`${n2}`} onChange={setN2} />
        <MiniSlider label="Primary Voltage (V₁)" value={v1} min={12} max={480} step={1} display={`${v1} V`} onChange={setV1} />
        <MiniSlider label="Frequency (f)" value={freq} min={25} max={400} step={5} display={`${freq} Hz`} onChange={setFreq} />
        <MiniSlider label="Core Area (A)" value={areaCm2} min={5} max={100} step={1} display={`${areaCm2} cm²`} onChange={setAreaCm2} />
        <MiniSlider label="Peak Flux Dens. (Bm)" value={bMax} min={0.3} max={1.6} step={0.05} display={`${bMax.toFixed(2)} T`} onChange={setBMax} />
        <MiniSlider label="Load Resistor (RL)" value={rLoad} min={1} max={200} step={1} display={`${rLoad} Ω`} onChange={setRLoad} />
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2 flex flex-col justify-center">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Output Power</div>
          <div className="font-mono text-sm font-bold">{formatEngineeringValue(xf.pOut, 'W', 3)}</div>
        </div>
      </div>
    </div>
  );
}

/* ==================== TAB 2: DC MACHINE ==================== */
function DcMachineTab({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<'motor' | 'generator'>('motor');
  const [vTerm, setVTerm] = useState(220);
  const [ra, setRa] = useState(0.8);
  const [ia, setIa] = useState(25);
  const [phiMwb, setPhiMwb] = useState(18);
  const [zCond, setZCond] = useState(400);
  const [polePairs, setPolePairs] = useState(2);
  const [speedRpm, setSpeedRpm] = useState(1200);

  const dc = useMemo(() => {
    const phi = phiMwb * 1e-3;
    const emfFromCircuit = mode === 'motor' ? Math.max(0, vTerm - ia * ra) : vTerm + ia * ra;
    // Lap winding (c = p) EMF equation: E = (p * Φ * Z * n) / (60 * c) -> with c=1 wave or c=p lap
    const emfFromSpeed = (polePairs * phi * zCond * speedRpm) / 60;
    const omega = (2 * Math.PI * speedRpm) / 60;
    const pMech = emfFromCircuit * ia;
    const torque = omega > 0 ? pMech / omega : 0;
    const pLoss = ia * ia * ra;
    const eff =
      mode === 'motor'
        ? vTerm * ia > 0
          ? (pMech / (vTerm * ia)) * 100
          : 0
        : vTerm * ia + pLoss > 0
          ? ((vTerm * ia) / (vTerm * ia + pLoss)) * 100
          : 0;
    return { emfFromCircuit, emfFromSpeed, omega, pMech, torque, pLoss, eff };
  }, [mode, vTerm, ia, ra, phiMwb, zCond, polePairs, speedRpm]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 520;
    const h = 185;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = isDark ? '#060a10' : '#f8fafc';
    const grid = isDark ? '#142032' : '#e2e8f0';
    const axis = isDark ? '#475569' : '#64748b';
    const textCol = isDark ? '#cbd5e1' : '#334155';
    const curveCol = mode === 'motor' ? '#10b981' : '#f59e0b';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const pad = { left: 52, right: 20, top: 20, bottom: 34 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    ctx.strokeStyle = grid;
    for (let i = 0; i <= 4; i++) {
      const gy = pad.top + (i / 4) * ph;
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(pad.left + pw, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = axis;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + ph);
    ctx.lineTo(pad.left + pw, pad.top + ph);
    ctx.stroke();

    const iaMax = 80;
    const xOf = (iVal: number) => pad.left + (Math.min(iaMax, Math.max(0, iVal)) / iaMax) * pw;

    const kPhi = (polePairs * (phiMwb * 1e-3) * zCond) / 60;
    const yMax = mode === 'motor' ? Math.max(2000, Math.ceil((vTerm / Math.max(0.05, kPhi)) * 1.15 / 500) * 500) : Math.max(300, Math.ceil(dc.emfFromCircuit * 1.15 / 50) * 50);
    const yOf = (val: number) => pad.top + ph - (Math.min(yMax, Math.max(0, val)) / yMax) * ph;

    // Characteristic line
    ctx.strokeStyle = curveCol;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const curr = (s / 40) * iaMax;
      const val =
        mode === 'motor'
          ? Math.max(0, (vTerm - curr * ra) / Math.max(0.05, kPhi))
          : Math.max(0, dc.emfFromCircuit - curr * ra);
      if (s === 0) ctx.moveTo(xOf(curr), yOf(val));
      else ctx.lineTo(xOf(curr), yOf(val));
    }
    ctx.stroke();

    // Operating point
    const opVal =
      mode === 'motor'
        ? Math.max(0, (vTerm - ia * ra) / Math.max(0.05, kPhi))
        : vTerm;
    ctx.fillStyle = isDark ? '#22d3ee' : '#0284c7';
    ctx.beginPath();
    ctx.arc(xOf(ia), yOf(opVal), 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = textCol;
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.fillText(
      mode === 'motor'
        ? 'Speed n vs Armature Current Ia  [n = (V − Ia·Ra) / kΦ]'
        : 'Terminal Voltage V vs Ia  [V = E − Ia·Ra]',
      pad.left + 8,
      pad.top + 12,
    );
    ctx.textAlign = 'center';
    ctx.fillText('Armature Current Ia (A)', pad.left + pw / 2, h - 8);
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(yMax)), pad.left - 6, pad.top + 8);
    ctx.fillText('0', pad.left - 6, pad.top + ph + 3);
  }, [dc.emfFromCircuit, ia, isDark, mode, phiMwb, polePairs, ra, vTerm, zCond]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <button
          type="button"
          onClick={() => setMode('motor')}
          className={`px-3 py-1 rounded-md text-xs font-medium border transition ${
            mode === 'motor'
              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
              : 'border-slate-200 dark:border-slate-700'
          }`}
        >
          DC Motor (E = V − IaRa)
        </button>
        <button
          type="button"
          onClick={() => setMode('generator')}
          className={`px-3 py-1 rounded-md text-xs font-medium border transition ${
            mode === 'generator'
              ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
              : 'border-slate-200 dark:border-slate-700'
          }`}
        >
          DC Generator (E = V + IaRa)
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2 mb-4">
        <canvas ref={canvasRef} className="w-full h-auto rounded" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
        <Metric label={mode === 'motor' ? 'Back-EMF E' : 'Generated EMF E'} value={`${dc.emfFromCircuit.toFixed(1)} V`} accent />
        <Metric label="EMF (pΦZn/60)" value={`${dc.emfFromSpeed.toFixed(1)} V`} />
        <Metric label="Torque T" value={`${dc.torque.toFixed(2)} N·m`} />
        <Metric label="Ia²Ra Loss" value={`${dc.pLoss.toFixed(1)} W`} />
        <Metric label="Armature Eff." value={`${dc.eff.toFixed(1)}%`} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <MiniSlider label="Terminal V" value={vTerm} min={24} max={440} step={2} display={`${vTerm} V`} onChange={setVTerm} />
        <MiniSlider label="Armature Ra" value={ra} min={0.1} max={5} step={0.1} display={`${ra.toFixed(1)} Ω`} onChange={setRa} />
        <MiniSlider label="Armature Ia" value={ia} min={1} max={80} step={1} display={`${ia} A`} onChange={setIa} />
        <MiniSlider label="Flux Φ" value={phiMwb} min={5} max={60} step={1} display={`${phiMwb} mWb`} onChange={setPhiMwb} />
        <MiniSlider label="Conductors Z" value={zCond} min={100} max={1000} step={20} display={`${zCond}`} onChange={setZCond} />
        <MiniSlider label="Pole Pairs (p)" value={polePairs} min={1} max={4} step={1} display={`${polePairs}`} onChange={setPolePairs} />
        <MiniSlider label="Speed (n)" value={speedRpm} min={200} max={3000} step={50} display={`${speedRpm} rpm`} onChange={setSpeedRpm} />
      </div>
    </div>
  );
}

/* ==================== TAB 3: 3-PHASE INDUCTION MOTOR ==================== */
function InductionMotorTab({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statorAngleRef = useRef(0);
  const rotorAngleRef = useRef(0);

  const [freq, setFreq] = useState(50);
  const [polePairs, setPolePairs] = useState(2);
  const [slipPct, setSlipPct] = useState(4.0);

  const ind = useMemo(() => {
    const s = slipPct / 100;
    const ns = (60 * freq) / polePairs; // rpm
    const nr = ns * (1 - s);
    const fr = s * freq;
    // Normalized Kloss torque-slip equation: T/Tmax = 2 / (s/smax + smax/s)
    const sMax = 0.2;
    const tNorm = 2 / (s / sMax + sMax / Math.max(0.0005, s));
    return { s, ns, nr, fr, sMax, tNorm };
  }, [freq, polePairs, slipPct]);

  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const syncSpeedRad = (freq / 50) * (2 / polePairs) * 2.1;
      statorAngleRef.current = (statorAngleRef.current + dt * syncSpeedRad) % (Math.PI * 2);
      rotorAngleRef.current = (rotorAngleRef.current + dt * syncSpeedRad * (1 - ind.s)) % (Math.PI * 2);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = 640;
          const h = 215;
          canvas.width = w * dpr;
          canvas.height = h * dpr;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const bg = isDark ? '#060a10' : '#f8fafc';
          const grid = isDark ? '#142032' : '#e2e8f0';
          const axis = isDark ? '#475569' : '#64748b';
          const textCol = isDark ? '#cbd5e1' : '#334155';

          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Left: Animated Rotating Stator Field + Rotor
          const cx = 112;
          const cy = h / 2;
          const rOuter = 74;
          const rRotor = 46;

          ctx.strokeStyle = isDark ? '#334155' : '#64748b';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
          ctx.stroke();

          // Rotating magnetic field vector (cyan)
          const fx = cx + Math.cos(statorAngleRef.current) * (rOuter - 10);
          const fy = cy + Math.sin(statorAngleRef.current) * (rOuter - 10);
          ctx.strokeStyle = isDark ? '#22d3ee' : '#0284c7';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(fx, fy);
          ctx.stroke();
          ctx.fillStyle = isDark ? '#22d3ee' : '#0284c7';
          ctx.beginPath();
          ctx.arc(fx, fy, 6, 0, Math.PI * 2);
          ctx.fill();

          // Rotor cage
          ctx.fillStyle = isDark ? '#1e293b' : '#cbd5e1';
          ctx.beginPath();
          ctx.arc(cx, cy, rRotor, 0, Math.PI * 2);
          ctx.fill();

          // Squirrel-cage rotor bars
          const bars = 8;
          for (let i = 0; i < bars; i++) {
            const ba = rotorAngleRef.current + (i * Math.PI * 2) / bars;
            const bx = cx + Math.cos(ba) * (rRotor - 8);
            const by = cy + Math.sin(ba) * (rRotor - 8);
            ctx.fillStyle = i === 0 ? '#f59e0b' : '#94a3b8';
            ctx.beginPath();
            ctx.arc(bx, by, i === 0 ? 5 : 3.5, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = textCol;
          ctx.font = '10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText('Stator B (ns) vs Rotor (nr)', cx, h - 10);

          // Right: Torque-Slip Curve (slip 100% -> 0% left-to-right or 0% -> 100%?)
          // Standard textbook view: Speed 0 -> ns (left to right), so slip 100% -> 0%
          const padL = 248;
          const padR = 24;
          const padT = 26;
          const padB = 34;
          const pw = w - padL - padR;
          const ph = h - padT - padB;

          ctx.strokeStyle = grid;
          ctx.lineWidth = 1;
          for (let i = 0; i <= 4; i++) {
            const gy = padT + (i / 4) * ph;
            ctx.beginPath();
            ctx.moveTo(padL, gy);
            ctx.lineTo(padL + pw, gy);
            ctx.stroke();
          }

          ctx.strokeStyle = axis;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(padL, padT);
          ctx.lineTo(padL, padT + ph);
          ctx.lineTo(padL + pw, padT + ph);
          ctx.stroke();

          const xOfSlip = (sVal: number) => padL + (1 - sVal) * pw;
          const yOfTorque = (tn: number) => padT + ph - (tn / 1.1) * ph;

          // Curve
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const sv = 1 - i / 140;
            const tn = sv <= 0.0005 ? 0 : 2 / (sv / ind.sMax + ind.sMax / sv);
            const px = xOfSlip(sv);
            const py = yOfTorque(tn);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Max torque reference line
          const pxMax = xOfSlip(ind.sMax);
          const pyMax = yOfTorque(1);
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(pxMax, padT + ph);
          ctx.lineTo(pxMax, pyMax);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#a78bfa';
          ctx.font = '9.5px ui-monospace, monospace';
          ctx.fillText('Tmax (s=20%)', pxMax, pyMax - 6);

          // Operating point dot
          const opX = xOfSlip(ind.s);
          const opY = yOfTorque(ind.tNorm);
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.arc(opX, opY, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isDark ? '#fff' : '#0f172a';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          ctx.fillStyle = textCol;
          ctx.textAlign = 'left';
          ctx.font = '10.5px ui-sans-serif, system-ui, sans-serif';
          ctx.fillText('Torque–Speed / Slip Characteristic (s = 100% → 0%)', padL, 16);
          ctx.font = '10px ui-monospace, monospace';
          ctx.fillText('Start (s=100%, 0 rpm)', padL, h - 10);
          ctx.textAlign = 'right';
          ctx.fillText(`Sync (s=0%, ${ind.ns.toFixed(0)} rpm)`, padL + pw, h - 10);
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [freq, ind.ns, ind.s, ind.sMax, ind.tNorm, isDark, polePairs]);

  return (
    <div>
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2 mb-4">
        <canvas ref={canvasRef} className="w-full h-auto block rounded" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        <Metric label="Sync Speed ns" value={`${ind.ns.toFixed(0)} rpm`} accent />
        <Metric label="Rotor Speed nr" value={`${ind.nr.toFixed(0)} rpm`} />
        <Metric label="Rotor Freq fr = s·f" value={`${ind.fr.toFixed(2)} Hz`} />
        <Metric label="Torque (T / Tmax)" value={`${(ind.tNorm * 100).toFixed(1)}%`} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <MiniSlider label="Supply Freq (f)" value={freq} min={25} max={100} step={1} display={`${freq} Hz`} onChange={setFreq} />
        <MiniSlider label="Pole Pairs (p)" value={polePairs} min={1} max={4} step={1} display={`${polePairs} (${polePairs * 2}-pole)`} onChange={setPolePairs} />
        <MiniSlider label="Slip (s)" value={slipPct} min={0.5} max={100} step={0.5} display={`${slipPct.toFixed(1)}%`} onChange={setSlipPct} />
      </div>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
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
    </div>
  );
}

function MiniSlider({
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
      <div className="flex justify-between gap-1 mb-1">
        <span className="text-[11px] text-slate-600 dark:text-slate-300">{label}</span>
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
