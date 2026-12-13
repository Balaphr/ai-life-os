"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import clsx from "clsx";
import { PDFDocument, degrees } from "pdf-lib";
import { FileText } from "lucide-react";
import { Dropzone, OutputResult, ToolSection } from "./shared";
import type { ToolComponent, ToolRuntime } from "./shared";
import { dataUrlToBytes, loadImageFromFile, readFileAsArrayBuffer } from "@/lib/client-utils";
import { isServerProcessable } from "@/lib/server-tools";

/** Processing runs on the server when the tool supports it and the visitor is logged in. */
function useProcessingMode(runtime: ToolRuntime): { server: boolean; guest: boolean } {
  const supported = isServerProcessable(runtime.tool);
  const server = supported && Boolean(runtime.user);
  return { server, guest: supported && !runtime.user };
}

// ------------------------- PDF helpers -------------------------

type PdfjsModule = {
  getDocument: (params: { data: Uint8Array }) => { promise: Promise<PdfDocumentLike> };
  GlobalWorkerOptions: { workerSrc: string };
};

interface PdfDocumentLike {
  numPages: number;
  getPage: (n: number) => Promise<PdfPageLike>;
  destroy: () => Promise<void>;
}

interface PdfPageLike {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (params: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> };
}

let pdfjsPromise: Promise<PdfjsModule> | null = null;

function getPdfjs(): Promise<PdfjsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((mod) => {
      const module = mod as unknown as PdfjsModule;
      module.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
      return module;
    });
  }
  return pdfjsPromise;
}

async function loadPdfDocument(file: File): Promise<{ doc: PDFDocument; bytes: Uint8Array }> {
  const bytes = new Uint8Array(await readFileAsArrayBuffer(file));
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return { doc, bytes };
}

async function savePdf(doc: PDFDocument): Promise<Blob> {
  const bytes = await doc.save();
  return new Blob([bytes as unknown as BlobPart], { type: "application/pdf" });
}

async function zipFiles(entries: { name: string; data: Uint8Array }[]): Promise<Blob> {
  const zip = new JSZip();
  for (const entry of entries) zip.file(entry.name, entry.data);
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

async function renderPdfPage(bytes: Uint8Array, pageNumber: number, scale: number): Promise<Blob> {
  const pdfjs = await getPdfjs();
  const pdf = await pdfjs.getDocument({ data: bytes }).promise;
  try {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not supported.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Render failed"))), "image/png")
    );
  } finally {
    await pdf.destroy().catch(() => undefined);
  }
}

