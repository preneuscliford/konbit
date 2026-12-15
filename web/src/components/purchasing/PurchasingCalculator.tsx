"use client";

import { useId, useMemo, useState } from "react";
import { formatRate } from "@/lib/rates-format";
import {
  dollarPowerChange,
  formatMonth,
  formatPercent,
  gourdePowerChange,
  gourdesToday,
  type MonthPoint,
} from "@/lib/purchasing-format";

// Calculateur : « ce que valait une somme (en dollars ou en gourdes) à un
// mois donné, ramenée aux prix d'aujourd'hui ». Décrit seulement le passé,
// avec les chiffres BRH et IHSI ; aucune projection.

const money = (v: number) => formatRate(Math.round(v), 0);

export default function PurchasingCalculator({ months }: { months: MonthPoint[] }) {
  const latest = months.at(-1)!;
  const choices = useMemo(() => months.slice(0, -1).reverse(), [months]);
  const [amount, setAmount] = useState("100");
  const [currency, setCurrency] = useState<"usd" | "htg">("usd");
  const [from, setFrom] = useState(() => (choices[11] ?? choices.at(-1)!).period);
  const ids = { amount: useId(), currency: useId(), from: useId() };

  const start = months.find((m) => m.period === from)!;
  const value = Number(amount.replace(/\s/g, "").replace(",", "."));
  const ok = Number.isFinite(value) && value > 0;
  const prices = (latest.index / start.index - 1) * 100;

  return (
    <div className="rounded-2xl border border-stone-200 bg-surface p-4 shadow-sm sm:p-6">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_1.4fr]">
        <div>
          <label htmlFor={ids.amount} className="text-sm font-semibold text-stone-700">
            Kantite
          </label>
          <input
            id={ids.amount}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-300 bg-surface px-3 py-2 text-lg font-semibold tabular-nums text-stone-900 focus:border-brand focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor={ids.currency} className="text-sm font-semibold text-stone-700">
            Lajan
          </label>
          <select
            id={ids.currency}
            value={currency}
            onChange={(e) => setCurrency(e.target.value as "usd" | "htg")}
            className="mt-1 w-full rounded-xl border border-stone-300 bg-surface px-3 py-2.5 font-semibold text-stone-900 focus:border-brand focus:outline-none"
          >
            <option value="usd">Dola ($)</option>
            <option value="htg">Goud (G)</option>
          </select>
        </div>
        <div>
          <label htmlFor={ids.from} className="text-sm font-semibold text-stone-700">
            Mwa
          </label>
          <select
            id={ids.from}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 w-full rounded-xl border border-stone-300 bg-surface px-3 py-2.5 font-semibold capitalize text-stone-900 focus:border-brand focus:outline-none"
          >
            {choices.map((m) => (
              <option key={m.period} value={m.period}>
                {formatMonth(m.period)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-5 border-t border-stone-100 pt-5" aria-live="polite">
        {!ok ? (
          <p className="text-stone-500">Antre yon kantite.</p>
        ) : currency === "usd" ? (
          (() => {
            const then = value * start.fx;
            const now = value * latest.fx;
            const change = dollarPowerChange(start, latest);
            const need = (value * (latest.index / start.index) * start.fx) / latest.fx;
            return (
              <div className="space-y-3 text-stone-700">
                <p>
                  An <strong className="text-stone-900">{formatMonth(from)}</strong>, {formatRate(value, value % 1 ? 2 : 0)} dola te
                  bay <strong className="tabular-nums text-stone-900">{money(then)} goud</strong> (to BRH{" "}
                  {formatRate(start.fx, 2)}).
                </p>
                <p>
                  An <strong className="text-stone-900">{formatMonth(latest.period)}</strong>, menm kantite dola a bay{" "}
                  <strong className="tabular-nums text-stone-900">{money(now)} goud</strong> (to BRH {formatRate(latest.fx, 2)}),
                  men pri yo monte <strong className="text-stone-900">{formatPercent(prices)}</strong> nan mitan de dat sa yo.
                </p>
                <p className="rounded-xl bg-stone-50 p-4 text-base">
                  {Math.abs(change) < 0.5 ? (
                    <>Dola a achte apeprè menm bagay la jodi a.</>
                  ) : (
                    <>
                      Jodi a, {formatRate(value, value % 1 ? 2 : 0)} dola achte{" "}
                      <strong className="text-stone-900">
                        {formatPercent(Math.abs(change))} {change < 0 ? "mwens" : "plis"}
                      </strong>{" "}
                      pase an {formatMonth(from)}.
                    </>
                  )}{" "}
                  Pou achte sa {formatRate(value, value % 1 ? 2 : 0)} dola te achte an {formatMonth(from)}, fò w ta gen{" "}
                  <strong className="tabular-nums text-stone-900">{formatRate(need, 0)} dola</strong> jodi a.
                </p>
              </div>
            );
          })()
        ) : (
          (() => {
            const today = gourdesToday(value, start, latest);
            const change = gourdePowerChange(start, latest);
            return (
              <div className="space-y-3 text-stone-700">
                <p>
                  Sa <strong className="tabular-nums text-stone-900">{money(value)} goud</strong> te achte an{" "}
                  <strong className="text-stone-900">{formatMonth(from)}</strong> koute{" "}
                  <strong className="tabular-nums text-stone-900">{money(today)} goud</strong> an {formatMonth(latest.period)}.
                </p>
                <p className="rounded-xl bg-stone-50 p-4 text-base">
                  Kidonk {money(value)} goud jodi a achte{" "}
                  <strong className="text-stone-900">{formatPercent(Math.abs(change))} mwens</strong> pase an {formatMonth(from)}.
                </p>
              </div>
            );
          })()
        )}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-stone-500">
        Kalkil : to referans BRH (mwayèn mwa a) ak endis pri IHSI (mwayèn pou tout peyi a). Pri chak pwodui ka chanje plis
        oswa mwens.
      </p>
    </div>
  );
}
