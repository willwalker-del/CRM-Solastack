import { useTranslate } from "ra-core";

import useAppBarHeight from "../misc/useAppBarHeight";

export const ConsultantsPage = () => {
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
        alt={translate("crm.consultants.empty_title")}
      />
      <div className="flex flex-col gap-0 items-center">
        <h2 className="text-lg font-bold">
          {translate("crm.consultants.empty_title")}
        </h2>
        <p className="text-sm text-center text-muted-foreground">
          {translate("crm.consultants.empty_description")}
        </p>
      </div>
    </div>
  );
};

ConsultantsPage.path = "/consultants";
