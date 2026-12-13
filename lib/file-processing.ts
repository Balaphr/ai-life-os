import { PDFDocument, degrees } from "pdf-lib";
import { SUPPORTED_SERVER_TOOLS, isServerProcessable } from "@/lib/server-tools";

export { SUPPORTED_SERVER_TOOLS, isServerProcessable };

export interface ProcessInput {
  toolSlug: string;
  files: { name: string; bytes: Uint8Array; type: string }[];
  options: Record<string, unknown>;
}

export interface ProcessOutput {
  bytes: Uint8Array;
  filename: string;
  mimeType: string;
}

function parseRanges(input: string, max: number): { ranges: [number, number][]; error: string | null } {
  const parts = String(input)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return { ranges: [], error: "Enter at least one page or range." };
  const ranges: [number, number][] = [];
  for (const part of parts) {
    const match = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) return { ranges: [], error: `"${part}" is not a valid page or range.` };
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < start) return { ranges: [], error: `Range "${part}" is invalid.` };
    if (end > max) return { ranges: [], error: `Page ${end} is beyond the document (${max} pages).` };
    ranges.push([start, end]);
  }
  return { ranges, error: null };
}

async function processPdfMerge(files: ProcessInput["files"], options: Record<string, unknown>): Promise<ProcessOutput> {
  if (files.length < 2) throw new Error("Please provide at least two PDF files to merge.");
  const docs = await Promise.all(files.map((file) => PDFDocument.load(file.bytes, { ignoreEncryption: true })));
  const output = await PDFDocument.create();
  let order = files.map((_, index) => index);
  if (Array.isArray(options.order)) {
    const mapped = options.order
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value >= 0 && value < files.length);
    if (mapped.length === files.length) order = mapped;
  }
  for (const index of order) {
    const pages = await output.copyPages(docs[index], docs[index].getPageIndices());
    pages.forEach((page) => output.addPage(page));
  }
  return { bytes: await output.save(), filename: "merged.pdf", mimeType: "application/pdf" };
}

async function processPdfSplit(files: ProcessInput["files"], options: Record<string, unknown>): Promise<ProcessOutput> {
  const doc = await PDFDocument.load(files[0].bytes, { ignoreEncryption: true });
  const total = doc.getPageCount();
  const mode = options.mode === "ranges" ? "ranges" : "every";
  let ranges: [number, number][];
  if (mode === "every") {
    ranges = Array.from({ length: total }, (_, index) => [index + 1, index + 1] as [number, number]);
  } else {
    const parsed = parseRanges(String(options.ranges || ""), total);
    if (parsed.error) throw new Error(parsed.error);
    ranges = parsed.ranges;
  }
  const output = await PDFDocument.create();
  const indices: number[] = [];
  for (const [start, end] of ranges) for (let i = start; i <= end; i += 1) indices.push(i - 1);
  const pages = await output.copyPages(doc, indices);
  pages.forEach((page) => output.addPage(page));
  const label = ranges.length === 1 ? `pages-${ranges[0][0]}-${ranges[0][1]}` : `pages-${ranges.length}-ranges`;
  return { bytes: await output.save(), filename: `${label}.pdf`, mimeType: "application/pdf" };
}

async function processPdfRotate(files: ProcessInput["files"], options: Record<string, unknown>): Promise<ProcessOutput> {
  const doc = await PDFDocument.load(files[0].bytes, { ignoreEncryption: true });
  const total = doc.getPageCount();
  const angle = [90, 180, 270].includes(Number(options.angle)) ? Number(options.angle) : 90;
  const pagesOption = String(options.pages || "all").trim().toLowerCase();
  let targets: number[] = [];
  if (pagesOption === "all" || pagesOption === "") {
    targets = doc.getPageIndices();
  } else {
    const parsed = parseRanges(pagesOption, total);
    if (parsed.error) throw new Error(parsed.error);
    for (const [start, end] of parsed.ranges) for (let i = start; i <= end; i += 1) targets.push(i - 1);
  }
  for (const index of targets) doc.getPages()[index].setRotation(degrees(angle));
  return { bytes: await doc.save(), filename: "rotated.pdf", mimeType: "application/pdf" };
}

async function processPdfReorder(files: ProcessInput["files"], options: Record<string, unknown>): Promise<ProcessOutput> {
  const doc = await PDFDocument.load(files[0].bytes, { ignoreEncryption: true });
  const total = doc.getPageCount();
  const order = Array.isArray(options.order)
    ? options.order.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value >= 1 && value <= total)
    : [];
  if (order.length === 0) throw new Error("Please provide a valid page order.");
  const unique = Array.from(new Set(order));
  const output = await PDFDocument.create();
  const copied = await output.copyPages(doc, unique.map((index) => index - 1));
  copied.forEach((page) => output.addPage(page));
  return { bytes: await output.save(), filename: "reordered.pdf", mimeType: "application/pdf" };
}

async function processImagesToPdf(files: ProcessInput["files"], options: Record<string, unknown>): Promise<ProcessOutput> {
  const doc = await PDFDocument.create();
  const pageSize = options.pageSize === "a4" || options.pageSize === "letter" ? options.pageSize : "image";
  for (const file of files) {
    let image;
    try {
      image = file.type.includes("png") || file.name.toLowerCase().endsWith(".png") ? await doc.embedPng(file.bytes) : await doc.embedJpg(file.bytes);
    } catch {
      throw new Error(`"${file.name}" is not a supported image. Use JPG or PNG.`);
    }
    const width = image.width;
    const height = image.height;
    if (pageSize === "image") {
      const page = doc.addPage([width, height]);
      page.drawImage(image, { x: 0, y: 0, width, height });
      continue;
    }
    const pageWidth = pageSize === "a4" ? 595.28 : 612;
    const pageHeight = pageSize === "a4" ? 841.89 : 792;
    const page = doc.addPage([pageWidth, pageHeight]);
    if (width / height > pageWidth / pageHeight) {
      const fittedHeight = pageWidth / (width / height);
      page.drawImage(image, { x: 0, y: (pageHeight - fittedHeight) / 2, width: pageWidth, height: fittedHeight });
    } else {
      const fittedWidth = pageHeight * (width / height);
      page.drawImage(image, { x: (pageWidth - fittedWidth) / 2, y: 0, width: fittedWidth, height: pageHeight });
    }
  }
  return { bytes: await doc.save(), filename: "images-to-pdf.pdf", mimeType: "application/pdf" };
}

export async function processFiles(input: ProcessInput): Promise<ProcessOutput> {
  switch (input.toolSlug) {
    case "pdf-merge":
      return processPdfMerge(input.files, input.options);
    case "pdf-split":
      return processPdfSplit(input.files, input.options);
    case "pdf-rotate":
      return processPdfRotate(input.files, input.options);
    case "pdf-page-reorder":
      return processPdfReorder(input.files, input.options);
    case "images-to-pdf":
      return processImagesToPdf(input.files, input.options);
    default:
      throw new Error("This tool does not support server-side processing.");
  }
}
