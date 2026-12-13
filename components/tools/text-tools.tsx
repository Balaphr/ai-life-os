"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDownWideNarrow, CaseUpper, Diff, Link2, ListX, Type } from "lucide-react";
import { ToolSection, ResultText } from "./shared";
import type { ToolComponent, ToolRuntime } from "./shared";
import { slugify } from "@/lib/client-utils";

function useMaxChars(runtime: ToolRuntime, fallback = 200000): number {
  const configured = runtime.tool.config?.max_input_chars;
  return typeof configured === "number" ? configured : fallback;
}

export const WordCounter: ToolComponent = function WordCounter(runtime) {
  const [text, setText] = useState("");
  const max = useMaxChars(runtime);
  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const characters = text.length;
    const noSpaces = text.replace(/\s/g, "").length;
    const sentences = trimmed ? trimmed.split(/[.!?]+(?:\s|$)/).filter(Boolean).length : 0;
    const paragraphs = trimmed ? trimmed.split(/\n+/).filter((p) => p.trim().length > 0).length : 0;
    const minutes = words / 225;
    const readingTime = minutes < 1 ? `${Math.max(1, Math.round(minutes * 60))} sec` : `${minutes.toFixed(1)} min`;
    return { words, characters, noSpaces, sentences, paragraphs, readingTime };
  }, [text]);

  const items = [
    { label: "Words", value: stats.words },
    { label: "Characters", value: stats.characters },
    { label: "No spaces", value: stats.noSpaces },
    { label: "Sentences", value: stats.sentences },
    { label: "Paragraphs", value: stats.paragraphs },
    { label: "Reading time", value: stats.readingTime },
  ];

  return (
    <ToolSection
      title="Word Counter"
      description="Live statistics for your text."
      actions={
        <>
          <button type="button" className="btn-secondary btn-sm" onClick={() => setText("")}>Clear</button>
        </>
      }
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, max))}
        rows={10}
        placeholder="Type or paste your text here…"
        className="input font-mono"
        maxLength={max}
      />
      <div className="mt-2 flex items-center justify-between text-xs text-surface-400">
        <span>{text.length.toLocaleString()} / {max.toLocaleString()} characters</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((item) => (
          <div key={item.label} className="rounded-lg border border-surface-200 p-3 dark:border-surface-700">
            <p className="text-xs text-surface-400">{item.label}</p>
            <p className="mt-1 text-lg font-bold text-surface-900 dark:text-white">{item.value}</p>
          </div>
        ))}
      </div>
    </ToolSection>
  );
};

type CaseMode = "upper" | "lower" | "title" | "sentence" | "camel" | "pascal" | "snake" | "kebab";

function toWords(text: string): string[] {
  return text.split(/([^\p{L}\p{N}]+)/u).filter((part) => part.length > 0);
}

function transformCase(text: string, mode: CaseMode): string {
  const words = text.split(/(\s+)/).filter((w) => w.length > 0);
  switch (mode) {
    case "upper":
      return text.toUpperCase();
    case "lower":
      return text.toLowerCase();
    case "title":
      return words
        .map((word) => (/\s/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()))
        .join("");
    case "sentence":
      return text
        .toLowerCase()
        .split(/(?<=[.!?]\s+)/)
        .map((sentence) => sentence.trimStart().charAt(0).toUpperCase() + sentence.trimStart().slice(1))
        .join("");
    case "camel":
    case "pascal":
    case "snake":
    case "kebab": {
      const parts = toWords(text).filter((part) => /[\p{L}\p{N}]/u.test(part));
      if (mode === "snake" || mode === "kebab") {
        const sep = mode === "snake" ? "_" : "-";
        return parts.map((p) => p.toLowerCase()).join(sep);
      }
      const capitalized = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase());
      if (mode === "pascal") return capitalized.join("");
      return capitalized.map((p, i) => (i === 0 ? p.charAt(0).toLowerCase() + p.slice(1) : p)).join("");
    }
    default:
      return text;
  }
}

const caseOptions: { id: CaseMode; label: string }[] = [
  { id: "upper", label: "UPPERCASE" },
  { id: "lower", label: "lowercase" },
  { id: "title", label: "Title Case" },
  { id: "sentence", label: "Sentence case" },
  { id: "camel", label: "camelCase" },
  { id: "pascal", label: "PascalCase" },
  { id: "snake", label: "snake_case" },
  { id: "kebab", label: "kebab-case" },
];

