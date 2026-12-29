import type { KnowledgeBaseFile } from "../types";
import { KnowledgeBaseList } from "./KnowledgeBaseList";

export default {
  list: KnowledgeBaseList,
  recordRepresentation: (record: KnowledgeBaseFile) => record.name,
};
