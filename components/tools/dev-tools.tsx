"use client";

import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import { Binary, Braces, Clock3, Globe, KeyRound, Sparkles } from "lucide-react";
import { ToolSection, ResultText } from "./shared";
import type { ToolComponent } from "./shared";
import { CopyButton } from "@/components/ui";
import { digestHex, formatUuid, readFileAsArrayBuffer, uuidV4, uuidV5 } from "@/lib/client-utils";

// ----------------------------- JSON -----------------------------

function jsonErrorLocation(message: string, source: string): { line: number; column: number } | null {
  const match = message.match(/position\s+(\d+)/i);
  if (!match) return null;
  const position = Number(match[1]);
  const upTo = source.slice(0, position);
  const line = upTo.split("\n").length;
  const column = position - upTo.lastIndexOf("\n");
  return { line, column };
}

function JsonHighlight({ source }: { source: string }) {
  const nodes = useMemo(() => tokenizeJson(source), [source]);
  return (
    <pre className="max-h-96 overflow-auto rounded-xl border border-surface-200 bg-surface-50 p-4 font-mono text-xs leading-5 dark:border-surface-700 dark:bg-surface-900/60">
      {nodes.map((token, index) => (
        <span
          key={index}
          className={clsx(
            token.type === "key" && "text-sky-700 dark:text-sky-300",
            token.type === "string" && "text-emerald-700 dark:text-emerald-300",
            token.type === "number" && "text-amber-700 dark:text-amber-300",
            token.type === "boolean" && "text-fuchsia-700 dark:text-fuchsia-300",
            token.type === "null" && "text-surface-400",
            token.type === "punctuation" && "text-surface-500 dark:text-surface-400"
          )}
        >
          {token.value}
        </span>
      ))}
    </pre>
  );
}

interface JsonToken {
  type: "key" | "string" | "number" | "boolean" | "null" | "punctuation" | "space";
  value: string;
}

function tokenizeJson(source: string): JsonToken[] {
  const tokens: JsonToken[] = [];
  const pattern = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(\btrue\b|\bfalse\b)|(\bnull\b)|([{}[\],:])|(\s+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > lastIndex) tokens.push({ type: "space", value: source.slice(lastIndex, match.index) });
    if (match[1] !== undefined) {
      if (match[2]) {
        tokens.push({ type: "key", value: match[1] });
        tokens.push({ type: "space", value: match[2] });
      } else {
        tokens.push({ type: "string", value: match[1] });
      }
    } else if (match[3] !== undefined) tokens.push({ type: "number", value: match[3] });
    else if (match[4] !== undefined) tokens.push({ type: "boolean", value: match[4] });
    else if (match[5] !== undefined) tokens.push({ type: "null", value: match[5] });
    else if (match[6] !== undefined) tokens.push({ type: "punctuation", value: match[6] });
    else if (match[7] !== undefined) tokens.push({ type: "space", value: match[7] });
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < source.length) tokens.push({ type: "space", value: source.slice(lastIndex) });
  return tokens;
}

