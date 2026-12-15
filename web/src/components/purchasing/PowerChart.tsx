"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatRate } from "@/lib/rates-format";
import { dollarsInTodayGourdes, formatMonth, formatShortMonth, type MonthPoint } from "@/lib/purchasing-format";

// Ce que 100 dollars changés chaque mois permettaient d'acheter en Haïti,
// exprimé en gourdes du dernier mois (taux BRH du mois × hausse des prix
// IHSI depuis). Une seule série, axe à partir de 0 ; une ligne pointillée
// marque la valeur d'aujourd'hui pour comparer.

const LINE = "stroke-[#1E40C8] dark:stroke-[#4D74FF]";
const FILL = "fill-[#1E40C8] dark:fill-[#4D74FF]";

const RANGES = [
  { key: "3", label: "3 lane", months: 36 },
  { key: "all", label: "Tout", months: Infinity },
] as const;

const HEIGHT = 280;
const PAD = { top: 16, right: 24, bottom: 30, left: 56 };

function niceTicks(max: number, count = 5): number[] {
  const raw = (max || 1) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step - 1e-9; v += step) ticks.push(+v.toFixed(4));
  return ticks;
}

export default function PowerChart({ months }: { months: MonthPoint[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("all");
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

  const latest = months.at(-1)!;
  const data = useMemo(() => {
    const n = RANGES.find((r) => r.key === range)!.months;
    const slice = Number.isFinite(n) ? months.slice(-n) : months;
    return slice.map((m) => ({ ...m, value: dollarsInTodayGourdes(100, m, latest) }));
  }, [months, range, latest]);

  const today = data.at(-1)!.value;
  const ticks = niceTicks(Math.max(...data.map((d) => d.value)));
  const yMax = ticks.at(-1)!;
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.top + (1 - v / yMax) * plotH;
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join("");

  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 90))));
  const xTicks = data.map((_, i) => i).filter((i) => (data.length - 1 - i) % every === 0);

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left) / rect.width) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  }
  const h = hover !== null ? data[hover] : null;
  const g = (v: number) => formatRate(Math.round(v), 0);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-stone-600">
          <span aria-hidden className="w-5 border-t-2 border-dashed border-stone-400" />
          Jodi a : {g(today)} G
        </p>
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
          aria-label={`Pouvwa acha 100 dola an Ayiti, an goud ${formatMonth(latest.period)}, ${formatMonth(data[0].period)} rive ${formatMonth(latest.period)}. Kòmansman : ${g(data[0].value)} goud ; jodi a : ${g(today)} goud.`}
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
                {g(t)}
              </text>
            </g>
          ))}
          {xTicks.map((i) => (
            <text key={i} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-stone-500 text-[11px]">
              {formatShortMonth(data[i].period)}
            </text>
          ))}
          <line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(today)}
            y2={y(today)}
            className="stroke-stone-400"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <path d={path} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className={LINE} />
          <circle cx={x(data.length - 1)} cy={y(today)} r={4} strokeWidth={2} className={`${FILL} stroke-surface`} />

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
              <circle cx={x(hover)} cy={y(h.value)} r={5} strokeWidth={2} className={`${FILL} stroke-surface`} />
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
            className="pointer-events-none absolute top-2 z-10 w-60 rounded-xl border border-stone-200 bg-surface px-3 py-2 text-sm shadow-lg"
            style={x(hover) > width / 2 ? { right: width - x(hover) + 12 } : { left: x(hover) + 12 }}
          >
            <p className="font-semibold capitalize text-stone-900">{formatMonth(h.period)}</p>
            <p className="mt-1 text-stone-700">
              100 $ = {g(100 * h.fx)} G (to {formatRate(h.fx, 2)})
            </p>
            <p className="mt-0.5 text-stone-700">
              Sa vo jodi a : <span className="font-semibold tabular-nums text-stone-900">{g(h.value)} G</span>
            </p>
            {h.derived && <p className="mt-1 text-xs text-stone-500">Endis kalkile apati glisman anyèl IHSI</p>}
          </div>
        )}
      </div>
    </div>
  );
}
