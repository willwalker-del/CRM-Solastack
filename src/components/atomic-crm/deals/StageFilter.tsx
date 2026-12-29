import { Columns3 } from "lucide-react";
import { useListContext, useTranslate } from "ra-core";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Deal } from "../types";
import { getStageColor } from "./stageColors";
import { getDealsByStage } from "./stages";
import { useVisibleStages } from "./useVisibleStages";

export const StageFilter = () => {
  const translate = useTranslate();
  const id = useId();
  const { dealStages } = useConfigurationContext();
  const { data: deals = [] } = useListContext<Deal>();
  const { visibleStages, showAllStages, showOnlyStage, toggleStage } =
    useVisibleStages();

  const dealsByStage = getDealsByStage(deals, dealStages);
  const areAllVisible = visibleStages.length === dealStages.length;

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>
        <Columns3 />
        {translate("resources.deals.stage_filter.label")}
        {areAllVisible ? null : (
          <span className="rounded bg-primary px-1.5 text-xs leading-5 text-primary-foreground tabular-nums">
            {visibleStages.length}/{dealStages.length}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="gap-1 p-2">
        <ul>
          {dealStages.map(({ value, label }) => {
            const isVisible = visibleStages.some(
              (stage) => stage.value === value,
            );
            const isOnlyVisible = isVisible && visibleStages.length === 1;
            return (
              <li
                key={value}
                className="flex items-center gap-1 rounded-md pl-2 hover:bg-muted"
              >
                <Checkbox
                  id={`${id}-${value}`}
                  checked={isVisible}
                  // the board always keeps at least one stage
                  disabled={isOnlyVisible}
                  onCheckedChange={() => toggleStage(value)}
                />
                <label
                  htmlFor={`${id}-${value}`}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-2 pl-2"
                >
                  <span
                    aria-hidden
                    className="size-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: getStageColor(dealStages, value),
                    }}
                  />
                  <span className="truncate">{label}</span>
                  <span
                    aria-hidden
                    className="text-muted-foreground tabular-nums"
                  >
                    {dealsByStage[value].length}
                  </span>
                </label>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  disabled={isOnlyVisible}
                  onClick={() => showOnlyStage(value)}
                  aria-label={translate(
                    "resources.deals.stage_filter.show_only",
                    { stage: label },
                  )}
                >
                  {translate("resources.deals.stage_filter.only")}
                </Button>
              </li>
            );
          })}
        </ul>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          disabled={areAllVisible}
          onClick={showAllStages}
        >
          {translate("resources.deals.stage_filter.show_all")}
        </Button>
      </PopoverContent>
    </Popover>
  );
};
