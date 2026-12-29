import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { HttpError } from "ra-core";
import { StoryWrapper } from "@/test/StoryWrapper";
import type { KnowledgeBaseFile } from "../types";

const buildFile = (
  overrides: Partial<KnowledgeBaseFile> = {},
): KnowledgeBaseFile => ({
  id: 1,
  created_at: "2025-01-01T09:00:00.000Z",
  name: "Brand guide.txt",
  category: "document",
  mime_type: "text/plain",
  size: 5,
  path: "data:text/plain,hello",
  sales_id: 0,
  ...overrides,
});

const renderPage = (
  props: Partial<React.ComponentProps<typeof StoryWrapper>> = {},
) =>
  render(
    <StoryWrapper initialEntries={["/knowledge_base_files"]} {...props}>
      {null}
    </StoryWrapper>,
  );

describe("KnowledgeBaseList", () => {
  it("uploads several files, then finds them by type", async () => {
    const screen = await renderPage();
    await expect.element(screen.getByText("No files yet")).toBeVisible();

    await screen
      .getByLabelText("Upload files")
      .first()
      .upload([
        new File(["video"], "Promo.mp4", { type: "video/mp4" }),
        new File(["a,b"], "Leads.csv", { type: "text/csv" }),
      ]);
    await expect.element(screen.getByText("2 files uploaded")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Promo.mp4", exact: true }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Spreadsheets" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Promo.mp4", exact: true }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Leads.csv", exact: true }))
      .toBeVisible();
  });

  it("opens a file with a download link", async () => {
    const screen = await renderPage({
      data: { knowledge_base_files: [buildFile()] },
    });
    await screen
      .getByRole("button", { name: "Brand guide.txt", exact: true })
      .click();
    await expect
      .element(screen.getByTitle("Brand guide.txt"))
      .toHaveAttribute("src", "data:text/plain,hello");
    await expect
      .element(screen.getByRole("link", { name: "Download" }))
      .toHaveAttribute("download", "Brand guide.txt");
  });

  it("deletes a file only after confirmation", async () => {
    const screen = await renderPage({
      data: { knowledge_base_files: [buildFile()] },
    });
    await screen
      .getByRole("button", { name: "Delete Brand guide.txt" })
      .click();
    await expect.element(screen.getByText(/can't be undone/)).toBeVisible();
    await screen.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(screen.getByText("No files yet")).toBeVisible();
  });

  it("names the file that is too large, and uploads the others", async () => {
    const uploadKnowledgeBaseFile = vi
      .fn()
      .mockRejectedValueOnce(new HttpError("Too large", 413))
      .mockResolvedValueOnce(buildFile());
    const screen = await renderPage({
      dataProvider: { uploadKnowledgeBaseFile },
    });
    await screen
      .getByLabelText("Upload files")
      .first()
      .upload([new File(["1"], "Huge.mp4"), new File(["2"], "Small.pdf")]);
    await expect
      .element(screen.getByText("Huge.mp4 is too large to upload."))
      .toBeVisible();
    await expect.element(screen.getByText("1 file uploaded")).toBeVisible();
  });
});
