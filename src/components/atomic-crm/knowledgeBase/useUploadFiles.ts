import { useState } from "react";
import {
  useDataProvider,
  useNotify,
  useRefresh,
  useTranslate,
  type HttpError,
} from "ra-core";

import type { CrmDataProvider } from "../providers/types";

/** Uploads files one by one, so that one failure doesn't stop the others. */
export const useUploadFiles = () => {
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const refresh = useRefresh();
  const translate = useTranslate();
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  const uploadFiles = async (files: File[]) => {
    if (files.length === 0 || progress) return;
    let uploaded = 0;
    for (const [index, file] of files.entries()) {
      setProgress({ current: index + 1, total: files.length });
      try {
        await dataProvider.uploadKnowledgeBaseFile(file);
        uploaded++;
      } catch (error) {
        const reason =
          (error as HttpError).status === 413 ? "too_large" : "error";
        notify(
          translate(`resources.knowledge_base_files.upload.${reason}`, {
            name: file.name,
          }),
          { type: "error", autoHideDuration: 10000 },
        );
      }
    }
    setProgress(null);
    if (uploaded > 0) {
      notify("resources.knowledge_base_files.upload.success", {
        messageArgs: { smart_count: uploaded },
      });
      refresh();
    }
  };

  return { uploadFiles, progress };
};