export const CaseConverter: ToolComponent = function CaseConverter(runtime) {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<CaseMode>("upper");
  const max = useMaxChars(runtime);
  const output = useMemo(() => transformCase(text, mode), [text, mode]);

  return (
    <ToolSection title="Case Converter" description="Transform text into any casing style.">
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, max))} rows={7} placeholder="Type or paste your text…" className="input" maxLength={max} />
      <div className="mt-3 flex flex-wrap gap-2">
        {caseOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setMode(option.id)}
            className={clsx(
              "badge border px-3 py-1.5 text-xs",
              mode === option.id
                ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                : "border-surface-200 text-surface-600 hover:border-brand-300 dark:border-surface-700 dark:text-surface-300"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        <ResultText value={output} onReset={() => { setText(""); }} />
      </div>
    </ToolSection>
  );
};

export const RemoveDuplicateLines: ToolComponent = function RemoveDuplicateLines(runtime) {
  const [text, setText] = useState("");
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [trim, setTrim] = useState(true);
  const max = useMaxChars(runtime);

  const result = useMemo(() => {
    const seen = new Set<string>();
    const output: string[] = [];
    let removed = 0;
    for (const rawLine of text.split(/\r?\n/)) {
      const line = trim ? rawLine.trim() : rawLine;
      const key = ignoreCase ? line.toLowerCase() : line;
      if (seen.has(key)) {
        removed += 1;
        continue;
      }
      seen.add(key);
      output.push(line);
    }
    return { text: output.join("\n"), removed, kept: output.length };
  }, [text, ignoreCase, trim]);

  return (
    <ToolSection title="Remove Duplicate Lines" description="Keep the first occurrence of each line.">
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, max))} rows={9} placeholder={"apple\nbanana\napple\ncherry"} className="input font-mono" maxLength={max} />
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={ignoreCase} onChange={(e) => setIgnoreCase(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" /> Ignore case</label>
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={trim} onChange={(e) => setTrim(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" /> Trim whitespace</label>
      </div>
      <div className="mt-4">
        <ResultText value={result.text} onReset={() => setText("")} />
        <p className="mt-2 text-xs text-surface-400">{result.kept} unique lines · {result.removed} duplicates removed</p>
      </div>
    </ToolSection>
  );
};

export const SortTextLines: ToolComponent = function SortTextLines(runtime) {
  const [text, setText] = useState("");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [numeric, setNumeric] = useState(false);
  const [removeBlanks, setRemoveBlanks] = useState(true);
  const [removeDupes, setRemoveDupes] = useState(false);
  const max = useMaxChars(runtime);

  const result = useMemo(() => {
    let lines = text.split(/\r?\n/);
    if (removeBlanks) lines = lines.filter((line) => line.trim().length > 0);
    if (removeDupes) lines = Array.from(new Set(lines));
    const sorted = [...lines].sort((a, b) => {
      if (numeric) {
        const na = Number(a.trim());
        const nb = Number(b.trim());
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      }
      return a.localeCompare(b, undefined, { sensitivity: "base" });
    });
    if (direction === "desc") sorted.reverse();
    return sorted.join("\n");
  }, [text, direction, numeric, removeBlanks, removeDupes]);

  return (
    <ToolSection title="Sort Text Lines" description="Alphabetical or numeric ordering in one click.">
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, max))} rows={9} placeholder={"banana\napple\n10\n2"} className="input font-mono" maxLength={max} />
      <div className="mt-3 flex flex-wrap gap-3 text-sm">
        <select value={direction} onChange={(e) => setDirection(e.target.value as "asc" | "desc")} className="input !w-auto" aria-label="Direction">
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </select>
        <select value={numeric ? "numeric" : "alpha"} onChange={(e) => setNumeric(e.target.value === "numeric")} className="input !w-auto" aria-label="Sort mode">
          <option value="alpha">Alphabetical</option>
          <option value="numeric">Numeric</option>
        </select>
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={removeBlanks} onChange={(e) => setRemoveBlanks(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" /> Remove blank lines</label>
        <label className="inline-flex items-center gap-2"><input type="checkbox" checked={removeDupes} onChange={(e) => setRemoveDupes(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" /> Remove duplicates</label>
      </div>
      <div className="mt-4">
        <ResultText value={result} onReset={() => setText("")} />
      </div>
    </ToolSection>
  );
};

type DiffLine = { type: "same" | "add" | "del"; text: string };

function diffSequences(a: string[], b: string[]): DiffLine[] {
  const n = a.length;
  const m = b.length;
  if (n * m > 4_000_000) {
    const counts = new Map<string, number>();
    for (const line of a) counts.set(line, (counts.get(line) || 0) + 1);
    const result: DiffLine[] = [];
    for (const line of b) {
      const remaining = counts.get(line) || 0;
      if (remaining > 0) {
        counts.set(line, remaining - 1);
        result.push({ type: "same", text: line });
      } else {
        result.push({ type: "add", text: line });
      }
    }
    return result;
  }
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      result.push({ type: "same", text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "del", text: a[i] });
      i += 1;
    } else {
      result.push({ type: "add", text: b[j] });
      j += 1;
    }
  }
  while (i < n) result.push({ type: "del", text: a[i++] });
  while (j < m) result.push({ type: "add", text: b[j++] });
  return result;
}

export const TextDiff: ToolComponent = function TextDiff(runtime) {
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [mode, setMode] = useState<"line" | "word">("line");
  const max = useMaxChars(runtime, 100000);

  const { lines, added, removed, unchanged } = useMemo(() => {
    const a = mode === "line" ? left.split(/\r?\n/) : left.split(/(\s+)/).filter((s) => s.trim().length > 0);
    const b = mode === "line" ? right.split(/\r?\n/) : right.split(/(\s+)/).filter((s) => s.trim().length > 0);
    const diff = diffSequences(a, b);
    return {
      lines: diff,
      added: diff.filter((d) => d.type === "add").length,
      removed: diff.filter((d) => d.type === "del").length,
      unchanged: diff.filter((d) => d.type === "same").length,
    };
  }, [left, right, mode]);

  return (
    <ToolSection title="Text Diff" description="Compare two texts side by side.">
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <label className="label">Original</label>
          <textarea value={left} onChange={(e) => setLeft(e.target.value.slice(0, max))} rows={9} placeholder="Original text…" className="input font-mono" maxLength={max} />
        </div>
        <div>
          <label className="label">Changed</label>
          <textarea value={right} onChange={(e) => setRight(e.target.value.slice(0, max))} rows={9} placeholder="Changed text…" className="input font-mono" maxLength={max} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <select value={mode} onChange={(e) => setMode(e.target.value as "line" | "word")} className="input !w-auto" aria-label="Comparison mode">
          <option value="line">Line by line</option>
          <option value="word">Word by word</option>
        </select>
        <span className="text-xs text-emerald-600 dark:text-emerald-400">{added} added</span>
        <span className="text-xs text-red-600 dark:text-red-400">{removed} removed</span>
        <span className="text-xs text-surface-400">{unchanged} unchanged</span>
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-surface-200 dark:border-surface-700">
        <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-5">
          {lines.map((line, index) => (
            <div
              key={index}
              className={clsx(
                "whitespace-pre-wrap break-words px-2",
                line.type === "add" && "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200",
                line.type === "del" && "bg-red-50 text-red-800 line-through dark:bg-red-950/50 dark:text-red-200",
                line.type === "same" && "text-surface-600 dark:text-surface-300"
              )}
            >
              <span className="mr-2 select-none text-surface-300 dark:text-surface-600">{line.type === "add" ? "+" : line.type === "del" ? "-" : " "}</span>
              {line.text || " "}
            </div>
          ))}
        </pre>
      </div>
    </ToolSection>
  );
};

export const SlugGenerator: ToolComponent = function SlugGenerator(runtime) {
  const [text, setText] = useState("");
  const [separator, setSeparator] = useState("-");
  const [maxLength, setMaxLength] = useState(80);
  const max = useMaxChars(runtime, 5000);

  const slugs = useMemo(() => {
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        let slug = slugify(line, separator);
        if (maxLength > 0) slug = slug.slice(0, maxLength).replace(/[-_]+$/, "");
        return { input: line, slug };
      });
  }, [text, separator, maxLength]);

  const all = slugs.map((s) => s.slug).join("\n");

  return (
    <ToolSection title="URL Slug Generator" description="Turn titles into clean, SEO-friendly slugs.">
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, max))} rows={6} placeholder={"My Summer Travel Tips\nBlue Cotton T-Shirt (L)"} className="input" maxLength={max} />
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <label className="inline-flex items-center gap-2">
          Separator
          <select value={separator} onChange={(e) => setSeparator(e.target.value)} className="input !w-auto">
            <option value="-">Hyphen (-)</option>
            <option value="_">Underscore (_)</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-2">
          Max length
          <input type="number" min={0} max={200} value={maxLength} onChange={(e) => setMaxLength(Number(e.target.value) || 0)} className="input !w-20" />
        </label>
      </div>
      <div className="mt-4">
        <ResultText value={all} onReset={() => setText("")} />
      </div>
      {slugs.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {slugs.map((item, index) => (
            <li key={`${item.slug}-${index}`} className="flex items-center gap-3 rounded-lg border border-surface-200 px-3 py-2 dark:border-surface-700">
              <span className="min-w-0 flex-1 truncate text-sm text-surface-500 dark:text-surface-400">{item.input}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-sm text-brand-600 dark:text-brand-400">{item.slug}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </ToolSection>
  );
};

export const textToolIcons = { Type, CaseUpper, ListX, ArrowDownWideNarrow, Diff, Link2 };
