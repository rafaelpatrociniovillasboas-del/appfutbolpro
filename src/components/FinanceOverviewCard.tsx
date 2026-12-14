import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, AlertTriangle, ArrowRight, Wallet } from 'lucide-react';

// Paleta validada (modo escuro, superfície #0c0f0e) com o validador da skill de dataviz
const C = {
  paid: '#059669',      // status: pago
  pending: '#d97706',   // status: pendiente
  late: '#e11d48',      // status: atrasado
  income: '#059669',    // série: receitas
  expense: '#7c3aed',   // serie: gastos
};

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

type Props = {
  athletes: any[];
  transactions: any[];
  currency: string;
  parseAmount: (s: string) => number;
  onNavigate: (m: string) => void;
};

const fmt = (currency: string, v: number, compact = false) => {
  if (compact && Math.abs(v) >= 1000) {
    return `${currency} ${(v / 1000).toLocaleString('es', { maximumFractionDigits: 1 })} mil`;
  }
  return `${currency} ${v.toLocaleString('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Acepta "04 Mar 2026", "04/03/2026", "2026-03-04"
function parseTxDate(raw: any): Date | null {
  if (!raw) return null;
  const s = String(raw).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1]);
  m = s.match(/^(\d{1,2})\s+([A-Za-zçÇ]{3})[a-zç]*\.?\s+(\d{4})/);
  if (m) {
    const key = m[2].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const map: Record<string, number> = { jan: 0, ene: 0, fev: 1, feb: 1, mar: 2, abr: 3, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, ago: 7, aug: 7, set: 8, sep: 8, out: 9, oct: 9, nov: 10, dez: 11, dic: 11, dec: 11 };
    if (key in map) return new Date(+m[3], map[key], +m[1]);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export function FinanceOverviewCard({ athletes, transactions, currency, parseAmount, onNavigate }: Props) {
  const [hoverSeg, setHoverSeg] = useState<string | null>(null);
  const [hoverMonth, setHoverMonth] = useState<number | null>(null);

  // ---- Cuotas del mes (por estado) ----
  const fees = useMemo(() => {
    const groups = {
      paid: { label: 'Pagado', color: C.paid, Icon: CheckCircle2, value: 0, count: 0 },
      pending: { label: 'Pendiente', color: C.pending, Icon: Clock, value: 0, count: 0 },
      late: { label: 'Atrasado', color: C.late, Icon: AlertTriangle, value: 0, count: 0 },
    };
    athletes.forEach((a) => {
      const st = a.finance?.status;
      if (!st) return;
      const v = parseAmount(a.finance?.amount || '');
      const key = st === 'Pago' ? 'paid' : st === 'Atrasado' ? 'late' : 'pending';
      groups[key].value += v;
      groups[key].count += 1;
    });
    const total = groups.paid.value + groups.pending.value + groups.late.value;
    return { groups, total, rate: total > 0 ? Math.round((groups.paid.value / total) * 100) : 0 };
  }, [athletes, parseAmount]);

  // ---- Ingresos vs Gastos (últimos 6 meses) ----
  const months = useMemo(() => {
    const now = new Date();
    const list = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return { y: d.getFullYear(), m: d.getMonth(), income: 0, expense: 0 };
    });
    transactions.forEach((t) => {
      const d = parseTxDate(t.date);
      if (!d) return;
      const slot = list.find((s) => s.y === d.getFullYear() && s.m === d.getMonth());
      if (!slot) return;
      const amt = Math.abs(Number(t.amount) || 0);
      if (t.type === 'in') slot.income += amt;
      else slot.expense += amt;
    });
    return list;
  }, [transactions]);

  const hasCash = months.some((m) => m.income > 0 || m.expense > 0);
  const maxVal = Math.max(1, ...months.map((m) => Math.max(m.income, m.expense)));
  // Escala "bonita" para o eixo
  const niceMax = (() => {
    const p = Math.pow(10, Math.floor(Math.log10(maxVal)));
    const n = maxVal / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  })();

  // Geometria do gráfico (viewBox fixo, escala responsiva)
  const W = 560, H = 210, padL = 52, padR = 6, padT = 14, padB = 30;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const colW = plotW / 6;
  const barW = Math.min(22, colW * 0.26);
  const gap = 3;
  const y = (v: number) => padT + plotH - (v / niceMax) * plotH;
  const barPath = (x: number, v: number) => {
    const top = y(v);
    const h = padT + plotH - top;
    if (h <= 0.5) return '';
    const r = Math.min(4, h, barW / 2);
    const b = padT + plotH;
    return `M${x},${b} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${b} Z`;
  };

  const now = new Date();
  const g = fees.groups;
  const segs = (['paid', 'pending', 'late'] as const).filter((k) => g[k].value > 0);
  const hm = hoverMonth !== null ? months[hoverMonth] : null;

  return (
    <div className="bg-zinc-950/50 border border-zinc-800 rounded-2xl p-5 sm:p-6 overflow-hidden relative">
      <div className="absolute -top-24 -right-24 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Encabezado */}
      <div className="relative flex items-start justify-between gap-4 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-bold text-white text-lg leading-tight">Salud Financiera</h3>
            <p className="text-xs text-zinc-500 truncate">Cuotas de {MONTHS_LONG[now.getMonth()]} y caja</p>
          </div>
        </div>
        <button onClick={() => onNavigate('finance')} className="text-zinc-500 hover:text-emerald-400 text-sm font-bold flex items-center gap-1 transition-colors shrink-0">
          <span className="hidden sm:inline">Ver finanzas</span> <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Bloque 1: cuotas del mes */}
      <div className="relative">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 mb-3">
          <div>
            <p className="text-[11px] uppercase tracking-widest text-zinc-500 font-bold mb-1">Cobrado en el mes</p>
            <div className="flex items-baseline gap-2">
              <span className="font-display font-black text-4xl text-white tabular-nums">{fees.rate}%</span>
              <span className="text-sm text-zinc-400 tabular-nums">
                {fmt(currency, g.paid.value)} <span className="text-zinc-600">de</span> {fmt(currency, fees.total)}
              </span>
            </div>
          </div>
          {g.late.count > 0 && (
            <button onClick={() => onNavigate('billing')} className="flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-lg px-2.5 py-1.5 transition-colors">
              <AlertTriangle className="w-3.5 h-3.5" style={{ color: C.late }} />
              {g.late.count} {g.late.count === 1 ? 'cuota atrasada' : 'cuotas atrasadas'} · cobrar
            </button>
          )}
        </div>

        {/* Barra segmentada por estado */}
        <div className="relative">
          <div className="flex h-3.5 w-full gap-[2px] rounded-full overflow-hidden bg-zinc-900" role="img" aria-label={`Pago ${fmt(currency, g.paid.value)}, pendente ${fmt(currency, g.pending.value)}, atrasado ${fmt(currency, g.late.value)}`}>
            {segs.map((k) => (
              <div
                key={k}
                onMouseEnter={() => setHoverSeg(k)}
                onMouseLeave={() => setHoverSeg(null)}
                className="h-full transition-opacity duration-200 cursor-default"
                style={{
                  width: `${(g[k].value / fees.total) * 100}%`,
                  background: g[k].color,
                  opacity: hoverSeg && hoverSeg !== k ? 0.35 : 1,
                }}
              />
            ))}
          </div>
          {fees.total === 0 && (
            <p className="text-xs text-zinc-500 mt-2">Registra alumnos con cuota para seguir lo que ya cobraste.</p>
          )}
        </div>

        {/* Leyenda con valores */}
        <div className="grid grid-cols-3 gap-2 mt-3">
          {(['paid', 'pending', 'late'] as const).map((k) => {
            const it = g[k];
            const Icon = it.Icon;
            return (
              <div
                key={k}
                onMouseEnter={() => setHoverSeg(k)}
                onMouseLeave={() => setHoverSeg(null)}
                className={`rounded-xl border px-2.5 sm:px-3 py-2.5 transition-colors min-w-0 ${hoverSeg === k ? 'border-zinc-700 bg-zinc-900/80' : 'border-zinc-800/70 bg-zinc-900/30'}`}
              >
                <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] font-bold text-zinc-400 uppercase tracking-normal sm:tracking-wider">
                  <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" style={{ color: it.color }} />
                  <span>{it.label}</span>
                </div>
                <p className="text-white font-bold text-sm sm:text-base tabular-nums mt-1 truncate">{fmt(currency, it.value, true)}</p>
                <p className="text-[11px] text-zinc-500 tabular-nums">{it.count} {it.count === 1 ? 'alumno' : 'alumnos'}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-zinc-800/80 my-5" />

      {/* Bloque 2: ingresos vs gastos */}
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <p className="text-[11px] uppercase tracking-widest text-zinc-500 font-bold">Ingresos vs Gastos · 6 meses</p>
          <div className="flex items-center gap-4 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C.income }} />Ingresos</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: C.expense }} />Gastos</span>
          </div>
        </div>

        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" onMouseLeave={() => setHoverMonth(null)} role="img" aria-label="Gráfico de barras de ingresos y gastos de los últimos 6 meses">
            {/* cuadrícula */}
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={padL} x2={W - padR} y1={y(niceMax * f)} y2={y(niceMax * f)} stroke="#27272a" strokeWidth={1} strokeDasharray={f === 0 ? undefined : '3 4'} />
                {f > 0 && (
                  <text x={padL - 8} y={y(niceMax * f) + 3.5} textAnchor="end" fontSize={10} fill="#71717a" className="tabular-nums">
                    {fmt(currency, niceMax * f, true)}
                  </text>
                )}
              </g>
            ))}

            {months.map((mo, i) => {
              const cx = padL + colW * i + colW / 2;
              const x1 = cx - barW - gap / 2;
              const x2 = cx + gap / 2;
              const active = hoverMonth === i;
              const dim = hoverMonth !== null && !active;
              return (
                <g key={i} onMouseEnter={() => setHoverMonth(i)}>
                  {active && <rect x={padL + colW * i + 4} y={padT - 6} width={colW - 8} height={plotH + 6} rx={8} fill="#ffffff" opacity={0.04} />}
                  <path d={barPath(x1, mo.income)} fill={C.income} opacity={dim ? 0.35 : 1} style={{ transition: 'opacity .2s' }} />
                  <path d={barPath(x2, mo.expense)} fill={C.expense} opacity={dim ? 0.35 : 1} style={{ transition: 'opacity .2s' }} />
                  <text x={cx} y={H - 10} textAnchor="middle" fontSize={11} fontWeight={i === 5 ? 700 : 500} fill={i === 5 ? '#e4e4e7' : '#71717a'}>
                    {MONTHS[mo.m]}
                  </text>
                  {/* área táctil más grande que la marca */}
                  <rect x={padL + colW * i} y={0} width={colW} height={H} fill="transparent" />
                </g>
              );
            })}
          </svg>

          {/* Tooltip */}
          {hm && (
            <div
              className="pointer-events-none absolute top-0 z-10 rounded-xl border border-zinc-700 bg-zinc-950/95 backdrop-blur px-3 py-2.5 shadow-2xl text-xs min-w-[190px] whitespace-nowrap"
              style={{
                left: `${((padL + colW * hoverMonth! + colW / 2) / W) * 100}%`,
                transform: `translateX(${hoverMonth! >= 3 ? 'calc(-100% - 12px)' : '12px'})`,
              }}
            >
              <p className="text-zinc-300 font-bold mb-1.5 capitalize">{MONTHS_LONG[hm.m]} {hm.y}</p>
              <div className="flex items-center justify-between gap-4 text-zinc-400">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm" style={{ background: C.income }} />Ingresos</span>
                <span className="text-white font-semibold tabular-nums">{fmt(currency, hm.income)}</span>
              </div>
              <div className="flex items-center justify-between gap-4 text-zinc-400 mt-1">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm" style={{ background: C.expense }} />Gastos</span>
                <span className="text-white font-semibold tabular-nums">{fmt(currency, hm.expense)}</span>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-zinc-800 mt-2 pt-2">
                <span className="text-zinc-400">Saldo</span>
                <span className="font-bold tabular-nums text-white">
                  {hm.income - hm.expense >= 0 ? '+' : '−'} {fmt(currency, Math.abs(hm.income - hm.expense))}
                </span>
              </div>
            </div>
          )}

          {!hasCash && (
            <div className="absolute inset-0 flex items-center justify-center pb-6">
              <button onClick={() => onNavigate('finance')} className="text-xs text-zinc-400 hover:text-white bg-zinc-950/90 border border-zinc-800 rounded-lg px-3 py-2 transition-colors">
                Registra ingresos y gastos en <span className="text-emerald-400 font-semibold">Gestión Financiera</span> para ver el gráfico
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