function moveItem<T>(items: T[], index: number, direction: -1 | 1): T[] {
  const next = [...items];
  const target = index + direction;
  if (target < 0 || target >= next.length) return next;
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

interface PdfFile {
  file: File;
  name: string;
  pages: number;
}

function usePdfFile(multiple = false) {
  const [files, setFiles] = useState<PdfFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function add(incoming: File[]) {
    setError(null);
    setLoading(true);
    try {
      const loaded: PdfFile[] = [];
      for (const file of incoming) {
        const { doc } = await loadPdfDocument(file);
        loaded.push({ file, name: file.name, pages: doc.getPageCount() });
      }
      setFiles((prev) => (multiple ? [...prev, ...loaded] : loaded.slice(0, 1)));
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not read a PDF file. Make sure it is not password protected.`);
    } finally {
      setLoading(false);
    }
  }

  function clear() {
    setFiles([]);
    setError(null);
  }

  return { files, error, loading, add, clear, setFiles };
}

function PdfDropzone({
  files,
  onFiles,
  multiple,
  maxSizeMb,
  loading,
  error,
}: {
  files: PdfFile[];
  onFiles: (files: File[]) => void;
  multiple: boolean;
  maxSizeMb: number;
  loading: boolean;
  error: string | null;
}) {
  return (
    <>
      <Dropzone
        accept="application/pdf,.pdf"
        multiple={multiple}
        maxFiles={multiple ? 20 : 1}
        maxSizeMb={maxSizeMb}
        files={files.map((f) => f.file)}
        onChange={onFiles}
        label={multiple ? "Drop PDF files or click to browse" : "Drop a PDF file or click to browse"}
        hint={`PDF only · up to ${maxSizeMb} MB per file`}
        disabled={loading}
      />
      {loading ? <p className="mt-2 text-xs text-surface-400">Reading PDF…</p> : null}
      {error ? <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p> : null}
    </>
  );
}

// ------------------------- Merge -------------------------

export const PdfMerge: ToolComponent = function PdfMerge(runtime) {
  const { files, error, loading, add, clear, setFiles } = usePdfFile(true);
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const maxFiles = typeof runtime.tool.config?.max_files === "number" ? runtime.tool.config.max_files : 20;
  const { server } = useProcessingMode(runtime);

  async function merge() {
    if (files.length < 2) return;
    setBusy(true);
    try {
      if (server) {
        const produced = await runtime.processOnServer(
          files.map((item) => item.file),
          { order: files.map((_, index) => index) }
        );
        if (produced) setResult(produced.blob);
      } else {
        const output = await PDFDocument.create();
        for (const item of files) {
          const { doc } = await loadPdfDocument(item.file);
          const pages = await output.copyPages(doc, doc.getPageIndices());
          pages.forEach((page) => output.addPage(page));
        }
        const blob = await savePdf(output);
        setResult(blob);
        runtime.notify("Merged in your browser — your files never left this device.", "success");
        await runtime.logAction("process", 1, { tool: runtime.tool.slug, files: files.length, pages: output.getPageCount() });
      }
    } catch (err) {
      runtime.notify(err instanceof Error ? err.message : "Merge failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="PDF Merge"
      description="Combine multiple PDFs into one document."
      actions={
        <>
          <span className="text-xs text-surface-400">{files.length} / {maxFiles} files</span>
          <button type="button" className="btn-primary btn-sm" disabled={files.length < 2 || busy} onClick={() => void merge()}>
            {busy ? "Merging…" : "Merge PDFs"}
          </button>
        </>
      }
    >
      <PdfDropzone files={files} onFiles={(f) => void add(f)} multiple maxSizeMb={runtime.limits.max_file_mb} loading={loading} error={error} />
      {server ? (
        <p className="mt-3 text-xs text-surface-400 dark:text-surface-500">
          {runtime.user ? "Files are merged on our secure servers and deleted after 60 minutes." : "Server processing needs an account — currently merging locally in your browser."}
        </p>
      ) : null}
      {files.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {files.map((item, index) => (
            <li key={`${item.name}-${index}`} className="flex items-center gap-3 rounded-lg border border-surface-200 px-3 py-2 dark:border-surface-700">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
                <FileText className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
              <span className="text-xs text-surface-400">{item.pages} pages</span>
              <div className="flex gap-1">
                <button type="button" className="btn-ghost btn-sm !px-2" onClick={() => setFiles((prev) => moveItem(prev, index, -1))} aria-label="Move up" disabled={index === 0}>↑</button>
                <button type="button" className="btn-ghost btn-sm !px-2" onClick={() => setFiles((prev) => moveItem(prev, index, 1))} aria-label="Move down" disabled={index === files.length - 1}>↓</button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename="merged.pdf" onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Split -------------------------

function parseRanges(input: string, max: number): { ranges: [number, number][]; error: string | null } {
  const parts = input.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length === 0) return { ranges: [], error: "Enter at least one page or range." };
  const ranges: [number, number][] = [];
  for (const part of parts) {
    const match = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) return { ranges: [], error: `"${part}" is not a valid page or range.` };
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < 1) return { ranges: [], error: "Page numbers start at 1." };
    if (start > end) return { ranges: [], error: `Range "${part}" is reversed.` };
    if (end > max) return { ranges: [], error: `Page ${end} is beyond the document (${max} pages).` };
    ranges.push([start, end]);
  }
  return { ranges, error: null };
}

export const PdfSplit: ToolComponent = function PdfSplit(runtime) {
  const { files, error, loading, add, clear } = usePdfFile(false);
  const [mode, setMode] = useState<"every" | "ranges">("every");
  const [rangesInput, setRangesInput] = useState("1-2, 3");
  const [result, setResult] = useState<Blob | null>(null);
  const [resultName, setResultName] = useState("split.zip");
  const [busy, setBusy] = useState(false);
  const { server } = useProcessingMode(runtime);

  const current = files[0];

  async function split() {
    if (!current) return;
    setBusy(true);
    try {
      if (server) {
        const options: Record<string, unknown> = { mode };
        if (mode === "ranges") {
          const parsed = parseRanges(rangesInput, current.pages);
          if (parsed.error) {
            runtime.notify(parsed.error, "error");
            setBusy(false);
            return;
          }
          options.ranges = rangesInput;
        }
        const produced = await runtime.processOnServer([current.file], options);
        if (produced) {
          setResult(produced.blob);
          setResultName(produced.filename);
        }
        return;
      }
      const { doc } = await loadPdfDocument(current.file);
      const total = doc.getPageCount();
      let ranges: [number, number][];
      if (mode === "every") {
        ranges = Array.from({ length: total }, (_, i) => [i + 1, i + 1] as [number, number]);
      } else {
        const parsed = parseRanges(rangesInput, total);
        if (parsed.error) {
          runtime.notify(parsed.error, "error");
          setBusy(false);
          return;
        }
        ranges = parsed.ranges;
      }
      if (ranges.length === 1) {
        const output = await PDFDocument.create();
        const indices = [];
        for (let i = ranges[0][0]; i <= ranges[0][1]; i += 1) indices.push(i - 1);
        const pages = await output.copyPages(doc, indices);
        pages.forEach((page) => output.addPage(page));
        setResult(await savePdf(output));
        setResultName(`pages-${ranges[0][0]}-${ranges[0][1]}.pdf`);
      } else {
        const entries: { name: string; data: Uint8Array }[] = [];
        for (const [start, end] of ranges) {
          const output = await PDFDocument.create();
          const indices = [];
          for (let i = start; i <= end; i += 1) indices.push(i - 1);
          const pages = await output.copyPages(doc, indices);
          pages.forEach((page) => output.addPage(page));
          entries.push({ name: `page-${start === end ? start : `${start}-${end}`}.pdf`, data: await output.save() });
        }
        setResult(await zipFiles(entries));
        setResultName("split-pages.zip");
      }
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, mode, ranges: ranges.length });
    } catch (err) {
      runtime.notify(err instanceof Error ? err.message : "Split failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="PDF Split"
      description="Extract pages or ranges into separate PDFs."
      actions={
        <button type="button" className="btn-primary btn-sm" disabled={!current || busy} onClick={() => void split()}>
          {busy ? "Splitting…" : "Split PDF"}
        </button>
      }
    >
      <PdfDropzone files={files} onFiles={(f) => void add(f)} multiple={false} maxSizeMb={runtime.limits.max_file_mb} loading={loading} error={error} />
      {current ? (
        <div className="mt-4 space-y-3">
          <div className="flex gap-1 rounded-lg border border-surface-200 p-1 dark:border-surface-700">
            {([["every", "Every page"], ["ranges", "Custom ranges"]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setMode(id)} className={clsx("rounded-md px-3 py-1.5 text-xs font-medium", mode === id ? "bg-brand-600 text-white" : "text-surface-600 dark:text-surface-300")}>
                {label}
              </button>
            ))}
          </div>
          {mode === "ranges" ? (
            <div>
              <label className="label">Page ranges ({current.pages} pages)</label>
              <input value={rangesInput} onChange={(e) => setRangesInput(e.target.value)} className="input font-mono" placeholder="1-3, 5, 8-10" />
              <p className="mt-1 text-xs text-surface-400">Use commas for pages and hyphens for ranges.</p>
            </div>
          ) : (
            <p className="text-xs text-surface-400">Each of the {current.pages} pages will become its own PDF, packaged in a ZIP.</p>
          )}
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename={resultName} onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Rotate -------------------------

export const PdfRotate: ToolComponent = function PdfRotate(runtime) {
  const { files, error, loading, add, clear } = usePdfFile(false);
  const [angle, setAngle] = useState(90);
  const [pagesInput, setPagesInput] = useState("all");
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const { server } = useProcessingMode(runtime);
  const current = files[0];

  async function rotate() {
    if (!current) return;
    setBusy(true);
    try {
      if (server) {
        if (pagesInput.trim().toLowerCase() !== "all") {
          const parsed = parseRanges(pagesInput, current.pages);
          if (parsed.error) {
            runtime.notify(parsed.error, "error");
            setBusy(false);
            return;
          }
        }
        const produced = await runtime.processOnServer([current.file], { angle, pages: pagesInput });
        if (produced) setResult(produced.blob);
        return;
      }
      const { doc } = await loadPdfDocument(current.file);
      const total = doc.getPageCount();
      let targets: number[] = [];
      if (pagesInput.trim().toLowerCase() === "all") {
        targets = doc.getPageIndices();
      } else {
        const parsed = parseRanges(pagesInput, total);
        if (parsed.error) {
          runtime.notify(parsed.error, "error");
          setBusy(false);
          return;
        }
        for (const [start, end] of parsed.ranges) for (let i = start; i <= end; i += 1) targets.push(i - 1);
      }
      for (const index of targets) {
        doc.getPages()[index].setRotation(degrees(angle));
      }
      setResult(await savePdf(doc));
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, angle, pages: targets.length });
    } catch (err) {
      runtime.notify(err instanceof Error ? err.message : "Rotation failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="PDF Rotate"
      description="Rotate pages by 90, 180 or 270 degrees."
      actions={
        <button type="button" className="btn-primary btn-sm" disabled={!current || busy} onClick={() => void rotate()}>
          {busy ? "Rotating…" : "Rotate PDF"}
        </button>
      }
    >
      <PdfDropzone files={files} onFiles={(f) => void add(f)} multiple={false} maxSizeMb={runtime.limits.max_file_mb} loading={loading} error={error} />
      {current ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">Rotation</span>
            <div className="flex gap-2">
              {([90, 180, 270] as const).map((value) => (
                <button key={value} type="button" onClick={() => setAngle(value)} className={clsx("badge border px-3 py-1.5 text-xs", angle === value ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300" : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300")}>
                  {value}°
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Pages</label>
            <input value={pagesInput} onChange={(e) => setPagesInput(e.target.value)} className="input font-mono" placeholder="all" />
            <p className="mt-1 text-xs text-surface-400">“all” or a range such as 1-3, 5.</p>
          </div>
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename="rotated.pdf" onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Page reorder -------------------------

interface ReorderPage {
  uid: string;
  index: number;
  thumbnail: string | null;
}

export const PdfPageReorder: ToolComponent = function PdfPageReorder(runtime) {
  const { files, error, loading, add, clear } = usePdfFile(false);
  const [pages, setPages] = useState<ReorderPage[]>([]);
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [thumbnailsLoading, setThumbnailsLoading] = useState(false);
  const [orderInput, setOrderInput] = useState("");
  const { server } = useProcessingMode(runtime);
  const current = files[0];

  useEffect(() => {
    let active = true;
    async function build() {
      if (!current || server) {
        setPages([]);
        return;
      }
      setThumbnailsLoading(true);
      const { bytes } = await loadPdfDocument(current.file);
      const total = Math.min(current.pages, 60);
      const thumbnails: ReorderPage[] = [];
      for (let i = 1; i <= total; i += 1) {
        try {
          const blob = await renderPdfPage(bytes, i, 0.28);
          thumbnails.push({ uid: crypto.randomUUID(), index: i - 1, thumbnail: URL.createObjectURL(blob) });
        } catch {
          thumbnails.push({ uid: crypto.randomUUID(), index: i - 1, thumbnail: null });
        }
      }
      if (active) {
        setPages(thumbnails);
        setThumbnailsLoading(false);
      }
    }
    void build();
    return () => {
      active = false;
    };
  }, [current]);

  async function apply() {
    if (!current) return;
    setBusy(true);
    try {
      if (server) {
        let order: number[] | undefined;
        const trimmed = orderInput.trim();
        if (trimmed) {
          const parsed = parseRanges(trimmed, current.pages);
          if (parsed.error) {
            runtime.notify(parsed.error, "error");
            setBusy(false);
            return;
          }
          order = [];
          for (const [start, end] of parsed.ranges) for (let i = start; i <= end; i += 1) order.push(i);
        }
        const produced = await runtime.processOnServer([current.file], order ? { order } : {});
        if (produced) setResult(produced.blob);
        return;
      }
      if (pages.length === 0) return;
      const { doc } = await loadPdfDocument(current.file);
      const output = await PDFDocument.create();
      const indices = pages.map((page) => page.index).filter((index) => index < doc.getPageCount());
      const copied = await output.copyPages(doc, indices);
      copied.forEach((page) => output.addPage(page));
      setResult(await savePdf(output));
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, pages: indices.length });
    } catch (err) {
      runtime.notify(err instanceof Error ? err.message : "Could not reorder pages", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="PDF Page Reorder"
      description="Arrange, remove or duplicate pages."
      actions={
        <button type="button" className="btn-primary btn-sm" disabled={(!server && pages.length === 0) || busy} onClick={() => void apply()}>
          {busy ? "Building…" : "Apply order"}
        </button>
      }
    >
      <PdfDropzone files={files} onFiles={(f) => void add(f)} multiple={false} maxSizeMb={runtime.limits.max_file_mb} loading={loading} error={error} />
      {server ? (
        <div className="mt-4 rounded-xl border border-surface-200 p-4 dark:border-surface-700">
          <label className="label">Page order</label>
          <textarea
            value={orderInput}
            onChange={(e) => setOrderInput(e.target.value)}
            className="input min-h-24 font-mono"
            placeholder={`1-${current?.pages ?? 10}, e.g. 2, 1, 3`}
          />
          <p className="mt-1 text-xs text-surface-400">
            Enter the page numbers in the order you want them, separated by commas. Leave blank to keep the original order.
          </p>
        </div>
      ) : null}
      {thumbnailsLoading ? <p className="mt-3 text-xs text-surface-400">Generating page previews…</p> : null}
      {pages.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {pages.map((page, position) => (
            <div key={page.uid} className="rounded-xl border border-surface-200 p-2 dark:border-surface-700">
              <div className="flex h-32 items-center justify-center overflow-hidden rounded-lg bg-surface-100 dark:bg-surface-800">
                {page.thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={page.thumbnail} alt={`Page ${page.index + 1}`} className="max-h-full max-w-full object-contain" />
                ) : (
                  <FileText className="h-6 w-6 text-surface-300" />
                )}
              </div>
              <p className="mt-1 text-center text-xs text-surface-500">Page {page.index + 1}</p>
              <div className="mt-1 flex justify-center gap-1">
                <button type="button" className="btn-ghost btn-sm !px-1.5 !py-1 text-[10px]" onClick={() => setPages((prev) => moveItem(prev, position, -1))} disabled={position === 0}>↑</button>
                <button type="button" className="btn-ghost btn-sm !px-1.5 !py-1 text-[10px]" onClick={() => setPages((prev) => moveItem(prev, position, 1))} disabled={position === pages.length - 1}>↓</button>
                <button type="button" className="btn-ghost btn-sm !px-1.5 !py-1 text-[10px]" onClick={() => setPages((prev) => [...prev, { ...prev[position], uid: crypto.randomUUID() }])} title="Duplicate">⧉</button>
                <button type="button" className="btn-ghost btn-sm !px-1.5 !py-1 text-[10px] text-red-500" onClick={() => setPages((prev) => prev.filter((_, i) => i !== position))} title="Remove">✕</button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename="reordered.pdf" onReset={() => { setResult(null); clear(); setPages([]); setOrderInput(""); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Images to PDF -------------------------

interface ImageItem {
  file: File;
  name: string;
  width: number;
  height: number;
  preview: string;
}

export const ImagesToPdf: ToolComponent = function ImagesToPdf(runtime) {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pageSize, setPageSize] = useState<"image" | "a4" | "letter">("image");
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const maxFiles = typeof runtime.tool.config?.max_files === "number" ? runtime.tool.config.max_files : 20;
  const { server } = useProcessingMode(runtime);

  async function add(files: File[]) {
    setError(null);
    setLoading(true);
    try {
      const loaded: ImageItem[] = [];
      for (const file of files.slice(0, maxFiles)) {
        try {
          const image = await loadImageFromFile(file);
          loaded.push({ file, name: file.name, width: image.naturalWidth, height: image.naturalHeight, preview: image.src });
        } catch {
          setError(`"${file.name}" is not a readable image.`);
          loaded.push({ file, name: file.name, width: 1, height: 1, preview: "" });
        }
      }
      setItems((prev) => [...prev, ...loaded].slice(0, maxFiles));
      setResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load an image.");
    } finally {
      setLoading(false);
    }
  }

  async function create() {
    if (items.length === 0) return;
    setBusy(true);
    try {
      if (server) {
        const produced = await runtime.processOnServer(items.map((item) => item.file), { pageSize });
        if (produced) setResult(produced.blob);
        return;
      }
      const doc = await PDFDocument.create();
      for (const item of items) {
        const canvas = document.createElement("canvas");
        canvas.width = item.width;
        canvas.height = item.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas is not supported.");
        const image = await loadImageFromFile(item.file);
        ctx.drawImage(image, 0, 0);
        const dataUrl = canvas.toDataURL("image/png");
        const embedded = await doc.embedPng(dataUrlToBytes(dataUrl));
        let pageWidth: number;
        let pageHeight: number;
        if (pageSize === "a4") {
          pageWidth = 595.28;
          pageHeight = 841.89;
          if (item.width / item.height > pageWidth / pageHeight) {
            const h = pageWidth / (item.width / item.height);
            const page = doc.addPage([pageWidth, pageHeight]);
            page.drawImage(embedded, { x: 0, y: (pageHeight - h) / 2, width: pageWidth, height: h });
            continue;
          }
          const w = pageHeight * (item.width / item.height);
          const page = doc.addPage([pageWidth, pageHeight]);
          page.drawImage(embedded, { x: (pageWidth - w) / 2, y: 0, width: w, height: pageHeight });
          continue;
        }
        if (pageSize === "letter") {
          pageWidth = 612;
          pageHeight = 792;
          if (item.width / item.height > pageWidth / pageHeight) {
            const h = pageWidth / (item.width / item.height);
            const page = doc.addPage([pageWidth, pageHeight]);
            page.drawImage(embedded, { x: 0, y: (pageHeight - h) / 2, width: pageWidth, height: h });
            continue;
          }
          const w = pageHeight * (item.width / item.height);
          const page = doc.addPage([pageWidth, pageHeight]);
          page.drawImage(embedded, { x: (pageWidth - w) / 2, y: 0, width: w, height: pageHeight });
          continue;
        }
        const page = doc.addPage([item.width, item.height]);
        page.drawImage(embedded, { x: 0, y: 0, width: item.width, height: item.height });
      }
      setResult(await savePdf(doc));
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, images: items.length });
    } catch (err) {
      runtime.notify(err instanceof Error ? err.message : "Could not create PDF", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="Images to PDF"
      description="Convert JPG, PNG or WebP images into one PDF."
      actions={
        <>
          <select value={pageSize} onChange={(e) => setPageSize(e.target.value as typeof pageSize)} className="input !w-auto" aria-label="Page size">
            <option value="image">Image size</option>
            <option value="a4">A4</option>
            <option value="letter">Letter</option>
          </select>
          <button type="button" className="btn-primary btn-sm" disabled={items.length === 0 || busy} onClick={() => void create()}>
            {busy ? "Creating…" : "Create PDF"}
          </button>
        </>
      }
    >
      <Dropzone accept="image/png,image/jpeg,image/webp" multiple maxFiles={maxFiles} maxSizeMb={runtime.limits.max_file_mb} files={items.map((i) => i.file)} onChange={(f) => void add(f)} label="Drop images or click to browse" hint={`JPG, PNG or WebP · up to ${maxFiles} images`} disabled={loading} />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {items.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item, index) => (
            <div key={`${item.name}-${index}`} className="rounded-xl border border-surface-200 p-2 dark:border-surface-700">
              <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg bg-surface-100 dark:bg-surface-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.preview} alt={item.name} className="max-h-full max-w-full object-contain" />
              </div>
              <p className="mt-1 truncate text-center text-xs text-surface-500">{item.name}</p>
              <div className="mt-1 flex justify-center gap-1">
                <button type="button" className="btn-ghost btn-sm !px-1.5 !py-1 text-[10px]" onClick={() => setItems((prev) => moveItem(prev, index, -1))} disabled={index === 0}>↑</button>
                <button type="button" className="btn-ghost btn-sm !px-1.5 !py-1 text-[10px]" onClick={() => setItems((prev) => moveItem(prev, index, 1))} disabled={index === items.length - 1}>↓</button>
                <button type="button" className="btn-ghost btn-sm !px-1.5 !py-1 text-[10px] text-red-500" onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}>✕</button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename="images-to-pdf.pdf" onReset={() => { setResult(null); setItems([]); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- PDF to images -------------------------

export const PdfToImages: ToolComponent = function PdfToImages(runtime) {
  const { files, error, loading, add, clear } = usePdfFile(false);
  const [mode, setMode] = useState<"all" | "ranges">("all");
  const [rangesInput, setRangesInput] = useState("1-2");
  const [zoom, setZoom] = useState(1.5);
  const [previews, setPreviews] = useState<{ page: number; url: string }[]>([]);
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const current = files[0];

  useEffect(() => {
    let active = true;
    async function build() {
      if (!current) {
        setPreviews([]);
        return;
      }
      const { bytes } = await loadPdfDocument(current.file);
      const count = Math.min(current.pages, 8);
      const urls: { page: number; url: string }[] = [];
      for (let i = 1; i <= count; i += 1) {
        try {
          const blob = await renderPdfPage(bytes, i, 0.5);
          urls.push({ page: i, url: URL.createObjectURL(blob) });
        } catch {
          /* skip */
        }
      }
      if (active) setPreviews(urls);
    }
    void build();
    return () => {
      active = false;
    };
  }, [current]);

  async function convert() {
    if (!current) return;
    setBusy(true);
    try {
      const { bytes } = await loadPdfDocument(current.file);
      const total = current.pages;
      let pages: number[];
      if (mode === "all") {
        pages = Array.from({ length: total }, (_, i) => i + 1);
      } else {
        const parsed = parseRanges(rangesInput, total);
        if (parsed.error) {
          runtime.notify(parsed.error, "error");
          setBusy(false);
          return;
        }
        pages = [];
        for (const [start, end] of parsed.ranges) for (let i = start; i <= end; i += 1) pages.push(i);
      }
      const zip = new JSZip();
      for (const page of pages) {
        const blob = await renderPdfPage(bytes, page, zoom);
        const data = new Uint8Array(await blob.arrayBuffer());
        zip.file(`page-${String(page).padStart(3, "0")}.png`, data);
      }
      setResult(await zip.generateAsync({ type: "blob", compression: "DEFLATE" }));
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, pages: pages.length, zoom });
    } catch (err) {
      runtime.notify(err instanceof Error ? err.message : "Conversion failed", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="PDF to Images"
      description="Render each PDF page as a PNG image."
      actions={
        <button type="button" className="btn-primary btn-sm" disabled={!current || busy} onClick={() => void convert()}>
          {busy ? "Converting…" : "Convert to images"}
        </button>
      }
    >
      <PdfDropzone files={files} onFiles={(f) => void add(f)} multiple={false} maxSizeMb={runtime.limits.max_file_mb} loading={loading} error={error} />
      {current ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <span className="label">Pages</span>
            <div className="flex gap-1 rounded-lg border border-surface-200 p-1 dark:border-surface-700">
              {([["all", "All pages"], ["ranges", "Range"]] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setMode(id)} className={clsx("rounded-md px-3 py-1.5 text-xs font-medium", mode === id ? "bg-brand-600 text-white" : "text-surface-600 dark:text-surface-300")}>
                  {label}
                </button>
              ))}
            </div>
            {mode === "ranges" ? (
              <input value={rangesInput} onChange={(e) => setRangesInput(e.target.value)} className="input mt-2 font-mono" placeholder="1-3, 5" />
            ) : null}
          </div>
          <label className="text-sm">
            <span className="label">Quality · {zoom.toFixed(1)}x</span>
            <input type="range" min={0.5} max={3} step={0.25} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-brand-600" />
          </label>
        </div>
      ) : null}
      {previews.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {previews.map((preview) => (
            <div key={preview.page} className="overflow-hidden rounded-lg border border-surface-200 dark:border-surface-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview.url} alt={`Page ${preview.page}`} className="max-h-40 w-full object-contain bg-white" />
              <p className="bg-surface-50 py-1 text-center text-xs text-surface-500 dark:bg-surface-900">Page {preview.page}</p>
            </div>
          ))}
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename="pdf-to-images.zip" onReset={() => { setResult(null); clear(); setPreviews([]); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};


