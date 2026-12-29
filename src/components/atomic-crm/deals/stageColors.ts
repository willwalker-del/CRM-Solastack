import type { DealStage } from "../types";

// Stages with an outcome keep the color people expect, wherever they sit on the board
const outcomeColors: Record<string, string> = {
  won: "oklch(0.64 0.15 150)",
  lost: "oklch(0.62 0.18 25)",
  delayed: "oklch(0.6 0.02 260)",
};

const stageColors = [
  "oklch(0.62 0.15 250)",
  "oklch(0.6 0.16 295)",
  "oklch(0.73 0.14 75)",
  "oklch(0.65 0.1 200)",
  "oklch(0.64 0.17 345)",
];

/** Stages are configurable and have no color of their own, so it comes from their position. */
export const getStageColor = (dealStages: DealStage[], stage: string) =>
  outcomeColors[stage] ??
  stageColors[
    Math.max(
      dealStages.findIndex(({ value }) => value === stage),
      0,
    ) % stageColors.length
  ];
