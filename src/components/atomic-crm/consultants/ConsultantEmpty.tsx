import { useTranslate } from "ra-core";
import { CreateButton } from "@/components/admin/create-button";

import { DataImportButton } from "../dataImport/DataImportButton";
import useAppBarHeight from "../misc/useAppBarHeight";

export const ConsultantEmpty = () => {
  const appbarHeight = useAppBarHeight();
  const translate = useTranslate();
  return (
    <div
      className="flex flex-col justify-center items-center gap-6"
      style={{
        height: `calc(100dvh - ${appbarHeight}px)`,
      }}
    >
      <img
        src="./img/empty.svg"
        alt={translate("resources.consultants.empty.title")}
      />
      <div className="flex flex-col gap-0 items-center">
        <h6 className="text-lg font-bold">
          {translate("resources.consultants.empty.title")}
        </h6>
        <p className="text-sm text-center text-muted-foreground mb-4">
          {translate("resources.consultants.empty.description")}
        </p>
      </div>
      <div className="flex space-x-2">
        <CreateButton label="resources.consultants.action.create" />
        <DataImportButton resource="consultants" />
      </div>
    </div>
  );
};
