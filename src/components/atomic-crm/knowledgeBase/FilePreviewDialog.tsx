import { useQuery } from "@tanstack/react-query";
import { Download, ExternalLink } from "lucide-react";
import { useDataProvider, useTranslate } from "ra-core";
import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

import type { CrmDataProvider } from "../providers/types";
import type { KnowledgeBaseFile } from "../types";
import { getPreviewKind } from "./fileTypes";

export const FilePreviewDialog = ({
  file,
  onClose,
}: {
  file: KnowledgeBaseFile;
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const { data: urls, error } = useQuery({
    queryKey: ["knowledge_base_files", "getUrls", file.id],
    queryFn: () => dataProvider.getKnowledgeBaseFileUrls(file),
    // The URLs expire, so get new ones each time the dialog opens. Don't
    // refetch while it is open: a new URL would restart a playing video.
    staleTime: Infinity,
    gcTime: 0,
  });
  const previewKind = getPreviewKind(file.mime_type);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="pr-8 leading-snug break-words">
            {file.name}
          </DialogTitle>
        </DialogHeader>
        {error ? (
          <p className="text-destructive">
            {translate("resources.knowledge_base_files.preview.error")}
          </p>
        ) : !urls ? (
          <Skeleton className="h-64 w-full" />
        ) : (
          <>
            {previewKind === "image" && (
              <img
                src={urls.view}
                alt={file.name}
                className="max-h-[70vh] mx-auto object-contain"
              />
            )}
            {previewKind === "video" && (
              <video src={urls.view} controls className="max-h-[70vh] w-full" />
            )}
            {previewKind === "audio" && (
              <audio src={urls.view} controls className="w-full" />
            )}
            {previewKind === "frame" && (
              <iframe
                src={urls.view}
                title={file.name}
                className="h-[70vh] w-full border bg-white"
              />
            )}
            {previewKind === null && (
              <p className="text-muted-foreground">
                {translate("resources.knowledge_base_files.preview.none")}
              </p>
            )}
            <DialogFooter>
              {previewKind && (
                <a
                  href={urls.view}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "outline" })}
                >
                  <ExternalLink />
                  {translate("resources.knowledge_base_files.action.open")}
                </a>
              )}
              <a
                href={urls.download}
                download={file.name}
                className={buttonVariants()}
              >
                <Download />
                {translate("resources.knowledge_base_files.action.download")}
              </a>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
