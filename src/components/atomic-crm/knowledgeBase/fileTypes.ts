import {
  AudioLines,
  File as FileIcon,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileType,
  FileVideo,
  Presentation,
  type LucideIcon,
} from "lucide-react";

export const KNOWLEDGE_BASE_BUCKET = "knowledge-base";

// The storage serves each file with the content type it was uploaded with, so
// only types that cannot run scripts are allowed. Any other file is stored as
// application/octet-stream, which browsers download. Keep in sync with the
// bucket's allowed_mime_types (supabase/schemas/07_storage.sql).
export const KNOWLEDGE_BASE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/octet-stream",
];

export const getStoredMimeType = (type: string): string => {
  const mimeType = type.split(";")[0].trim().toLowerCase();
  return KNOWLEDGE_BASE_MIME_TYPES.includes(mimeType)
    ? mimeType
    : "application/octet-stream";
};

export const fileCategories = [
  "video",
  "image",
  "pdf",
  "spreadsheet",
  "presentation",
  "document",
  "audio",
  "other",
] as const;

export type FileCategory = (typeof fileCategories)[number];

export const categoryIcons: Record<FileCategory, LucideIcon> = {
  video: FileVideo,
  image: FileImage,
  pdf: FileType,
  spreadsheet: FileSpreadsheet,
  presentation: Presentation,
  document: FileText,
  audio: AudioLines,
  other: FileIcon,
};

const categoryByExtension: Record<string, FileCategory> = {
  pdf: "pdf",
  xls: "spreadsheet",
  xlsx: "spreadsheet",
  xlsm: "spreadsheet",
  csv: "spreadsheet",
  tsv: "spreadsheet",
  ods: "spreadsheet",
  numbers: "spreadsheet",
  ppt: "presentation",
  pptx: "presentation",
  odp: "presentation",
  key: "presentation",
  doc: "document",
  docx: "document",
  odt: "document",
  rtf: "document",
  txt: "document",
  md: "document",
  pages: "document",
};

export const getFileExtension = (name: string): string =>
  /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? "";

/**
 * The extension comes first: browsers report no type for some files, and
 * Windows reports CSV files as Excel ones.
 */
export const getFileCategory = ({
  name,
  type,
}: Pick<File, "name" | "type">): FileCategory => {
  const category = categoryByExtension[getFileExtension(name)];
  if (category) return category;
  if (type === "application/pdf") return "pdf";
  const family = type.split("/")[0];
  if (family === "video" || family === "image" || family === "audio") {
    return family;
  }
  return family === "text" ? "document" : "other";
};

export type PreviewKind = "image" | "video" | "audio" | "frame";

/** How to display a stored file in the page, or null when it must be downloaded. */
export const getPreviewKind = (mimeType: string): PreviewKind | null => {
  if (mimeType === "application/pdf" || mimeType === "text/plain") {
    return "frame";
  }
  const family = mimeType.split("/")[0];
  return family === "image" || family === "video" || family === "audio"
    ? family
    : null;
};

export const formatFileSize = (bytes: number, locale = "en"): string => {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: units[unit],
    unitDisplay: unit === 0 ? "long" : "short",
    maximumFractionDigits: unit > 1 && value < 10 ? 1 : 0,
  }).format(value);
};
