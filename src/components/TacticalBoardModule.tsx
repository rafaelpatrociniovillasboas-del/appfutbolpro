import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Hand,
  MoveRight,
  Spline,
  Undo2,
  Eraser,
  Save,
  FolderOpen,
  Trash2,
  Play,
  Square,
  Plus,
  Download,
  Users,
  RotateCcw,
  X,
} from 'lucide-react';
import { cn } from '../lib/utils';

// Pitch in "metres x10" (vertical): width 680, length 1050. Our goal is at the bottom.
const W = 680;
const H = 1050;
const PAD = 30;
const VBW = W + PAD * 2;
const VBH = H + PAD * 2;

type Team = 'home' | 'away';
type Pos = { x: number; y: number };
type Token = Pos & { id: string; team: Team | 'ball'; num?: number };
type Stroke = { id: string; kind: 'pass' | 'run'; from: Pos; to: Pos };
type Play = {
  id: string;
  name: string;
  createdAt: number;
  mode: Mode;
  tokens: Token[];
  strokes: Stroke[];
  frames: Token[][];
};
type Mode = 'f11' | 'f7' | 'f5';
type Tool = 'move' | 'pass' | 'run';

const STORAGE_KEY = 'futbolpro_tactics_plays';

// Formations: rows from our goal upwards, each number = players in that line (goalkeeper implicit).
const FORMATIONS: Record<Mode, { label: string; lines: number[] }[]> = {
  f11: [
    { label: '1-4-4-2', lines: [4, 4, 2] },
    { label: '1-4-3-3', lines: [4, 3, 3] },
    { label: '1-4-2-3-1', lines: [4, 2, 3, 1] },
    { label: '1-3-5-2', lines: [3, 5, 2] },
  ],
  f7: [
    { label: '1-2-3-1', lines: [2, 3, 1] },
    { label: '1-3-2-1', lines: [3, 2, 1] },
    { label: '1-3-3', lines: [3, 3] },
  ],
  f5: [
    { label: '1-2-2', lines: [2, 2] },
    { label: '1-1-2-1', lines: [1, 2, 1] },
  ],
};

const MODE_LABEL: Record<Mode, string> = { f11: 'Fútbol 11', f7: 'Fútbol 7', f5: 'Fútbol 5' };

const uid = () => Math.random().toString(36).slice(2, 9);

function buildTeam(team: Team, lines: number[]): Token[] {
  // home attacks upwards (goal at bottom), away mirrored.
  const own = (y: number) => (team === 'home' ? H - y : y);
  const tokens: Token[] = [{ id: `${team}-1`, team, num: 1, x: W / 2, y: own(45) }];
  const span = H / 2 - 260; // keep lines inside own half, clear of the rival
  let n = 2;
  lines.forEach((count, li) => {
    const y = 150 + (span * li) / Math.max(1, lines.length - 1 || 1);
    for (let i = 0; i < count; i++) {
      const x = (W * (i + 1)) / (count + 1);
      tokens.push({ id: `${team}-${n}`, team, num: n, x: team === 'home' ? x : W - x, y: own(y) });
      n++;
    }
  });
  return tokens;
}

function defaultTokens(mode: Mode, formation: number, rivals: boolean): Token[] {
  const f = FORMATIONS[mode][formation] ?? FORMATIONS[mode][0];
  const home = buildTeam('home', f.lines);
  const away = rivals ? buildTeam('away', FORMATIONS[mode][0].lines) : [];
  return [...home, ...away, { id: 'ball', team: 'ball', x: W / 2, y: H / 2 }];
}

function loadPlays(): Play[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Play[]) : [];
  } catch {
    return [];
  }
}

function savePlays(plays: Play[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plays));
  } catch {
    /* storage unavailable */
  }
}

