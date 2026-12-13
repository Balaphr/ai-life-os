import type { ToolComponent } from "./shared";
import {
  CaseConverter,
  RemoveDuplicateLines,
  SlugGenerator,
  SortTextLines,
  TextDiff,
  WordCounter,
} from "./text-tools";
import {
  Base64Tool,
  JsonFormatter,
  ShaHash,
  TimestampConverter,
  UrlTool,
  UuidGenerator,
} from "./dev-tools";
import { ImageCompressor, ImageCropper, ImageFormatConverter, ImageResizer, ImageRotator } from "./image-tools";
import {
  ImagesToPdf,
  PdfMerge,
  PdfPageReorder,
  PdfRotate,
  PdfSplit,
  PdfToImages,
} from "./pdf-tools";
import { PercentageCalculator, UnitConverter } from "./calc-tools";

export const TOOL_COMPONENTS: Record<string, ToolComponent> = {
  "pdf-merge": PdfMerge,
  "pdf-split": PdfSplit,
  "pdf-rotate": PdfRotate,
  "pdf-page-reorder": PdfPageReorder,
  "images-to-pdf": ImagesToPdf,
  "pdf-to-images": PdfToImages,
  "image-resizer": ImageResizer,
  "image-compressor": ImageCompressor,
  "image-cropper": ImageCropper,
  "image-format-converter": ImageFormatConverter,
  "image-rotator": ImageRotator,
  "word-counter": WordCounter,
  "case-converter": CaseConverter,
  "remove-duplicate-lines": RemoveDuplicateLines,
  "sort-text-lines": SortTextLines,
  "text-diff": TextDiff,
  "slug-generator": SlugGenerator,
  "json-formatter": JsonFormatter,
  "base64-encoder-decoder": Base64Tool,
  "url-encoder-decoder": UrlTool,
  "uuid-generator": UuidGenerator,
  "sha-hash-generator": ShaHash,
  "unix-timestamp-converter": TimestampConverter,
  "percentage-calculator": PercentageCalculator,
  "unit-converter": UnitConverter,
};

export function getToolComponent(slug: string): ToolComponent {
  return TOOL_COMPONENTS[slug] || WordCounter;
}
