import { useCallback } from "react";
import { useDataProvider, useGetIdentity } from "ra-core";

import { useConfigurationContext } from "../root/ConfigurationContext";
import { createEachRow } from "./createEachRow";
import { toConfiguredValue, toText } from "./parseCell";
import type { ProcessImportBatch } from "./types";

/**
 * Creates a consultant per CSV row. Unknown columns are ignored, missing ones
 * are left empty — except `name`, which the database requires.
 */
export function useConsultantImport(): ProcessImportBatch {
  const { noteStatuses } = useConfigurationContext();
  const { identity } = useGetIdentity();
  const dataProvider = useDataProvider();

  return useCallback(
    (batch) =>
      createEachRow(
        batch.map((row) =>
          dataProvider.create("consultants", {
            data: {
              name: toText(row.name),
              organization: toText(row.organization),
              specialty: toText(row.specialty),
              status: toConfiguredValue(row.status, noteStatuses),
              email: toText(row.email),
              phone_number: toText(row.phone_number),
              website: toText(row.website),
              linkedin_url: toText(row.linkedin_url),
              address: toText(row.address),
              city: toText(row.city),
              zipcode: toText(row.zipcode),
              state_abbr: toText(row.state_abbr),
              country: toText(row.country),
              description: toText(row.description),
              sales_id: identity?.id,
              created_at: new Date().toISOString(),
            },
          }),
        ),
      ),
    [noteStatuses, dataProvider, identity?.id],
  );
}
