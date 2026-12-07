"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatDay, formatRate, formatShortDay, type DayRate } from "@/lib/rates-format";

// Courbe HTG/USD : taux BRH et marché P2P (même unité, gourdes pour 1 dollar,
// donc un seul axe). Couleurs validées pour le daltonisme en clair et en
// sombre ; chaque courbe a aussi sa légende et son étiquette en bout de ligne.
// Survol (souris ou doigt) : ligne verticale, points et bulle avec les valeurs.

const SERIES = [
  {
    key: "brh" as const,
    label: "BRH",
    line: "stroke-[#1E40C8] dark:stroke-[#4D74FF]",
    fill: "fill-[#1E40C8] dark:fill-[#4D74FF]",
    swatch: "bg-[#1E40C8] dark:bg-[#4D74FF]",
  },
  {
    key: "p2p" as const,
    label: "P2P",
    line: "stroke-[#D21034] dark:stroke-[#F0354F]",
    fill: "fill-[#D21034] dark:fill-[#F0354F]",
    swatch: "bg-[#D21034] dark:bg-[#F0354F]",
  },
];

const RANGES = [
  { key: "30", label: "30 jou", days: 30 },
  { key: "90", label: "3 mwa", days: 90 },
  { key: "all", label: "Tout", days: Infinity },
] as const;

const HEIGHT = 280;
const PAD = { top: 16, right: 78, bottom: 30, left: 46 };

// Graduations « rondes » (0,5 ; 1 ; 2 ; 5 gourdes…) entre min et max.
function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(+v.toFixed(4));
  return ticks;
}

export default function RateChart({ days }: { days: DayRate[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("30");
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(720);
  const box = useRef<HTMLDivElement>(null);

  // Largeur réelle du conteneur : le texte garde sa taille sur mobile.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const data = useMemo(() => {
    const n = RANGES.find((r) => r.key === range)!.days;
    return Number.isFinite(n) ? days.slice(-n) : days;
  }, [days, range]);

  const values = data.flatMap((d) => [d.brh, d.p2p]).filter((v): v is number => v !== null);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const margin = Math.max((hi - lo) * 0.08, 0.25);
  const ticks = niceTicks(lo - margin, hi + margin);
  const yMin = Math.min(ticks[0], lo - margin);
  const yMax = Math.max(ticks.at(-1)!, hi + margin);

  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2);
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * plotH;

  // Une ligne brisée par série ; un jour sans valeur coupe la ligne.
  const path = (key: "brh" | "p2p") => {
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

  // Dates sur l'axe : environ une tous les 110 px.
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(plotW / 110))));
  const xTicks = data.map((_, i) => i).filter((i) => (data.length - 1 - i) % every === 0);

  // Étiquettes en bout de ligne, écartées si elles se chevauchent.
  const lastOf = (key: "brh" | "p2p") => {
    for (let i = data.length - 1; i >= 0; i--) if (data[i][key] !== null) return { i, v: data[i][key]! };
    return null;
  };
  const ends = SERIES.map((s) => ({ s, end: lastOf(s.key) })).filter((e) => e.end);
  const labelY = ends.map((e) => y(e.end!.v));
  if (labelY.length === 2 && Math.abs(labelY[0] - labelY[1]) < 18) {
    const mid = (labelY[0] + labelY[1]) / 2;
    const up = labelY[0] <= labelY[1] ? 0 : 1;
    labelY[up] = mid - 9;
    labelY[1 - up] = mid + 9;
  }

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round((px / rect.width) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, i)));
  }

  const h = hover !== null ? data[hover] : null;
  const last = data.at(-1);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex items-center gap-4 text-sm text-stone-700" aria-label="Lejann">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <span aria-hidden className={`h-0.5 w-5 rounded-full ${s.swatch}`} />
              {s.key === "brh" ? "To referans BRH" : "Mache P2P"}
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
              ? `To dola an goud, ${data.length} dènye jou. Jiska ${formatDay(last.date, false)} : BRH ${last.brh !== null ? formatRate(last.brh) : "?"}, P2P ${last.p2p !== null ? formatRate(last.p2p) : "?"}.`
              : "To dola an goud"
          }
          className="block select-none overflow-visible"
        >
          {/* Grille et axe des valeurs */}
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(t)}
                y2={y(t)}
                className="stroke-stone-200"
                strokeWidth={1}
              />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-stone-500 text-[11px]">
                {formatRate(t, t % 1 === 0 ? 0 : 1)}
              </text>
            </g>
          ))}
          {/* Dates */}
          {xTicks.map((i) => (
            <text key={i} x={x(i)} y={HEIGHT - 8} textAnchor="middle" className="fill-stone-500 text-[11px]">
              {formatShortDay(data[i].date)}
            </text>
          ))}

          {/* Courbes */}
          {SERIES.map((s) => (
            <path
              key={s.key}
              d={path(s.key)}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              className={s.line}
            />
          ))}

          {/* Étiquettes en bout de ligne */}
          {ends.map(({ s, end }, k) => (
            <g key={s.key}>
              <circle cx={x(end!.i)} cy={y(end!.v)} r={4} strokeWidth={2} className={`${s.fill} stroke-surface`} />
              <text x={width - PAD.right + 10} y={labelY[k]} dy="0.32em" className="fill-stone-800 text-[12px] font-semibold">
                {s.label} {formatRate(end!.v)}
              </text>
            </g>
          ))}

          {/* Survol */}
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
              {SERIES.map((s) =>
                h[s.key] !== null ? (
                  <circle
                    key={s.key}
                    cx={x(hover)}
                    cy={y(h[s.key]!)}
                    r={5}
                    strokeWidth={2}
                    className={`${s.fill} stroke-surface`}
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
            className="pointer-events-none absolute top-2 z-10 min-w-40 rounded-xl border border-stone-200 bg-surface px-3 py-2 text-sm shadow-lg"
            style={
              x(hover) > width / 2
                ? { right: width - x(hover) + 12 }
                : { left: x(hover) + 12 }
            }
          >
            <p className="font-semibold text-stone-900">{formatDay(h.date)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="mt-1 flex items-center gap-2 text-stone-700">
                <span aria-hidden className={`h-2 w-2 rounded-full ${s.swatch}`} />
                {s.label}
                <span className="ml-auto font-semibold tabular-nums text-stone-900">
                  {h[s.key] !== null ? `${formatRate(h[s.key]!)} G` : "—"}
                </span>
              </p>
            ))}
            {h.brh !== null && h.p2p !== null && (
              <p className="mt-1 text-xs text-stone-500">
                Diferans : +{formatRate(((h.p2p - h.brh) / h.brh) * 100)} %
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