export const JsonFormatter: ToolComponent = function JsonFormatter(runtime) {
  const [input, setInput] = useState("");
  const [indent, setIndent] = useState(2);
  const max = 200000;

  const parsed = useMemo(() => {
    if (!input.trim()) return { ok: true, value: undefined as unknown, error: null as string | null, location: null as null | { line: number; column: number } };
    try {
      return { ok: true, value: JSON.parse(input), error: null, location: null };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid JSON";
      return { ok: false, value: undefined, error: message, location: jsonErrorLocation(message, input) };
    }
  }, [input]);

  const formatted = useMemo(() => {
    if (!parsed.ok || parsed.value === undefined) return "";
    return JSON.stringify(parsed.value, null, indent);
  }, [parsed, indent]);

  const minified = useMemo(() => (parsed.ok && parsed.value !== undefined ? JSON.stringify(parsed.value) : ""), [parsed]);

  return (
    <ToolSection
      title="JSON Formatter & Validator"
      description="Format, minify and validate JSON locally."
      actions={
        <>
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={!parsed.ok}
            onClick={() => setInput(formatted)}
          >
            Format
          </button>
          <button type="button" className="btn-secondary btn-sm" disabled={!parsed.ok} onClick={() => setInput(minified)}>
            Minify
          </button>
          <select value={indent} onChange={(e) => setIndent(Number(e.target.value))} className="input !w-auto !py-1.5 text-xs" aria-label="Indent size">
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
            <option value={8}>8 spaces</option>
          </select>
        </>
      }
    >
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value.slice(0, max))}
        rows={10}
        placeholder='{"name":"UtilityHub","tools":25}'
        className="input font-mono"
        maxLength={max}
        spellCheck={false}
      />
      {parsed.error ? (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">
          Invalid JSON: {parsed.error}
          {parsed.location ? ` (line ${parsed.location.line}, column ${parsed.location.column})` : ""}
        </p>
      ) : (
        input.trim() ? <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">Valid JSON</p> : null
      )}
      {formatted ? (
        <div className="mt-4 space-y-2">
          <div className="flex justify-end">
            <CopyButton text={formatted} label="Copy formatted" className="btn-secondary btn-sm" />
          </div>
          <JsonHighlight source={formatted} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ----------------------------- Base64 -----------------------------

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export const Base64Tool: ToolComponent = function Base64Tool(_runtime) {
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const { output, error } = useMemo(() => {
    try {
      if (mode === "encode") {
        if (file) return { output: "", error: null as string | null };
        const bytes = new TextEncoder().encode(input);
        let encoded = bytesToBase64(bytes);
        if (urlSafe) encoded = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        return { output: encoded, error: null as string | null };
      }
      if (!input) return { output: "", error: null as string | null };
      const bytes = base64ToBytes(input.trim());
      return { output: new TextDecoder("utf-8", { fatal: false }).decode(bytes), error: null as string | null };
    } catch (err) {
      return { output: "", error: err instanceof Error ? err.message : "Invalid Base64 input" };
    }
  }, [mode, urlSafe, input, file]);

  async function onFile(selected: File) {
    setFile(selected);
    if (mode === "encode") {
      const bytes = new Uint8Array(await readFileAsArrayBuffer(selected));
      let encoded = bytesToBase64(bytes);
      if (urlSafe) encoded = encoded.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      setInput(encoded);
    }
  }

  return (
    <ToolSection
      title="Base64 Encoder / Decoder"
      description="Encode text or files, or decode Base64 back to text."
      actions={
        <div className="flex gap-1 rounded-lg border border-surface-200 p-1 dark:border-surface-700">
          {(["encode", "decode"] as const).map((item) => (
            <button key={item} type="button" onClick={() => setMode(item)} className={clsx("rounded-md px-3 py-1.5 text-xs font-medium", mode === item ? "bg-brand-600 text-white" : "text-surface-600 dark:text-surface-300")}>
              {item === "encode" ? "Encode" : "Decode"}
            </button>
          ))}
        </div>
      }
    >
      <label className="inline-flex items-center gap-2 text-sm">
        <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" />
        URL-safe Base64
      </label>
      {mode === "encode" ? (
        <div className="mt-3">
          <label className="label">Or choose a file to encode</label>
          <input type="file" onChange={(e) => void onFile(e.target.files?.[0] as File)} className="input" />
          {file ? <p className="mt-1 text-xs text-surface-400">{file.name} encoded below.</p> : null}
        </div>
      ) : null}
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={8}
        placeholder={mode === "encode" ? "Text to encode…" : "Base64 to decode…"}
        className="input mt-3 font-mono"
        spellCheck={false}
      />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {output ? (
        <div className="mt-4">
          <ResultText value={output} onReset={() => { setInput(""); setFile(null); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ----------------------------- URL -----------------------------

export const UrlTool: ToolComponent = function UrlTool(_runtime) {
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const [scope, setScope] = useState<"component" | "full">("component");
  const [input, setInput] = useState("");

  const { output, error } = useMemo(() => {
    try {
      if (!input) return { output: "", error: null as string | null };
      if (mode === "encode") return { output: scope === "component" ? encodeURIComponent(input) : encodeURI(input), error: null as string | null };
      return { output: scope === "component" ? decodeURIComponent(input) : decodeURI(input), error: null as string | null };
    } catch (err) {
      return { output: "", error: err instanceof Error ? err.message : "Invalid encoded input" };
    }
  }, [mode, scope, input]);

  return (
    <ToolSection
      title="URL Encoder / Decoder"
      description="Encode URL components or decode percent-encoded strings."
      actions={
        <div className="flex gap-1 rounded-lg border border-surface-200 p-1 dark:border-surface-700">
          {(["encode", "decode"] as const).map((item) => (
            <button key={item} type="button" onClick={() => setMode(item)} className={clsx("rounded-md px-3 py-1.5 text-xs font-medium", mode === item ? "bg-brand-600 text-white" : "text-surface-600 dark:text-surface-300")}>
              {item === "encode" ? "Encode" : "Decode"}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-wrap gap-3 text-sm">
        <select value={scope} onChange={(e) => setScope(e.target.value as "component" | "full")} className="input !w-auto" aria-label="Encoding scope">
          <option value="component">Component (query values)</option>
          <option value="full">Full URL</option>
        </select>
      </div>
      <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={6} placeholder="https://example.com/?q=hello world" className="input mt-3 font-mono" />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {output ? (
        <div className="mt-4">
          <ResultText value={output} onReset={() => setInput("")} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ----------------------------- UUID -----------------------------

export const UuidGenerator: ToolComponent = function UuidGenerator(_runtime) {
  const [version, setVersion] = useState<"v4" | "v5">("v4");
  const [count, setCount] = useState(5);
  const [format, setFormat] = useState<"standard" | "braces" | "uppercase">("standard");
  const [namespace, setNamespace] = useState("dns");
  const [name, setName] = useState("utilityhub.local");
  const [values, setValues] = useState<string[]>([]);

  async function generate() {
    const total = Math.min(Math.max(1, count), 100);
    const output: string[] = [];
    for (let i = 0; i < total; i += 1) {
      if (version === "v4") {
        output.push(formatUuid(uuidV4(), format));
      } else {
        const seed = total === 1 ? name : `${name}#${i + 1}`;
        output.push(formatUuid(await uuidV5(seed, namespace), format));
      }
    }
    setValues(output);
  }

  return (
    <ToolSection
      title="UUID Generator"
      description="Generate random (v4) or deterministic (v5) UUIDs."
      actions={<button type="button" className="btn-primary btn-sm" onClick={() => void generate()}>Generate</button>}
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">
          <span className="label">Version</span>
          <select value={version} onChange={(e) => setVersion(e.target.value as "v4" | "v5")} className="input">
            <option value="v4">Version 4 (random)</option>
            <option value="v5">Version 5 (deterministic)</option>
          </select>
        </label>
        <label className="text-sm">
          <span className="label">Count</span>
          <input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value) || 1)} className="input" />
        </label>
        <label className="text-sm">
          <span className="label">Format</span>
          <select value={format} onChange={(e) => setFormat(e.target.value as typeof format)} className="input">
            <option value="standard">standard</option>
            <option value="braces">{"{braces}"}</option>
            <option value="uppercase">UPPERCASE</option>
          </select>
        </label>
        {version === "v5" ? (
          <label className="text-sm">
            <span className="label">Namespace</span>
            <select value={namespace} onChange={(e) => setNamespace(e.target.value)} className="input">
              <option value="dns">DNS</option>
              <option value="url">URL</option>
              <option value="oid">OID</option>
              <option value="x500">X.500</option>
            </select>
          </label>
        ) : null}
      </div>
      {version === "v5" ? (
        <label className="mt-3 block text-sm">
          <span className="label">Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input" />
        </label>
      ) : null}
      {values.length > 0 ? (
        <div className="mt-4">
          <ResultText value={values.join("\n")} onReset={() => setValues([])} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ----------------------------- SHA -----------------------------

export const ShaHash: ToolComponent = function ShaHash(_runtime) {
  const [algorithm, setAlgorithm] = useState("SHA-256");
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [compare, setCompare] = useState("");
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    try {
      if (file) {
        const bytes = new Uint8Array(await readFileAsArrayBuffer(file));
        setHash(await digestHex(algorithm, bytes));
      } else {
        const bytes = new TextEncoder().encode(input);
        const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
        setHash(await digestHex(algorithm, buffer));
      }
    } finally {
      setBusy(false);
    }
  }

  const matches = compare.trim() && hash ? compare.trim().toLowerCase() === hash.toLowerCase() : null;

  return (
    <ToolSection
      title="SHA Hash Generator"
      description="Compute SHA-1, SHA-256, SHA-384 or SHA-512 checksums."
      actions={<button type="button" className="btn-primary btn-sm" disabled={busy} onClick={() => void generate()}>{busy ? "Hashing…" : "Generate"}</button>}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="label">Algorithm</span>
          <select value={algorithm} onChange={(e) => setAlgorithm(e.target.value)} className="input">
            <option>SHA-1</option>
            <option>SHA-256</option>
            <option>SHA-384</option>
            <option>SHA-512</option>
          </select>
        </label>
        <div className="text-sm">
          <span className="label">Or hash a file</span>
          <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="input" />
        </div>
      </div>
      <textarea value={input} onChange={(e) => { setInput(e.target.value); setFile(null); }} rows={6} placeholder="Text to hash…" className="input mt-3 font-mono" />
      <div className="mt-3">
        <label className="label">Compare with (optional)</label>
        <input value={compare} onChange={(e) => setCompare(e.target.value)} className="input font-mono" placeholder="Paste an expected hash" />
        {matches !== null ? (
          <p className={clsx("mt-2 text-xs", matches ? "text-emerald-600" : "text-red-600")}>
            {matches ? "Hashes match." : "Hashes do not match."}
          </p>
        ) : null}
      </div>
      {hash ? (
        <div className="mt-4">
          <ResultText value={hash} onReset={() => { setHash(""); setCompare(""); }} />
          <p className="mt-1 text-xs text-surface-400">{file ? `File: ${file.name}` : `${input.length} characters hashed`}</p>
        </div>
      ) : null}
    </ToolSection>
  );
};

// ----------------------------- Timestamp -----------------------------

const UNITS = { s: 1, ms: 1000, us: 1_000_000, ns: 1_000_000_000 } as const;

function detectUnit(value: string): keyof typeof UNITS {
  const length = value.trim().length;
  if (length <= 10) return "s";
  if (length <= 13) return "ms";
  if (length <= 16) return "us";
  return "ns";
}

export const TimestampConverter: ToolComponent = function TimestampConverter(_runtime) {
  const [mode, setMode] = useState<"toDate" | "toTimestamp">("toDate");
  const [unit, setUnit] = useState<keyof typeof UNITS>("s");
  const [autoDetect, setAutoDetect] = useState(true);
  const [timestamp, setTimestamp] = useState("");
  const [date, setDate] = useState("");

  const result = useMemo(() => {
    if (mode === "toDate") {
      const raw = timestamp.trim();
      if (!raw || !/^\d+$/.test(raw)) return null;
      const detected = autoDetect ? detectUnit(raw) : unit;
      const seconds = Number(raw) / UNITS[detected];
      const dateObj = new Date(seconds * 1000);
      if (Number.isNaN(dateObj.getTime())) return null;
      return {
        unit: detected,
        utc: dateObj.toISOString().replace("T", " ").replace(".000Z", " UTC"),
        local: dateObj.toLocaleString(),
        relative: relativeTime(dateObj),
      };
    }
    const dateObj = new Date(date);
    if (Number.isNaN(dateObj.getTime())) return null;
    const seconds = Math.floor(dateObj.getTime() / 1000);
    return {
      s: String(seconds),
      ms: String(seconds * 1000),
      us: String(seconds * 1_000_000),
      ns: String(seconds * 1_000_000_000),
    };
  }, [mode, unit, autoDetect, timestamp, date]);

  return (
    <ToolSection title="Unix Timestamp Converter" description="Convert between epoch timestamps and human-readable dates.">
      <div className="flex gap-1 rounded-lg border border-surface-200 p-1 dark:border-surface-700">
        {(["toDate", "toTimestamp"] as const).map((item) => (
          <button key={item} type="button" onClick={() => setMode(item)} className={clsx("rounded-md px-3 py-1.5 text-xs font-medium", mode === item ? "bg-brand-600 text-white" : "text-surface-600 dark:text-surface-300")}>
            {item === "toDate" ? "Timestamp → Date" : "Date → Timestamp"}
          </button>
        ))}
      </div>

      {mode === "toDate" ? (
        <div className="mt-4">
          <label className="label">Unix timestamp</label>
          <input value={timestamp} onChange={(e) => setTimestamp(e.target.value)} className="input font-mono" placeholder="1700000000" />
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <select value={unit} onChange={(e) => setUnit(e.target.value as keyof typeof UNITS)} disabled={autoDetect} className="input !w-auto" aria-label="Unit">
              <option value="s">Seconds</option>
              <option value="ms">Milliseconds</option>
              <option value="us">Microseconds</option>
              <option value="ns">Nanoseconds</option>
            </select>
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" checked={autoDetect} onChange={(e) => setAutoDetect(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" />
              Auto-detect unit
            </label>
          </div>
          {result && "utc" in result ? (
            <div className="mt-4 rounded-xl border border-surface-200 p-4 dark:border-surface-700">
              <p className="text-xs text-surface-400">Detected unit: {result.unit}</p>
              <p className="mt-1 font-mono text-lg text-surface-900 dark:text-white">{result.utc}</p>
              <p className="text-sm text-surface-500">{result.local}</p>
              <p className="text-xs text-surface-400">{result.relative}</p>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-4">
          <label className="label">Date and time</label>
          <input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          {result && "s" in result ? (
            <div className="mt-4 space-y-2">
              {(["s", "ms", "us", "ns"] as const).map((key) => (
                <div key={key} className="flex items-center gap-3 rounded-lg border border-surface-200 px-3 py-2 dark:border-surface-700">
                  <span className="w-24 text-xs font-medium text-surface-500">{key === "s" ? "Seconds" : key === "ms" ? "Milliseconds" : key === "us" ? "Microseconds" : "Nanoseconds"}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-sm">{String(result[key] ?? "")}</span>
                  <CopyButton text={String(result[key] ?? "")} label="Copy" className="btn-secondary btn-sm" />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </ToolSection>
  );
};

function relativeTime(date: Date): string {
  const diff = date.getTime() - Date.now();
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60000);
  const hours = Math.round(abs / 3600000);
  const days = Math.round(abs / 86400000);
  let phrase: string;
  if (abs < 60000) phrase = "just now";
  else if (minutes < 60) phrase = `${minutes} minute${minutes === 1 ? "" : "s"}`;
  else if (hours < 24) phrase = `${hours} hour${hours === 1 ? "" : "s"}`;
  else phrase = `${days} day${days === 1 ? "" : "s"}`;
  return diff >= 0 ? `in ${phrase}` : `${phrase} ago`;
}

export const devToolIcons = { Braces, Binary, Globe, Sparkles, KeyRound, Clock3 };