function Pitch() {
  const line = { stroke: 'rgba(255,255,255,0.75)', strokeWidth: 3, fill: 'none' } as const;
  const stripes = Array.from({ length: 10 }, (_, i) => i);
  return (
    <g>
      <rect x={-PAD} y={-PAD} width={VBW} height={VBH} fill="#0f5132" />
      {stripes.map(i => (
        <rect key={i} x={0} y={(H / 10) * i} width={W} height={H / 10} fill={i % 2 ? '#13623d' : '#116038'} />
      ))}
      <rect x={0} y={0} width={W} height={H} {...line} />
      <line x1={0} y1={H / 2} x2={W} y2={H / 2} {...line} />
      <circle cx={W / 2} cy={H / 2} r={91.5} {...line} />
      <circle cx={W / 2} cy={H / 2} r={5} fill="rgba(255,255,255,0.8)" />
      {[0, 1].map(side => {
        const y0 = side === 0 ? 0 : H;
        const dir = side === 0 ? 1 : -1;
        return (
          <g key={side}>
            <rect x={W / 2 - 201.5} y={side === 0 ? 0 : H - 165} width={403} height={165} {...line} />
            <rect x={W / 2 - 91.5} y={side === 0 ? 0 : H - 55} width={183} height={55} {...line} />
            <circle cx={W / 2} cy={y0 + dir * 110} r={5} fill="rgba(255,255,255,0.8)" />
            <path
              d={`M ${W / 2 - 73} ${y0 + dir * 165} A 91.5 91.5 0 0 ${side === 0 ? 0 : 1} ${W / 2 + 73} ${y0 + dir * 165}`}
              {...line}
            />
            <rect x={W / 2 - 36.6} y={side === 0 ? -18 : H} width={73.2} height={18} fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.75)" strokeWidth={2} />
          </g>
        );
      })}
    </g>
  );
}

function Arrow({ s, preview = false }: { s: Stroke; preview?: boolean }) {
  const color = s.kind === 'pass' ? '#facc15' : '#ffffff';
  const dx = s.to.x - s.from.x;
  const dy = s.to.y - s.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const head = 22;
  const end = { x: s.to.x - ux * 4, y: s.to.y - uy * 4 };
  const left = { x: end.x - ux * head - uy * head * 0.55, y: end.y - uy * head + ux * head * 0.55 };
  const right = { x: end.x - ux * head + uy * head * 0.55, y: end.y - uy * head - ux * head * 0.55 };
  // "run" = slight curve to read as movement
  const mid = { x: (s.from.x + s.to.x) / 2 - uy * len * 0.12, y: (s.from.y + s.to.y) / 2 + ux * len * 0.12 };
  const d = s.kind === 'run'
    ? `M ${s.from.x} ${s.from.y} Q ${mid.x} ${mid.y} ${end.x - ux * head * 0.6} ${end.y - uy * head * 0.6}`
    : `M ${s.from.x} ${s.from.y} L ${end.x - ux * head * 0.6} ${end.y - uy * head * 0.6}`;
  return (
    <g opacity={preview ? 0.7 : 1} pointerEvents="none">
      <path d={d} stroke={color} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={s.kind === 'pass' ? '18 12' : undefined} />
      <polygon points={`${end.x},${end.y} ${left.x},${left.y} ${right.x},${right.y}`} fill={color} />
    </g>
  );
}

