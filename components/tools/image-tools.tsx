"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { Crop, Minimize2, RefreshCw, RotateCcw, Scaling } from "lucide-react";
import { Dropzone, OutputResult, ToolSection } from "./shared";
import type { ToolComponent } from "./shared";
import {
  canvasToBlob,
  clamp,
  downloadBlob,
  extForFormat,
  formatBytes,
  loadImageFromFile,
  mimeForFormat,
} from "@/lib/client-utils";

interface ImageState {
  file: File | null;
  image: HTMLImageElement | null;
  error: string | null;
  select: (file: File) => void;
  clear: () => void;
}

function useImage(): ImageState {
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const select = useCallback((selected: File) => {
    setError(null);
    setFile(selected);
    loadImageFromFile(selected)
      .then(setImage)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load image"));
  }, []);

  const clear = useCallback(() => {
    setFile(null);
    setImage(null);
    setError(null);
  }, []);

  return { file, image, error, select, clear };
}

function FormatSelect({
  value,
  onChange,
  options = ["jpg", "png", "webp"],
}: {
  value: string;
  onChange: (value: string) => void;
  options?: string[];
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="input !w-auto" aria-label="Output format">
      {options.map((option) => (
        <option key={option} value={option}>{option.toUpperCase()}</option>
      ))}
    </select>
  );
}

function QualitySlider({ value, onChange, disabled }: { value: number; onChange: (value: number) => void; disabled?: boolean }) {
  return (
    <label className={clsx("text-sm", disabled && "opacity-50")}>
      <span className="label">Quality · {value}%</span>
      <input
        type="range"
        min={10}
        max={100}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brand-600"
      />
    </label>
  );
}

// ------------------------- Resizer -------------------------

