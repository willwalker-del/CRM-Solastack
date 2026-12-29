import { Draggable } from "@hello-pangea/dnd";
import { useRedirect, useTranslate, RecordContextProvider } from "ra-core";
import { ReferenceField } from "@/components/admin/reference-field";
import { NumberField } from "@/components/admin/number-field";
import { cn } from "@/lib/utils";

import { CompanyAvatar } from "../companies/CompanyAvatar";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Deal } from "../types";
import {
  formatDealCategories,
  formatISODateString,
  getCompactCurrencyOptions,
} from "./dealUtils";

export const DealCard = ({ deal, index }: { deal: Deal; index: number }) => {
  if (!deal) return null;

  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, snapshot) => (
        <DealCardContent provided={provided} snapshot={snapshot} deal={deal} />
      )}
    </Draggable>
  );
};

export const DealCardContent = ({
  provided,
  snapshot,
  deal,
}: {
  provided?: any;
  snapshot?: any;
  deal: Deal;
}) => {
  const { dealCategories, currency } = useConfigurationContext();
  const translate = useTranslate();
  const redirect = useRedirect();
  const handleClick = () => {
    redirect(`/deals/${deal.id}/show`, undefined, undefined, undefined, {
      _scrollToTop: false,
    });
  };

  const closingDate = deal.expected_closing_date
    ? formatISODateString(deal.expected_closing_date)
    : null;

  return (
    <div
      {...provided?.draggableProps}
      {...provided?.dragHandleProps}
      ref={provided?.innerRef}
      onClick={handleClick}
      onKeyDown={(event) => {
        // Space is taken by the drag and drop
        if (event.key === "Enter") handleClick();
      }}
      className={cn(
        "group cursor-pointer rounded-lg outline-none",
        // a margin, as the drag and drop ignores flex gaps when it moves cards
        provided && "mb-2",
      )}
    >
      <RecordContextProvider value={deal}>
        <article
          className={cn(
            "flex flex-col gap-3 rounded-lg border bg-card p-3 text-card-foreground shadow-xs transition-[border-color,box-shadow] group-hover:border-foreground/30 group-focus-visible:border-ring group-focus-visible:ring-3 group-focus-visible:ring-ring/50",
            snapshot?.isDragging && "border-foreground/30 shadow-lg",
          )}
        >
          <div className="flex flex-col gap-1.5">
            {deal.company_id != null && (
              <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                <ReferenceField
                  source="company_id"
                  reference="companies"
                  link={false}
                >
                  <CompanyAvatar width={20} height={20} />
                </ReferenceField>
                <span className="truncate">
                  <ReferenceField
                    source="company_id"
                    reference="companies"
                    link={false}
                  />
                </span>
              </div>
            )}
            <p className="line-clamp-3 text-sm leading-snug font-medium wrap-break-word">
              {deal.name}
            </p>
          </div>
          {deal.categories?.length ? (
            <p className="text-xs leading-normal text-muted-foreground">
              {formatDealCategories(dealCategories, deal.categories)}
            </p>
          ) : null}
          {deal.amount != null || closingDate ? (
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t pt-2.5 tabular-nums">
              <NumberField
                source="amount"
                className="text-sm font-semibold"
                options={getCompactCurrencyOptions(currency)}
              />
              {closingDate ? (
                <span
                  className="text-xs whitespace-nowrap text-muted-foreground"
                  title={translate(
                    "resources.deals.fields.expected_closing_date",
                  )}
                >
                  {closingDate}
                </span>
              ) : null}
            </div>
          ) : null}
        </article>
      </RecordContextProvider>
    </div>
  );
};
