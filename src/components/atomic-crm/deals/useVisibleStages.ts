import { useStore } from "ra-core";

import { useConfigurationContext } from "../root/ConfigurationContext";

const NO_STAGES: string[] = [];

/**
 * The stages shown on the board, remembered between visits.
 *
 * The hidden stages are stored rather than the visible ones, so that a stage
 * added later in the settings shows up.
 */
export const useVisibleStages = () => {
  const { dealStages } = useConfigurationContext();
  const [hiddenStages, setHiddenStages] = useStore<string[]>(
    "deals.hiddenStages",
    NO_STAGES,
  );

  const remainingStages = dealStages.filter(
    ({ value }) => !hiddenStages.includes(value),
  );
  // The settings may have removed every stage that was still visible
  const visibleStages = remainingStages.length ? remainingStages : dealStages;

  const setVisibleStages = (values: string[]) =>
    setHiddenStages(
      dealStages
        .map(({ value }) => value)
        .filter((value) => !values.includes(value)),
    );

  return {
    visibleStages,
    showAllStages: () => setHiddenStages([]),
    showOnlyStage: (stage: string) => setVisibleStages([stage]),
    toggleStage: (stage: string) => {
      const values = visibleStages.map(({ value }) => value);
      setVisibleStages(
        values.includes(stage)
          ? values.filter((value) => value !== stage)
          : [...values, stage],
      );
    },
  };
};
