"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  INFLATION_SERIES,
  formatMonth,
  formatPercent,
  formatShortMonth,
  type InflationKey,
  type MonthInflation,
} from "@/lib/inflation-format";

// Inflation sur un an (en %) : ensemble, produits locaux, produits importés.
// Même unité, donc un seul axe, qui part de 0. Couleurs validées pour le
// daltonisme en clair et en sombre (toutes les paires, les courbes se
// croisent) ; chaque courbe a aussi sa légende et son étiquette en bout de
// ligne. Survol (souris ou doigt) : ligne verticale, points et bulle.

const STYLE: Record<InflationKey, { line: string; fill: string; swatch: string; width: number }> = {
  global: {
    line: "stroke-[#1E40C8] dark:stroke-[#4D74FF]",
    fill: "fill-[#1E40C8] dark:fill-[#4D74FF]",
    swatch: "bg-[#1E40C8] dark:bg-[#4D74FF]",
    width: 2.5,
  },
  local: {
    line: "stroke-[#C27A00] dark:stroke-[#D28E05]",
    fill: "fill-[#C27A00] dark:fill-[#D28E05]",
    swatch: "bg-[#C27A00] dark:bg-[#D28E05]",
    width: 2,
  },
  imported: {
    line: "stroke-[#D21034] dark:stroke-[#F0354F]",
    fill: "fill-[#D21034] dark:fill-[#F0354F]",
    swatch: "bg-[#D21034] dark:bg-[#F0354F]",
    width: 2,
  },
};

const RANGES = [
  { key: "2", label: "2 lane", months: 24 },
  { key: "5", label: "5 lane", months: 60 },
  { key: "all", label: "Tout", months: Infinity },
] as const;

const HEIGHT = 300;
const PAD = { top: 16, right: 92, bottom: 30, left: 40 };

function niceTicks(max: number, count = 5): number[] {
  const raw = (max || 1) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step - 1e-9; v += step) ticks.push(+v.toFixed(4));
  return ticks;
}

export default function InflationChart({ months }: { months: MonthInflation[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("5");
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(720);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const data = useMemo(() => {
    const n = RANGES.find((r) => r.key === range)!.months;
    return Number.isFinite(n) ? months.slice(-n) : months;
  }, [months, range]);

  const values = data.flatMap((d) => [d.global, d.local, d.imported]).filter((v): v is number => v !== null);
  const ticks = niceTicks(Math.max(...values, 1));
  const yMax = ticks.at(-1)!;
  const yMin = Math.min(0, ...values);

  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;

  const path = (key: InflationKey) => {
    let d = "";
    let pen = false;
    data.forEach((p, i) => {
      const v = p[key];
      if (v === null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  // Mois sur l'axe : environ un tous les 90 px, en finissant par le dernier.
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 90))));
  const xTicks = data.map((_, i) => i).filter((i) => (data.length - 1 - i) % every === 0);

  // Étiquettes en bout de ligne, écartées d'au moins 16 px.
  const ends = INFLATION_SERIES.map((s) => {
    for (let i = data.length - 1; i >= 0; i--) {
      const v = data[i][s.key];
      if (v !== null) return { s, i, v, ly: y(v) };
    }
    return null;
  }).filter((e) => e !== null);
  const sorted = [...ends].sort((a, b) => a.ly - b.ly);
  for (let k = 1; k < sorted.length; k++) {
    if (sorted[k].ly - sorted[k - 1].ly < 16) sorted[k].ly = sorted[k - 1].ly + 16;
  }

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left) / rect.width) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  }

  const h = hover !== null ? data[hover] : null;
  const last = data.at(-1);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-700" aria-label="Lejann">
          {INFLATION_SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span aria-hidden className={`h-0.5 w-5 rounded-full ${STYLE[s.key].swatch}`} />
              {s.label}
            </li>
          ))}
        </ul>
        <div role="group" aria-label="Peryòd" className="flex rounded-full bg-stone-100 p-1 text-sm font-semibold">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => {
                setRange(r.key);
                setHover(null);
              }}
              aria-pressed={range === r.key}
              className={`rounded-full px-3 py-1 ${range === r.key ? "bg-surface text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div ref={box} className="relative w-full">
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={
            last
              ? `Enflasyon sou yon ane, ${formatMonth(data[0].period)} rive ${formatMonth(last.period)}. ${formatMonth(last.period)} : total ${last.global !== null ? formatPercent(last.global) : "?"}.`
              : "Enflasyon sou yon ane"
          }
          className="block select-none overflow-visible"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                className={t === 0 ? "stroke-stone-300" : "stroke-stone-200"}
                strokeWidth={1}
              />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-stone-500 text-[11px]">
                {t} %
              </text>
            </g>
          ))}
          {xTicks.map((i) => (
            <text key={i} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-stone-500 text-[11px]">
              {formatShortMonth(data[i].period)}
            </text>
          ))}

          {/* Total en dernier : au-dessus des deux autres. */}
          {[...INFLATION_SERIES].reverse().map((s) => (
            <path
              key={s.key}
              d={path(s.key)}
              fill="none"
              strokeWidth={STYLE[s.key].width}
              strokeLinejoin="round"
              strokeLinecap="round"
              className={STYLE[s.key].line}
            />
          ))}

          {ends.map((e) => (
            <g key={e.s.key}>
              <circle cx={x(e.i)} cy={y(e.v)} r={4} strokeWidth={2} className={`${STYLE[e.s.key].fill} stroke-surface`} />
              <text x={width - PAD.right + 10} y={e.ly} dy="0.32em" className="fill-stone-800 text-[12px] font-semibold">
                {e.s.short} {formatPercent(e.v)}
              </text>
            </g>
          ))}

          {h && hover !== null && (
            <g pointerEvents="none">
              <line
                x1={x(hover)}
                x2={x(hover)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
                className="stroke-stone-400"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              {INFLATION_SERIES.map((s) =>
                h[s.key] !== null ? (
                  <circle
                    key={s.key}
                    cx={x(hover)}
                    cy={y(h[s.key]!)}
                    r={5}
                    strokeWidth={2}
                    className={`${STYLE[s.key].fill} stroke-surface`}
                  />
                ) : null,
              )}
            </g>
          )}

          <rect
            x={PAD.left}
            y={PAD.top}
            width={plotW}
            height={plotH}
            fill="transparent"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => setHover(null)}
            style={{ touchAction: "pan-y" }}
          />
        </svg>

        {h && hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-xl border border-stone-200 bg-surface px-3 py-2 text-sm shadow-lg"
            style={x(hover) > width / 2 ? { right: width - x(hover) + 12 } : { left: x(hover) + 12 }}
          >
            <p className="font-semibold capitalize text-stone-900">{formatMonth(h.period)}</p>
            {INFLATION_SERIES.map((s) => (
              <p key={s.key} className="mt-1 flex items-center gap-2 text-stone-700">
                <span aria-hidden className={`h-2 w-2 rounded-full ${STYLE[s.key].swatch}`} />
                {s.label}
                <span className="ml-auto pl-3 font-semibold tabular-nums text-stone-900">
                  {h[s.key] !== null ? formatPercent(h[s.key]!) : "—"}
                </span>
              </p>
            ))}
            <p className="mt-1 text-xs text-stone-500">Sou 12 mwa</p>
          </div>
        )}
      </div>
    </div>
  );
}
