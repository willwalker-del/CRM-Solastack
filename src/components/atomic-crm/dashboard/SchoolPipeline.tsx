import { School } from "lucide-react";
import { useGetList, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Card } from "@/components/ui/card";

import { findDealLabel, getCompactCurrencyOptions } from "../deals/dealUtils";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Company, Deal } from "../types";

/** Shows how many schools sit at each status, then the value of the deals. */
export const SchoolPipeline = () => {
  const translate = useTranslate();
  const { noteStatuses } = useConfigurationContext();
  const { total } = useGetList<Company>("companies", {
    pagination: { page: 1, perPage: 1 },
  });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center">
        <div className="mr-3 flex">
          <School className="text-muted-foreground w-6 h-6" />
        </div>
        <h2 className="flex-1 text-xl font-semibold text-muted-foreground">
          {translate("crm.dashboard.school_pipeline")}
        </h2>
        {total == null ? null : (
          <span className="text-sm text-muted-foreground tabular-nums">
            {translate("crm.dashboard.school_count", { smart_count: total })}
          </span>
        )}
      </div>
      <Card className="gap-0 p-4">
        <ul>
          {noteStatuses.map(({ value, label, color }) => (
            <StatusRow
              key={value}
              status={value}
              label={label}
              color={color}
              totalSchools={total}
            />
          ))}
          <StatusRow
            status={null}
            label={translate("crm.dashboard.no_status")}
            color="var(--muted-foreground)"
            totalSchools={total}
          />
        </ul>
        <DealsSummary />
      </Card>
    </div>
  );
};

const StatusRow = ({
  status,
  label,
  color,
  totalSchools,
}: {
  status: string | null;
  label: string;
  color: string;
  totalSchools?: number;
}) => {
  // Only the total is needed, so this stays cheap however many schools there are
  const { total: count } = useGetList<Company>("companies", {
    pagination: { page: 1, perPage: 1 },
    filter: status === null ? { "status@is": null } : { status },
  });

  // Schools normally have a status, so this row only shows up when some don't
  if (status === null && !count) return null;

  const percentage =
    count != null && totalSchools ? (count / totalSchools) * 100 : 0;
  const content = (
    <>
      <span className="w-28 shrink-0 truncate text-sm font-medium">
        {label}
      </span>
      <span aria-hidden className="h-5 flex-1 rounded-sm bg-muted">
        <span
          className="block h-full rounded-sm transition-[width] duration-300 motion-reduce:transition-none"
          style={{
            width: `${percentage}%`,
            // keeps a single school visible among hundreds
            minWidth: count ? 4 : 0,
            backgroundColor: color,
          }}
        />
      </span>
      <span className="w-8 shrink-0 text-right text-sm font-semibold tabular-nums">
        {count}
      </span>
      <span className="w-10 shrink-0 text-right text-sm text-muted-foreground tabular-nums">
        {count == null || !totalSchools ? null : `${Math.round(percentage)}%`}
      </span>
    </>
  );
  const className = "flex items-center gap-3 rounded-md px-2 py-2";

  return (
    <li>
      {status === null ? (
        <div className={className}>{content}</div>
      ) : (
        <Link
          to={`/companies?filter=${encodeURIComponent(JSON.stringify({ status }))}`}
          className={`${className} no-underline hover:bg-muted/50`}
        >
          {content}
        </Link>
      )}
    </li>
  );
};

const DealsSummary = () => {
  const translate = useTranslate();
  const { dealStages, currency } = useConfigurationContext();
  const { data: deals } = useGetList<Deal>("deals", {
    pagination: { page: 1, perPage: 1000 },
    filter: { "archived_at@is": null },
  });
  if (!deals) return null;

  const summaries = [
    {
      label: translate("crm.dashboard.open_deals"),
      deals: deals.filter(({ stage }) => stage !== "won" && stage !== "lost"),
    },
    {
      label: findDealLabel(dealStages, "won") ?? "Won",
      deals: deals.filter(({ stage }) => stage === "won"),
    },
  ];

  return (
    <Link
      to="/deals"
      className="mt-2 flex flex-wrap gap-x-8 gap-y-1 border-t px-2 pt-4 pb-1 text-sm no-underline hover:underline"
    >
      {summaries.map(({ label, deals }) => (
        <span key={label}>
          <span className="text-muted-foreground">{label}: </span>
          <span className="font-semibold tabular-nums">
            {deals.length}
            {" · "}
            {deals
              .reduce((sum, { amount }) => sum + (amount ?? 0), 0)
              .toLocaleString("en-US", getCompactCurrencyOptions(currency))}
          </span>
        </span>
      ))}
    </Link>
  );
};
