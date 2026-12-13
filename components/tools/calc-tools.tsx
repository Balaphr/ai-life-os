"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { Percent, Ruler } from "lucide-react";
import { ToolSection } from "./shared";
import type { ToolComponent } from "./shared";
import { formatNumber } from "@/lib/client-utils";

// ------------------------- Percentage -------------------------

type PercentMode = "of" | "isWhat" | "change" | "discount";

const percentModes: { id: PercentMode; label: string; description: string }[] = [
  { id: "of", label: "X% of Y", description: "Find a percentage of a number." },
  { id: "isWhat", label: "X is what % of Y", description: "Express one number as a percentage of another." },
  { id: "change", label: "Percentage change", description: "Measure increase or decrease between two values." },
  { id: "discount", label: "Discount", description: "Apply a percentage discount to a price." },
];

export const PercentageCalculator: ToolComponent = function PercentageCalculator(_runtime) {
  const [mode, setMode] = useState<PercentMode>("of");
  const [a, setA] = useState("");
  const [b, setB] = useState("");

  const result = useMemo(() => {
    const x = Number(a);
    const y = Number(b);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    switch (mode) {
      case "of":
        return { label: `${x}% of ${y}`, value: (x / 100) * y };
      case "isWhat":
        if (y === 0) return { label: "Cannot divide by zero", value: null as number | null };
        return { label: `${x} as a percentage of ${y}`, value: (x / y) * 100, suffix: "%" };
      case "change": {
        if (y === 0) return { label: "Cannot divide by zero", value: null as number | null };
        const change = ((x - y) / Math.abs(y)) * 100;
        return { label: `Change from ${y} to ${x}`, value: change, suffix: "%", direction: change >= 0 ? "increase" : "decrease" };
      }
      case "discount": {
        const saved = (x / 100) * y;
        return { label: `${x}% off $${y}`, value: y - saved, prefix: "$", hint: `You save $${formatNumber(saved, 2)}` };
      }
      default:
        return null;
    }
  }, [mode, a, b]);

  const fields = useMemo(() => {
    switch (mode) {
      case "of":
        return [
          { key: "a", label: "Percentage (X%)", value: a, set: setA },
          { key: "b", label: "Number (Y)", value: b, set: setB },
        ];
      case "isWhat":
        return [
          { key: "a", label: "Part (X)", value: a, set: setA },
          { key: "b", label: "Whole (Y)", value: b, set: setB },
        ];
      case "change":
        return [
          { key: "b", label: "Old value", value: b, set: setB },
          { key: "a", label: "New value", value: a, set: setA },
        ];
      case "discount":
        return [
          { key: "a", label: "Discount (%)", value: a, set: setA },
          { key: "b", label: "Original price ($)", value: b, set: setB },
        ];
      default:
        return [];
    }
  }, [mode, a, b]);

  return (
    <ToolSection title="Percentage Calculator" description="Answer everyday percentage questions instantly.">
      <div className="flex flex-wrap gap-2">
        {percentModes.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMode(item.id)}
            title={item.description}
            className={clsx(
              "badge border px-3 py-1.5 text-xs",
              mode === item.id
                ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <label key={field.key} className="text-sm">
            <span className="label">{field.label}</span>
            <input
              type="number"
              inputMode="decimal"
              value={field.value}
              onChange={(e) => field.set(e.target.value)}
              className="input"
              placeholder="0"
            />
          </label>
        ))}
      </div>
      {result ? (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
          <p className="text-xs text-surface-500 dark:text-surface-400">{result.label}</p>
          <p className="mt-1 text-3xl font-bold text-surface-900 dark:text-white">
            {result.prefix ?? ""}
            {result.value === null ? "—" : formatNumber(result.value, 4)}
            {result.suffix ?? ""}
          </p>
          {result.direction ? (
            <p className={clsx("mt-1 text-xs", result.direction === "increase" ? "text-emerald-600" : "text-red-600")}>
              {result.direction === "increase" ? "Increase" : "Decrease"}
            </p>
          ) : null}
          {result.hint ? <p className="mt-1 text-xs text-surface-500">{result.hint}</p> : null}
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Unit converter -------------------------

type UnitCategory = "length" | "weight" | "temperature" | "volume" | "time";

interface UnitDef {
  label: string;
  factor?: number;
  toBase?: (value: number) => number;
  fromBase?: (value: number) => number;
}

const UNIT_CATEGORIES: Record<UnitCategory, { label: string; units: Record<string, UnitDef> }> = {
  length: {
    label: "Length",
    units: {
      mm: { label: "Millimetres (mm)", factor: 0.001 },
      cm: { label: "Centimetres (cm)", factor: 0.01 },
      m: { label: "Metres (m)", factor: 1 },
      km: { label: "Kilometres (km)", factor: 1000 },
      in: { label: "Inches (in)", factor: 0.0254 },
      ft: { label: "Feet (ft)", factor: 0.3048 },
      yd: { label: "Yards (yd)", factor: 0.9144 },
      mi: { label: "Miles (mi)", factor: 1609.344 },
    },
  },
  weight: {
    label: "Weight",
    units: {
      mg: { label: "Milligrams (mg)", factor: 1e-6 },
      g: { label: "Grams (g)", factor: 0.001 },
      kg: { label: "Kilograms (kg)", factor: 1 },
      t: { label: "Metric tonnes (t)", factor: 1000 },
      oz: { label: "Ounces (oz)", factor: 0.028349523125 },
      lb: { label: "Pounds (lb)", factor: 0.45359237 },
      st: { label: "Stone (st)", factor: 6.35029318 },
    },
  },
  temperature: {
    label: "Temperature",
    units: {
      c: { label: "Celsius (°C)", toBase: (v) => v, fromBase: (v) => v },
      f: { label: "Fahrenheit (°F)", toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      k: { label: "Kelvin (K)", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    },
  },
  volume: {
    label: "Volume",
    units: {
      ml: { label: "Millilitres (ml)", factor: 0.001 },
      l: { label: "Litres (l)", factor: 1 },
      m3: { label: "Cubic metres (m³)", factor: 1000 },
      tsp: { label: "Teaspoons (tsp)", factor: 0.00492892159375 },
      tbsp: { label: "Tablespoons (tbsp)", factor: 0.01478676478125 },
      cup: { label: "Cups (cup)", factor: 0.2365882365 },
      pt: { label: "Pints (pt)", factor: 0.473176473 },
      qt: { label: "Quarts (qt)", factor: 0.946352946 },
      gal: { label: "Gallons (gal)", factor: 3.785411784 },
    },
  },
  time: {
    label: "Time",
    units: {
      ms: { label: "Milliseconds (ms)", factor: 0.001 },
      s: { label: "Seconds (s)", factor: 1 },
      min: { label: "Minutes (min)", factor: 60 },
      h: { label: "Hours (h)", factor: 3600 },
      d: { label: "Days (d)", factor: 86400 },
      week: { label: "Weeks (wk)", factor: 604800 },
      month: { label: "Months (mo, avg)", factor: 2629800 },
      year: { label: "Years (yr, avg)", factor: 31557600 },
    },
  },
};

export const UnitConverter: ToolComponent = function UnitConverter(_runtime) {
  const [category, setCategory] = useState<UnitCategory>("length");
  const unitNames = Object.keys(UNIT_CATEGORIES[category].units);
  const [fromUnit, setFromUnit] = useState("m");
  const [toUnit, setToUnit] = useState("ft");
  const [value, setValue] = useState("1");

  function switchCategory(next: UnitCategory) {
    const names = Object.keys(UNIT_CATEGORIES[next].units);
    setCategory(next);
    setFromUnit(names[0]);
    setToUnit(names[1] ?? names[0]);
  }

  const result = useMemo(() => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return null;
    const from = UNIT_CATEGORIES[category].units[fromUnit];
    const to = UNIT_CATEGORIES[category].units[toUnit];
    if (!from || !to) return null;
    let base: number;
    if (from.toBase) base = from.toBase(numeric);
    else if (from.factor !== undefined) base = numeric * from.factor;
    else return null;
    let converted: number;
    if (to.fromBase) converted = to.fromBase(base);
    else if (to.factor !== undefined) converted = base / to.factor;
    else return null;
    return converted;
  }, [category, fromUnit, toUnit, value]);

  return (
    <ToolSection title="Unit Converter" description="Convert between common units instantly.">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => switchCategory(key)}
            className={clsx(
              "badge border px-3 py-1.5 text-xs",
              category === key
                ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300"
            )}
          >
            {UNIT_CATEGORIES[key].label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
        <label className="text-sm">
          <span className="label">From</span>
          <input type="number" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="input" />
          <select value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} className="input mt-2">
            {unitNames.map((unit) => (
              <option key={unit} value={unit}>{UNIT_CATEGORIES[category].units[unit].label}</option>
            ))}
          </select>
        </label>
        <span className="hidden text-surface-300 sm:block">→</span>
        <label className="text-sm">
          <span className="label">To</span>
          <div className="input min-h-[42px] bg-surface-50 px-3 py-2.5 font-semibold dark:bg-surface-800/60">
            {result === null ? "—" : formatNumber(result, 8)}
          </div>
          <select value={toUnit} onChange={(e) => setToUnit(e.target.value)} className="input mt-2">
            {unitNames.map((unit) => (
              <option key={unit} value={unit}>{UNIT_CATEGORIES[category].units[unit].label}</option>
            ))}
          </select>
        </label>
      </div>
      {result !== null ? (
        <p className="mt-3 text-sm text-surface-500 dark:text-surface-400">
          {value} {UNIT_CATEGORIES[category].units[fromUnit].label} ={" "}
          <span className="font-semibold text-surface-900 dark:text-white">{formatNumber(result, 8)}</span>{" "}
          {UNIT_CATEGORIES[category].units[toUnit].label}
        </p>
      ) : null}
    </ToolSection>
  );
};

export const calcToolIcons = { Percent, Ruler };
