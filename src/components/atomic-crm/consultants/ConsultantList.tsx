import {
  RecordContextProvider,
  useGetIdentity,
  useListContext,
  useTranslate,
} from "ra-core";
import { CreateButton } from "@/components/admin/create-button";
import { ExportButton } from "@/components/admin/export-button";
import { List } from "@/components/admin/list";
import { ListPagination } from "@/components/admin/list-pagination";
import { SortButton } from "@/components/admin/sort-button";

import { DataImportButton } from "../dataImport/DataImportButton";
import { TopToolbar } from "../layout/TopToolbar";
import type { Consultant } from "../types";
import { ConsultantCard } from "./ConsultantCard";
import { ConsultantEmpty } from "./ConsultantEmpty";
import { ConsultantListFilter } from "./ConsultantListFilter";

export const ConsultantList = () => {
  const { identity } = useGetIdentity();
  if (!identity) return null;
  return (
    <List
      title={false}
      perPage={25}
      sort={{ field: "name", order: "ASC" }}
      actions={<ConsultantListActions />}
      pagination={<ListPagination rowsPerPageOptions={[10, 25, 50, 100]} />}
    >
      <ConsultantListLayout />
    </List>
  );
};

const ConsultantListLayout = () => {
  const translate = useTranslate();
  const { data, isPending, error, filterValues } = useListContext<Consultant>();
  const hasFilters = filterValues && Object.keys(filterValues).length > 0;

  if (isPending || error) return null;
  if (!data?.length && !hasFilters) return <ConsultantEmpty />;

  return (
    <div className="w-full flex flex-row gap-8">
      <ConsultantListFilter />
      <div className="flex flex-col flex-1 gap-4">
        <div
          className="w-full gap-2 grid"
          style={{
            gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
          }}
        >
          {data.map((record) => (
            <RecordContextProvider key={record.id} value={record}>
              <ConsultantCard />
            </RecordContextProvider>
          ))}
          {data.length === 0 && (
            <div className="p-2">
              {translate("resources.consultants.empty.title")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ConsultantListActions = () => {
  const translate = useTranslate();
  return (
    <TopToolbar>
      <SortButton
        fields={["name", "status", "location", "organization", "created_at"]}
      />
      <DataImportButton resource="consultants" />
      <ExportButton />
      <CreateButton label={translate("resources.consultants.action.new")} />
    </TopToolbar>
  );
};
