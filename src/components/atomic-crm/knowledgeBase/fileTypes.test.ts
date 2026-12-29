import { describe, expect, it } from "vitest";

import {
  formatFileSize,
  getFileCategory,
  getPreviewKind,
  getStoredMimeType,
} from "./fileTypes";

describe("getFileCategory", () => {
  it.each([
    ["promo.mp4", "video/mp4", "video"],
    ["flyer.PDF", "application/pdf", "pdf"],
    // Windows reports CSV files as Excel ones
    ["leads.csv", "application/vnd.ms-excel", "spreadsheet"],
    ["budget.xlsx", "", "spreadsheet"],
    ["pitch.pptx", "", "presentation"],
    ["letter.docx", "", "document"],
    ["logo.svg", "image/svg+xml", "image"],
    ["assets.zip", "application/zip", "other"],
    ["README", "", "other"],
  ])("classifies %s as %s", (name, type, category) => {
    expect(getFileCategory({ name, type })).toBe(category);
  });
});

describe("getStoredMimeType", () => {
  it("keeps the types a browser can safely display", () => {
    expect(getStoredMimeType("video/mp4")).toBe("video/mp4");
    expect(getStoredMimeType("text/plain; charset=utf-8")).toBe("text/plain");
  });

  it.each(["text/html", "image/svg+xml", ""])(
    "stores %s as a plain download",
    (type) => {
      const stored = getStoredMimeType(type);
      expect(stored).toBe("application/octet-stream");
      expect(getPreviewKind(stored)).toBeNull();
    },
  );
});

describe("formatFileSize", () => {
  it.each([
    [512, "512 bytes"],
    [2048, "2 kB"],
    [1.5 * 1024 ** 2, "1.5 MB"],
    [3 * 1024 ** 3, "3 GB"],
  ])("formats %d", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});