export const ImageResizer: ToolComponent = function ImageResizer(runtime) {
  const { file, image, error, select, clear } = useImage();
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [lock, setLock] = useState(true);
  const [format, setFormat] = useState("jpg");
  const [quality, setQuality] = useState(85);
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  const aspect = useMemo(() => (image && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1), [image]);

  useEffect(() => {
    if (image) {
      setWidth(image.naturalWidth);
      setHeight(image.naturalHeight);
      setResult(null);
    }
  }, [image]);

  function updateWidth(next: number) {
    setWidth(next);
    if (lock && aspect) setHeight(Math.max(1, Math.round(next / aspect)));
  }

  function updateHeight(next: number) {
    setHeight(next);
    if (lock && aspect) setWidth(Math.max(1, Math.round(next * aspect)));
  }

  async function resize() {
    if (!image || !width || !height) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not supported in this browser.");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, 0, 0, width, height);
      const mime = mimeForFormat(format);
      const blob = await canvasToBlob(canvas, mime, quality / 100);
      setResult(blob);
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, format, width, height });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="Image Resizer"
      description="Resize to exact pixel dimensions."
      actions={
        <>
          <FormatSelect value={format} onChange={setFormat} />
          <button type="button" className="btn-primary btn-sm" disabled={!image || busy} onClick={() => void resize()}>
            {busy ? "Resizing…" : "Resize"}
          </button>
        </>
      }
    >
      <Dropzone accept="image/png,image/jpeg,image/webp" maxSizeMb={runtime.limits.max_file_mb} files={file ? [file] : []} onChange={(files) => files[0] && select(files[0])} label="Drop an image or click to browse" hint={`JPG, PNG or WebP · up to ${runtime.limits.max_file_mb} MB`} />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {image ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="overflow-hidden rounded-xl border border-surface-200 bg-surface-50 dark:border-surface-700 dark:bg-surface-900/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.src} alt="Original" className="max-h-[420px] w-full object-contain" />
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label className="flex-1 text-sm">
                <span className="label">Width (px)</span>
                <input type="number" min={1} max={20000} value={width || ""} onChange={(e) => updateWidth(Number(e.target.value))} className="input" />
              </label>
              <label className="flex-1 text-sm">
                <span className="label">Height (px)</span>
                <input type="number" min={1} max={20000} value={height || ""} onChange={(e) => updateHeight(Number(e.target.value))} className="input" />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={lock} onChange={(e) => setLock(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" />
              Lock aspect ratio
            </label>
            <QualitySlider value={quality} onChange={setQuality} disabled={format === "png"} />
            <p className="text-xs text-surface-400">Original: {image.naturalWidth} × {image.naturalHeight} · {file ? formatBytes(file.size) : ""}</p>
          </div>
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename={`resized-${width}x${height}.${extForFormat(format)}`} onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Compressor -------------------------

export const ImageCompressor: ToolComponent = function ImageCompressor(runtime) {
  const { file, image, error, select, clear } = useImage();
  const [quality, setQuality] = useState(75);
  const [format, setFormat] = useState("jpg");
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (image) setResult(null);
  }, [image]);

  async function compress() {
    if (!image) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not supported.");
      ctx.drawImage(image, 0, 0);
      const mime = mimeForFormat(format);
      const blob = await canvasToBlob(canvas, mime, quality / 100);
      setResult(blob);
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, quality, format });
    } finally {
      setBusy(false);
    }
  }

  const savings = useMemo(() => {
    if (!result || !file) return null;
    const reduction = Math.max(0, Math.round((1 - result.size / file.size) * 100));
    return { reduction, original: file.size, compressed: result.size };
  }, [result, file]);

  return (
    <ToolSection
      title="Image Compressor"
      description="Reduce file size while keeping quality."
      actions={
        <>
          <FormatSelect value={format} onChange={setFormat} />
          <button type="button" className="btn-primary btn-sm" disabled={!image || busy} onClick={() => void compress()}>
            {busy ? "Compressing…" : "Compress"}
          </button>
        </>
      }
    >
      <Dropzone accept="image/png,image/jpeg,image/webp" maxSizeMb={runtime.limits.max_file_mb} files={file ? [file] : []} onChange={(files) => files[0] && select(files[0])} label="Drop an image or click to browse" hint="JPG, PNG or WebP" />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {image ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="overflow-hidden rounded-xl border border-surface-200 bg-surface-50 dark:border-surface-700 dark:bg-surface-900/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.src} alt="Original" className="max-h-[420px] w-full object-contain" />
          </div>
          <div className="space-y-3">
            <QualitySlider value={quality} onChange={setQuality} disabled={format === "png"} />
            {file ? <p className="text-xs text-surface-400">Original size: {formatBytes(file.size)}</p> : null}
            {savings ? (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">
                {formatBytes(savings.original)} → {formatBytes(savings.compressed)} ({savings.reduction}% smaller)
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename={`compressed.${extForFormat(format)}`} onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Cropper -------------------------

interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const ImageCropper: ToolComponent = function ImageCropper(runtime) {
  const { file, image, error, select, clear } = useImage();
  const [crop, setCrop] = useState<CropBox | null>(null);
  const [dragging, setDragging] = useState(false);
  const [result, setResult] = useState<Blob | null>(null);
  const [format, setFormat] = useState("png");
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (image) {
      setCrop({ x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight });
      setResult(null);
    }
  }, [image]);

  const display = useCallback(() => {
    const element = imgRef.current;
    if (!element || !image) return { scale: 1, left: 0, top: 0 };
    return { scale: element.clientWidth / image.naturalWidth, left: element.getBoundingClientRect().left, top: element.getBoundingClientRect().top };
  }, [image]);

  function pointToNatural(event: React.PointerEvent) {
    if (!image || !crop) return null;
    const element = imgRef.current;
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    const x = clamp(event.clientX - rect.left, 0, rect.width);
    const y = clamp(event.clientY - rect.top, 0, rect.height);
    return { x: Math.round((x / rect.width) * image.naturalWidth), y: Math.round((y / rect.height) * image.naturalHeight) };
  }

  function onPointerDown(event: React.PointerEvent) {
    if (!image) return;
    const point = pointToNatural(event);
    if (!point) return;
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    setDragging(true);
    setCrop({ x: point.x, y: point.y, width: 1, height: 1 });
  }

  function onPointerMove(event: React.PointerEvent) {
    if (!dragging || !crop || !image) return;
    const point = pointToNatural(event);
    if (!point) return;
    setCrop({
      x: Math.min(crop.x, point.x),
      y: Math.min(crop.y, point.y),
      width: Math.abs(point.x - crop.x),
      height: Math.abs(point.y - crop.y),
    });
  }

  function onPointerUp() {
    setDragging(false);
  }

  function applyRatio(ratio: number | null) {
    if (!image || !crop) return;
    if (!ratio) {
      setCrop({ x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight });
      return;
    }
    const maxWidth = image.naturalWidth;
    const maxHeight = image.naturalHeight;
    let width = crop.width || maxWidth;
    let height = Math.round(width / ratio);
    if (height > maxHeight) {
      height = maxHeight;
      width = Math.round(height * ratio);
    }
    if (width > maxWidth) width = maxWidth;
    const x = clamp(crop.x, 0, maxWidth - width);
    const y = clamp(crop.y, 0, maxHeight - height);
    setCrop({ x, y, width, height });
  }

  async function cropImage() {
    if (!image || !crop || crop.width < 1 || crop.height < 1) return;
    const canvas = document.createElement("canvas");
    canvas.width = crop.width;
    canvas.height = crop.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not supported.");
    ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
    const blob = await canvasToBlob(canvas, mimeForFormat(format), 0.92);
    setResult(blob);
    await runtime.logAction("process", 1, { tool: runtime.tool.slug, crop });
  }

  const overlayStyle = useMemo(() => {
    if (!image || !crop) return {};
    return {
      left: `${(crop.x / image.naturalWidth) * 100}%`,
      top: `${(crop.y / image.naturalHeight) * 100}%`,
      width: `${(crop.width / image.naturalWidth) * 100}%`,
      height: `${(crop.height / image.naturalHeight) * 100}%`,
    };
  }, [crop, image]);

  return (
    <ToolSection
      title="Image Cropper"
      description="Drag a selection over the image to crop it."
      actions={
        <>
          <FormatSelect value={format} onChange={setFormat} options={["png", "jpg", "webp"]} />
          <button type="button" className="btn-primary btn-sm" disabled={!image || !crop || crop.width < 1} onClick={() => void cropImage()}>
            Crop
          </button>
        </>
      }
    >
      <Dropzone accept="image/png,image/jpeg,image/webp" maxSizeMb={runtime.limits.max_file_mb} files={file ? [file] : []} onChange={(files) => files[0] && select(files[0])} label="Drop an image or click to browse" hint="Drag on the image to select an area" />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {image && crop ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="relative flex justify-center overflow-hidden rounded-xl border border-surface-200 bg-surface-50 dark:border-surface-700 dark:bg-surface-900/50">
            <div className="relative w-fit max-w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={image.src}
                alt="Crop preview"
                className="max-h-[440px] max-w-full select-none object-contain"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                style={{ touchAction: "none" }}
                draggable={false}
              />
              <div className="pointer-events-none absolute border-2 border-brand-500 bg-brand-500/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" style={overlayStyle} />
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2">
              {([
                ["x", "X", crop.x, (v: number) => setCrop({ ...crop, x: v })],
                ["y", "Y", crop.y, (v: number) => setCrop({ ...crop, y: v })],
                ["width", "Width", crop.width, (v: number) => setCrop({ ...crop, width: Math.max(1, v) })],
                ["height", "Height", crop.height, (v: number) => setCrop({ ...crop, height: Math.max(1, v) })],
              ] as const).map(([key, label, value, setter]) => (
                <label key={key} className="text-xs">
                  <span className="label">{label}</span>
                  <input type="number" min={0} value={value} onChange={(e) => setter(Number(e.target.value))} className="input" />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {([["Free", null], ["1:1", 1], ["4:3", 4 / 3], ["16:9", 16 / 9], ["3:2", 3 / 2]] as const).map(([label, ratio]) => (
                <button key={label as string} type="button" onClick={() => applyRatio(ratio as number | null)} className="badge border border-surface-200 px-2.5 py-1 text-xs text-surface-600 dark:border-surface-700 dark:text-surface-300">
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className="btn-secondary btn-sm" onClick={() => image && setCrop({ x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight })}>
              Select all
            </button>
          </div>
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename={`cropped.${extForFormat(format)}`} onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Format converter -------------------------

export const ImageFormatConverter: ToolComponent = function ImageFormatConverter(runtime) {
  const { file, image, error, select, clear } = useImage();
  const [format, setFormat] = useState("webp");
  const [quality, setQuality] = useState(85);
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (image) setResult(null);
  }, [image]);

  async function convert() {
    if (!image) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not supported.");
      if (format === "jpg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(image, 0, 0);
      const blob = await canvasToBlob(canvas, mimeForFormat(format), quality / 100);
      setResult(blob);
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, format });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="Image Format Converter"
      description="Convert between JPG, PNG and WebP."
      actions={
        <>
          <FormatSelect value={format} onChange={setFormat} />
          <button type="button" className="btn-primary btn-sm" disabled={!image || busy} onClick={() => void convert()}>
            {busy ? "Converting…" : "Convert"}
          </button>
        </>
      }
    >
      <Dropzone accept="image/png,image/jpeg,image/webp" maxSizeMb={runtime.limits.max_file_mb} files={file ? [file] : []} onChange={(files) => files[0] && select(files[0])} label="Drop an image or click to browse" hint="JPG, PNG or WebP" />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {image ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="overflow-hidden rounded-xl border border-surface-200 bg-surface-50 dark:border-surface-700 dark:bg-surface-900/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.src} alt="Original" className="max-h-[420px] w-full object-contain" />
          </div>
          <div className="space-y-3">
            <QualitySlider value={quality} onChange={setQuality} disabled={format === "png"} />
            <p className="text-xs text-surface-400">
              {image.naturalWidth} × {image.naturalHeight} · {file ? formatBytes(file.size) : ""}
            </p>
          </div>
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename={`converted.${extForFormat(format)}`} onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

// ------------------------- Rotator -------------------------

export const ImageRotator: ToolComponent = function ImageRotator(runtime) {
  const { file, image, error, select, clear } = useImage();
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [format, setFormat] = useState("png");
  const [result, setResult] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (image) setResult(null);
  }, [image]);

  async function rotate() {
    if (!image) return;
    setBusy(true);
    try {
      const radians = (rotation * Math.PI) / 180;
      const swapped = rotation % 180 !== 0;
      const baseWidth = image.naturalWidth;
      const baseHeight = image.naturalHeight;
      const canvas = document.createElement("canvas");
      canvas.width = swapped ? baseHeight : baseWidth;
      canvas.height = swapped ? baseWidth : baseHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas is not supported.");
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(radians);
      ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      ctx.drawImage(image, -baseWidth / 2, -baseHeight / 2);
      const blob = await canvasToBlob(canvas, mimeForFormat(format), 0.92);
      setResult(blob);
      await runtime.logAction("process", 1, { tool: runtime.tool.slug, rotation, flipH, flipV });
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolSection
      title="Image Rotator"
      description="Rotate by 90° increments or flip the image."
      actions={
        <>
          <FormatSelect value={format} onChange={setFormat} options={["png", "jpg", "webp"]} />
          <button type="button" className="btn-primary btn-sm" disabled={!image || busy} onClick={() => void rotate()}>
            {busy ? "Applying…" : "Apply"}
          </button>
        </>
      }
    >
      <Dropzone accept="image/png,image/jpeg,image/webp" maxSizeMb={runtime.limits.max_file_mb} files={file ? [file] : []} onChange={(files) => files[0] && select(files[0])} label="Drop an image or click to browse" hint="JPG, PNG or WebP" />
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {image ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_280px]">
          <div className="flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-surface-200 bg-surface-50 p-4 dark:border-surface-700 dark:bg-surface-900/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt="Preview"
              className="max-h-[380px] max-w-full object-contain"
              style={{ transform: `rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})` }}
            />
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap gap-2">
              {([0, 90, 180, 270] as const).map((angle) => (
                <button
                  key={angle}
                  type="button"
                  onClick={() => setRotation(angle)}
                  className={clsx("badge border px-3 py-1.5 text-xs", rotation === angle ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300" : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300")}
                >
                  {angle}°
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={flipH} onChange={(e) => setFlipH(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" />
              Flip horizontally
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={flipV} onChange={(e) => setFlipV(e.target.checked)} className="h-4 w-4 rounded border-surface-300 text-brand-600" />
              Flip vertically
            </label>
          </div>
        </div>
      ) : null}
      {result ? (
        <div className="mt-5">
          <OutputResult blob={result} filename={`rotated.${extForFormat(format)}`} onReset={() => { setResult(null); clear(); }} />
        </div>
      ) : null}
    </ToolSection>
  );
};

export { downloadBlob, Scaling, Crop, Minimize2, RefreshCw, RotateCcw };
