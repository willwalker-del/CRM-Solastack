import type { Consultant } from "../types";

export const normalizeConsultant = (values: Partial<Consultant>) => {
  if (values.website && !values.website.startsWith("http")) {
    return { ...values, website: `https://${values.website}` };
  }
  return values;
};
