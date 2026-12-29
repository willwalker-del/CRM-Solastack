type TranslateFn = (key: string, options?: { [key: string]: any }) => string;

const defaultCompanySizeLabels: Record<number, string> = {
  249: "Under 250 students",
  499: "250-499 students",
  999: "500-999 students",
  1999: "1,000-1,999 students",
  2000: "2,000 or more students",
};

const companySizeTranslationKeys: Record<number, string> = {
  249: "resources.companies.sizes.under_250_students",
  499: "resources.companies.sizes.from_250_to_499_students",
  999: "resources.companies.sizes.from_500_to_999_students",
  1999: "resources.companies.sizes.from_1000_to_1999_students",
  2000: "resources.companies.sizes.from_2000_students",
};

export const getTranslatedCompanySizeLabel = (
  size: { id: number; name: string },
  translate: TranslateFn,
) => {
  const defaultLabel = defaultCompanySizeLabels[size.id];
  const translationKey = companySizeTranslationKeys[size.id];
  if (!defaultLabel || !translationKey || size.name !== defaultLabel) {
    return size.name;
  }

  return translate(translationKey, { _: size.name });
};
