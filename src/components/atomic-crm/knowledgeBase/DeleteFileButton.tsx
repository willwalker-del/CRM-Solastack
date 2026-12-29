import { useState } from "react";
import { Trash } from "lucide-react";
import { useDelete, useNotify, useRecordContext, useTranslate } from "ra-core";
import { Confirm } from "@/components/admin/confirm";
import { Button } from "@/components/ui/button";

import type { KnowledgeBaseFile } from "../types";

export const DeleteFileButton = (_props: { label?: string | boolean }) => {
  const file = useRecordContext<KnowledgeBaseFile>();
  const [isOpen, setIsOpen] = useState(false);
  const [deleteOne, { isPending }] = useDelete<KnowledgeBaseFile>();
  const notify = useNotify();
  const translate = useTranslate();
  if (!file) return null;

  const handleDelete = () =>
    deleteOne(
      "knowledge_base_files",
      { id: file.id, previousData: file },
      {
        onSuccess: () => {
          setIsOpen(false);
          notify("resources.knowledge_base_files.delete.success");
        },
        onError: () => {
          setIsOpen(false);
          notify("resources.knowledge_base_files.delete.error", {
            type: "error",
          });
        },
      },
    );

  return (
    // Keep the clicks from reaching the table row, which opens the file
    <div className="text-right" onClick={(event) => event.stopPropagation()}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={translate("resources.knowledge_base_files.action.delete", {
          name: file.name,
        })}
        onClick={() => setIsOpen(true)}
      >
        <Trash />
      </Button>
      <Confirm
        isOpen={isOpen}
        loading={isPending}
        title="resources.knowledge_base_files.delete.title"
        content="resources.knowledge_base_files.delete.content"
        translateOptions={{ name: file.name }}
        confirm="ra.action.delete"
        confirmColor="warning"
        ConfirmIcon={Trash}
        onConfirm={handleDelete}
        onClose={() => setIsOpen(false)}
      />
    </div>
  );
};
