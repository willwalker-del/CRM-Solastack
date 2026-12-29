import { Droppable } from "@hello-pangea/dnd";
import { useTranslate } from "ra-core";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Deal } from "../types";
import { DealCard } from "./DealCard";
import { findDealLabel, getCompactCurrencyOptions } from "./dealUtils";
import { getStageColor } from "./stageColors";

export const DealColumn = ({
  stage,
  deals,
}: {
  stage: string;
  deals: Deal[];
}) => {
  const translate = useTranslate();
  const totalAmount = deals.reduce((sum, deal) => sum + (deal.amount ?? 0), 0);
  const { dealStages, currency } = useConfigurationContext();
  const label = findDealLabel(dealStages, stage);

  return (
    <section
      aria-label={label}
      style={{ "--stage": getStageColor(dealStages, stage) } as CSSProperties}
      className="flex min-w-54 max-w-md flex-1 flex-col overflow-hidden rounded-xl border bg-muted/50"
    >
      <header className="border-b bg-[color-mix(in_oklab,var(--stage)_14%,var(--background))] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full bg-(--stage)"
          />
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold">
            {label}
          </h3>
          <span className="text-sm text-foreground/70 tabular-nums">
            {deals.length}
          </span>
        </div>
        <p className="mt-0.5 pl-4.5 text-sm text-foreground/70 tabular-nums">
          {totalAmount.toLocaleString(
            "en-US",
            getCompactCurrencyOptions(currency),
          )}
        </p>
      </header>
      <Droppable droppableId={stage}>
        {(droppableProvided, snapshot) => (
          <div
            ref={droppableProvided.innerRef}
            {...droppableProvided.droppableProps}
            className={cn(
              "min-h-32 flex-1 p-2 transition-colors",
              snapshot.isDraggingOver &&
                "bg-[color-mix(in_oklab,var(--stage)_12%,transparent)]",
            )}
          >
            {deals.length === 0 && !snapshot.isDraggingOver ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {translate("resources.deals.empty_stage")}
              </p>
            ) : null}
            {deals.map((deal, index) => (
              <DealCard key={deal.id} deal={deal} index={index} />
            ))}
            {droppableProvided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  );
};
