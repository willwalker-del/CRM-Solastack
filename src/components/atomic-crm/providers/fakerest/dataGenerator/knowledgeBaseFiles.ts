import type { KnowledgeBaseFile } from "../../../types";
import type { Db } from "./types";

const files = [
  {
    name: "Brand voice guidelines.txt",
    category: "document",
    mime_type: "text/plain",
    content: "Friendly, clear and concise. Always lead with the students.",
  },
  {
    name: "Open day campaign budget.csv",
    category: "spreadsheet",
    mime_type: "text/csv",
    content: "Channel,Budget\nSocial,1200\nPrint,800\nRadio,500",
  },
] as const;

export const generateKnowledgeBaseFiles = (db: Db): KnowledgeBaseFile[] =>
  files.map(({ content, ...file }, id) => ({
    ...file,
    id,
    created_at: new Date(Date.now() - (id + 1) * 86_400_000).toISOString(),
    size: content.length,
    path: `data:${file.mime_type},${encodeURIComponent(content)}`,
    sales_id: db.sales[0].id,
  }));
