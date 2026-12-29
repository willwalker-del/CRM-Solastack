import { useState } from "react";
import { Files, Upload } from "lucide-react";
import {
  FilterLiveForm,
  useListContext,
  useLocaleState,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { useDropzone } from "react-dropzone";
import { DataTable } from "@/components/admin/data-table";
import { List } from "@/components/admin/list";
import { ReferenceField } from "@/components/admin/reference-field";
import { SearchInput } from "@/components/admin/search-input";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

import { FilterCategory } from "../filters/FilterCategory";
import { TopToolbar } from "../layout/TopToolbar";
import { RelativeDate } from "../misc/RelativeDate";
import type { KnowledgeBaseFile } from "../types";
import { DeleteFileButton } from "./DeleteFileButton";
import { FilePreviewDialog } from "./FilePreviewDialog";
import { categoryIcons, fileCategories, formatFileSize } from "./fileTypes";
import { useUploadFiles } from "./useUploadFiles";

export const KnowledgeBaseList = () => {
  const translate = useTranslate();
  const { uploadFiles, progress } = useUploadFiles();
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDropAccepted: uploadFiles,
    disabled: progress != null,
    // The upload button opens the file picker, not a click anywhere on the page
    noClick: true,
    noKeyboard: true,
  });

  const uploadButton = (
    <Button onClick={open} disabled={progress != null}>
      {progress ? <Spinner /> : <Upload />}
      {progress
        ? translate("resources.knowledge_base_files.upload.progress", progress)
        : translate("resources.knowledge_base_files.action.upload")}
    </Button>
  );

  return (
    <div {...getRootProps({ className: "relative min-h-[70vh]" })}>
      <input
        {...getInputProps({
          "aria-label": translate(
            "resources.knowledge_base_files.action.upload",
          ),
        })}
      />
      <List
        title={false}
        perPage={25}
        sort={{ field: "created_at", order: "DESC" }}
        actions={<TopToolbar>{uploadButton}</TopToolbar>}
      >
        <KnowledgeBaseLayout />
      </List>
      {isDragActive && (
        <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-background/90 text-lg font-medium">
          {translate("resources.knowledge_base_files.upload.drop")}
        </div>
      )}
    </div>
  );
};

const KnowledgeBaseLayout = () => {
  const { data, isPending, filterValues } = useListContext<KnowledgeBaseFile>();
  const [openedFile, setOpenedFile] = useState<KnowledgeBaseFile | null>(null);
  const hasFilters = filterValues && Object.keys(filterValues).length > 0;

  if (isPending) return null;
  if (!data?.length && !hasFilters) return <KnowledgeBaseEmpty />;

  return (
    <div className="w-full flex flex-row gap-8">
      <KnowledgeBaseFilter />
      <div className="flex-1 min-w-0">
        <DataTable<KnowledgeBaseFile>
          bulkActionButtons={false}
          rowClick={(_id, _resource, record) => {
            setOpenedFile(record as KnowledgeBaseFile);
            return false;
          }}
        >
          <DataTable.Col source="name">
            <FileNameField onOpen={setOpenedFile} />
          </DataTable.Col>
          <DataTable.Col source="size">
            <FileSizeField />
          </DataTable.Col>
          <DataTable.Col source="sales_id">
            <ReferenceField source="sales_id" reference="sales" link={false} />
          </DataTable.Col>
          <DataTable.Col source="created_at">
            <CreatedAtField />
          </DataTable.Col>
          <DataTable.Col label={false}>
            <DeleteFileButton />
          </DataTable.Col>
        </DataTable>
      </div>
      {openedFile && (
        <FilePreviewDialog
          file={openedFile}
          onClose={() => setOpenedFile(null)}
        />
      )}
    </div>
  );
};

const KnowledgeBaseEmpty = () => {
  const translate = useTranslate();
  return (
    <div className="flex flex-col items-center justify-center gap-2 min-h-[50vh] text-center">
      <Files className="size-12 text-muted-foreground" />
      <h2 className="text-lg font-bold">
        {translate("resources.knowledge_base_files.empty.title")}
      </h2>
      <p className="text-sm text-muted-foreground">
        {translate("resources.knowledge_base_files.empty.description")}
      </p>
    </div>
  );
};

const KnowledgeBaseFilter = () => {
  const translate = useTranslate();
  return (
    <div className="w-52 min-w-52 flex flex-col gap-8">
      <FilterLiveForm>
        <SearchInput source="q" />
      </FilterLiveForm>
      <FilterCategory
        icon={<Files className="h-4 w-4" />}
        label="resources.knowledge_base_files.fields.category"
      >
        {fileCategories.map((category) => {
          const Icon = categoryIcons[category];
          return (
            <ToggleFilterButton
              key={category}
              className="w-full justify-between"
              label={
                <span className="flex items-center gap-2">
                  <Icon />
                  {translate(
                    `resources.knowledge_base_files.categories.${category}`,
                  )}
                </span>
              }
              value={{ category }}
            />
          );
        })}
      </FilterCategory>
    </div>
  );
};

const FileNameField = ({
  onOpen,
}: {
  onOpen: (file: KnowledgeBaseFile) => void;
}) => {
  const file = useRecordContext<KnowledgeBaseFile>();
  if (!file) return null;
  const Icon = categoryIcons[file.category] ?? categoryIcons.other;
  return (
    // A button, so that files can also be opened with the keyboard
    <button
      type="button"
      className="flex items-center gap-2 text-left font-medium whitespace-normal break-words cursor-pointer hover:underline"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(file);
      }}
    >
      <Icon className="size-5 shrink-0 text-muted-foreground" />
      {file.name}
    </button>
  );
};

const FileSizeField = () => {
  const file = useRecordContext<KnowledgeBaseFile>();
  const [locale] = useLocaleState();
  return file ? formatFileSize(file.size, locale) : null;
};

const CreatedAtField = () => {
  const file = useRecordContext<KnowledgeBaseFile>();
  return file ? <RelativeDate date={file.created_at} /> : null;
};