export function TacticalBoardModule() {
  const [mode, setMode] = useState<Mode>('f11');
  const [formation, setFormation] = useState(0);
  const [rivals, setRivals] = useState(true);
  const [tokens, setTokens] = useState<Token[]>(() => defaultTokens('f11', 0, true));
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [frames, setFrames] = useState<Token[][]>([]);
  const [tool, setTool] = useState<Tool>('move');
  const [history, setHistory] = useState<{ tokens: Token[]; strokes: Stroke[] }[]>([]);
  const [drawing, setDrawing] = useState<Stroke | null>(null);
  const [plays, setPlays] = useState<Play[]>(() => loadPlays());
  const [showPlays, setShowPlays] = useState(false);
  const [playName, setPlayName] = useState('');
  const [playing, setPlaying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const animRef = useRef<number | null>(null);

  const formations = FORMATIONS[mode];

  useEffect(() => () => { if (animRef.current) cancelAnimationFrame(animRef.current); }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const pushHistory = () => setHistory(h => [...h.slice(-30), { tokens, strokes }]);

  const resetBoard = (m: Mode = mode, f: number = formation, r: boolean = rivals) => {
    stopPlayback();
    pushHistory();
    setTokens(defaultTokens(m, f, r));
    setStrokes([]);
    setFrames([]);
  };

  const toPitch = (e: React.PointerEvent | PointerEvent): Pos => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.max(-PAD + 10, Math.min(W + PAD - 10, p.x)), y: Math.max(-PAD + 10, Math.min(H + PAD - 10, p.y)) };
  };

  const onTokenDown = (e: React.PointerEvent, t: Token) => {
    if (playing) return;
    if (tool !== 'move') return; // let board handle drawing
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = toPitch(e);
    pushHistory();
    dragRef.current = { id: t.id, dx: t.x - p.x, dy: t.y - p.y, moved: false };
  };

  const onBoardDown = (e: React.PointerEvent) => {
    if (playing || tool === 'move') return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const p = toPitch(e);
    setDrawing({ id: uid(), kind: tool, from: p, to: p });
  };

  const onMove = (e: React.PointerEvent) => {
    if (dragRef.current) {
      const p = toPitch(e);
      const d = dragRef.current;
      d.moved = true;
      setTokens(ts => ts.map(t => (t.id === d.id ? { ...t, x: p.x + d.dx, y: p.y + d.dy } : t)));
    } else if (drawing) {
      setDrawing({ ...drawing, to: toPitch(e) });
    }
  };

  const onUp = () => {
    if (dragRef.current) {
      if (!dragRef.current.moved) setHistory(h => h.slice(0, -1));
      dragRef.current = null;
    }
    if (drawing) {
      if (Math.hypot(drawing.to.x - drawing.from.x, drawing.to.y - drawing.from.y) > 30) {
        pushHistory();
        setStrokes(s => [...s, drawing]);
      }
      setDrawing(null);
    }
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setTokens(last.tokens);
    setStrokes(last.strokes);
    setHistory(h => h.slice(0, -1));
  };

  const addFrame = () => {
    stopPlayback();
    setFrames(f => [...f, tokens.map(t => ({ ...t }))]);
    setToast(`Paso ${frames.length + 1} guardado`);
  };

  function stopPlayback() {
    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = null;
    setPlaying(false);
  }

  const play = () => {
    const seq = [...frames, tokens.map(t => ({ ...t }))];
    if (seq.length < 2) {
      setToast('Guarda al menos 1 paso y mueve las fichas');
      return;
    }
    const final = seq[seq.length - 1];
    setPlaying(true);
    const per = 1100;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      const idx = Math.min(seq.length - 2, Math.floor(elapsed / per));
      const k = Math.min(1, (elapsed - idx * per) / per);
      const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const a = seq[idx];
      const b = seq[idx + 1];
      setTokens(b.map(tb => {
        const ta = a.find(x => x.id === tb.id) ?? tb;
        return { ...tb, x: ta.x + (tb.x - ta.x) * ease, y: ta.y + (tb.y - ta.y) * ease };
      }));
      if (elapsed < per * (seq.length - 1)) {
        animRef.current = requestAnimationFrame(tick);
      } else {
        setTokens(final);
        animRef.current = null;
        setPlaying(false);
      }
    };
    // jump to first frame, then animate
    setTokens(seq[0]);
    animRef.current = requestAnimationFrame(tick);
  };

  const savePlay = () => {
    const name = playName.trim() || `Jugada ${plays.length + 1}`;
    const p: Play = { id: uid(), name, createdAt: Date.now(), mode, tokens, strokes, frames };
    const next = [p, ...plays];
    setPlays(next);
    savePlays(next);
    setPlayName('');
    setToast(`"${name}" guardada`);
  };

  const loadPlay = (p: Play) => {
    stopPlayback();
    pushHistory();
    setMode(p.mode);
    setTokens(p.tokens);
    setStrokes(p.strokes);
    setFrames(p.frames || []);
    setShowPlays(false);
    setToast(`"${p.name}" cargada`);
  };

  const deletePlay = (id: string) => {
    const next = plays.filter(p => p.id !== id);
    setPlays(next);
    savePlays(next);
  };

  const downloadPng = async () => {
    const svg = svgRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = () => {
      const scale = 2;
      const c = document.createElement('canvas');
      c.width = VBW * scale;
      c.height = VBH * scale;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const a = document.createElement('a');
      a.download = 'pizarra-tactica.png';
      a.href = c.toDataURL('image/png');
      a.click();
    };
    img.src = url;
  };

  const cursor = tool === 'move' ? 'default' : 'crosshair';
  const sortedTokens = useMemo(() => [...tokens].sort((a, b) => (a.team === 'ball' ? 1 : b.team === 'ball' ? -1 : 0)), [tokens]);

  const ToolBtn = ({ id, icon: Icon, label }: { id: Tool; icon: React.ElementType; label: string }) => (
    <button
      onClick={() => setTool(id)}
      className={cn(
        'flex-1 flex flex-col items-center gap-1 py-2 rounded-xl border text-[11px] font-bold transition-colors',
        tool === id ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
      )}
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );

  return (
    <div className="p-4 pb-24 lg:p-8 lg:pb-12 max-w-6xl mx-auto">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-black uppercase tracking-wider text-emerald-400 mb-2">
            Nuevo
          </div>
          <h1 className="text-2xl lg:text-3xl font-display font-black text-white">Pizarra Táctica</h1>
          <p className="text-sm text-zinc-400 mt-1">Arma tus jugadas, dibuja pases y movimientos, y reprodúcelas paso a paso.</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
        {/* Board */}
        <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-2 lg:p-3 relative">
          <svg
            ref={svgRef}
            xmlns="http://www.w3.org/2000/svg"
            viewBox={`${-PAD} ${-PAD} ${VBW} ${VBH}`}
            className="w-full h-auto max-h-[78vh] mx-auto block rounded-xl touch-none select-none"
            style={{ cursor, aspectRatio: `${VBW} / ${VBH}` }}
            onPointerDown={onBoardDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <Pitch />
            {strokes.map(s => <g key={s.id}><Arrow s={s} /></g>)}
            {drawing && <Arrow s={drawing} preview />}
            {sortedTokens.map(t =>
              t.team === 'ball' ? (
                <g key={t.id} transform={`translate(${t.x} ${t.y})`} onPointerDown={e => onTokenDown(e, t)} style={{ cursor: tool === 'move' ? 'grab' : cursor }}>
                  <circle r={30} fill="transparent" />
                  <circle r={15} fill="#ffffff" stroke="#111" strokeWidth={3} />
                  <path d="M0,-7 L6.6,-2.2 L4.1,5.7 L-4.1,5.7 L-6.6,-2.2 Z" fill="#111" />
                </g>
              ) : (
                <g key={t.id} transform={`translate(${t.x} ${t.y})`} onPointerDown={e => onTokenDown(e, t)} style={{ cursor: tool === 'move' ? 'grab' : cursor }}>
                  <circle r={40} fill="transparent" />
                  <circle r={27} fill="rgba(0,0,0,0.35)" cy={4} />
                  <circle
                    r={26}
                    fill={t.team === 'home' ? (t.num === 1 ? '#f59e0b' : '#10b981') : (t.num === 1 ? '#6b7280' : '#ef4444')}
                    stroke="#ffffff"
                    strokeWidth={4}
                  />
                  <text y={9} textAnchor="middle" fontSize={26} fontWeight={900} fill="#ffffff" fontFamily="Inter, system-ui, sans-serif" pointerEvents="none">
                    {t.num}
                  </text>
                </g>
              )
            )}
          </svg>

          {frames.length > 0 && (
            <div className="absolute top-4 left-4 px-2.5 py-1 rounded-full bg-black/70 border border-white/10 text-[11px] font-bold text-white">
              {playing ? '▶ Reproduciendo…' : `${frames.length} paso${frames.length > 1 ? 's' : ''} guardado${frames.length > 1 ? 's' : ''}`}
            </div>
          )}
          {toast && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-emerald-500 text-black text-xs font-black shadow-lg whitespace-nowrap">
              {toast}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="space-y-3">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">Herramienta</p>
            <div className="flex gap-2">
              <ToolBtn id="move" icon={Hand} label="Mover" />
              <ToolBtn id="pass" icon={MoveRight} label="Pase" />
              <ToolBtn id="run" icon={Spline} label="Movimiento" />
            </div>
            <div className="flex gap-2 mt-2">
              <button onClick={undo} disabled={!history.length} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 disabled:opacity-40">
                <Undo2 className="w-3.5 h-3.5" /> Deshacer
              </button>
              <button onClick={() => { pushHistory(); setStrokes([]); }} disabled={!strokes.length} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300 disabled:opacity-40">
                <Eraser className="w-3.5 h-3.5" /> Borrar flechas
              </button>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">Equipo y formación</p>
            <div className="flex gap-1.5 mb-2">
              {(Object.keys(MODE_LABEL) as Mode[]).map(m => (
                <button
                  key={m}
                  onClick={() => { setMode(m); setFormation(0); resetBoard(m, 0, rivals); }}
                  className={cn('flex-1 py-1.5 rounded-lg text-xs font-bold border', mode === m ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-zinc-900 text-zinc-400 border-zinc-800')}
                >
                  {MODE_LABEL[m]}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {formations.map((f, i) => (
                <button
                  key={f.label}
                  onClick={() => { setFormation(i); resetBoard(mode, i, rivals); }}
                  className={cn('py-2 rounded-lg text-sm font-mono font-bold border', formation === i ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300' : 'bg-zinc-900 border-zinc-800 text-zinc-300')}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => { const r = !rivals; setRivals(r); resetBoard(mode, formation, r); }}
                className={cn('flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold', rivals ? 'bg-red-500/10 border-red-500/40 text-red-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400')}
              >
                <Users className="w-3.5 h-3.5" /> {rivals ? 'Con rival' : 'Sin rival'}
              </button>
              <button onClick={() => resetBoard()} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300">
                <RotateCcw className="w-3.5 h-3.5" /> Reiniciar
              </button>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Animar jugada</p>
            <p className="text-[11px] text-zinc-500 mb-2">Coloca las fichas, toca “Guardar paso”, muévelas y repite. Después dale a reproducir.</p>
            <div className="flex gap-2">
              <button onClick={addFrame} disabled={playing} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-white disabled:opacity-40">
                <Plus className="w-3.5 h-3.5" /> Guardar paso {frames.length ? `(${frames.length})` : ''}
              </button>
              {playing ? (
                <button onClick={stopPlayback} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-500 text-white text-xs font-black">
                  <Square className="w-3.5 h-3.5" /> Detener
                </button>
              ) : (
                <button onClick={play} className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-500 text-black text-xs font-black">
                  <Play className="w-3.5 h-3.5 fill-black" /> Reproducir
                </button>
              )}
            </div>
            {frames.length > 0 && !playing && (
              <button onClick={() => setFrames([])} className="w-full mt-2 text-[11px] font-bold text-zinc-500 hover:text-zinc-300">Borrar pasos</button>
            )}
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2">Guardar y compartir</p>
            <div className="flex gap-2">
              <input
                value={playName}
                onChange={e => setPlayName(e.target.value)}
                placeholder="Nombre de la jugada"
                className="flex-1 min-w-0 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500/50"
              />
              <button onClick={savePlay} className="px-3 rounded-xl bg-emerald-500 text-black" aria-label="Guardar jugada">
                <Save className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2 mt-2">
              <button onClick={() => setShowPlays(true)} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300">
                <FolderOpen className="w-3.5 h-3.5" /> Mis jugadas ({plays.length})
              </button>
              <button onClick={downloadPng} className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300">
                <Download className="w-3.5 h-3.5" /> Imagen
              </button>
            </div>
          </div>
        </div>
      </div>

      {showPlays && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" onClick={() => setShowPlays(false)}>
          <div className="w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-2xl p-4 max-h-[75vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-black text-white text-lg">Mis jugadas</h3>
              <button onClick={() => setShowPlays(false)} className="p-1 text-zinc-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            {plays.length === 0 ? (
              <p className="text-sm text-zinc-500 py-6 text-center">Todavía no guardaste ninguna jugada.</p>
            ) : (
              <div className="space-y-2">
                {plays.map(p => (
                  <div key={p.id} className="flex items-center gap-2 p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                    <button onClick={() => loadPlay(p)} className="flex-1 text-left min-w-0">
                      <p className="text-sm font-bold text-white truncate">{p.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {MODE_LABEL[p.mode]} · {p.strokes.length} flechas · {p.frames?.length || 0} pasos · {new Date(p.createdAt).toLocaleDateString('es')}
                      </p>
                    </button>
                    <button onClick={() => deletePlay(p.id)} className="p-2 text-zinc-500 hover:text-red-400" aria-label="Eliminar">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
