import { Building, Mail, TrendingUp, Truck, Users } from "lucide-react";
import { FilterLiveForm, useGetIdentity, useTranslate } from "ra-core";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";
import { SearchInput } from "@/components/admin/search-input";

import { FilterCategory } from "../filters/FilterCategory";
import { Status } from "../misc/Status";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { AccountManagerFilter } from "../sales/AccountManagerInput";
import { getTranslatedCompanySizeLabel } from "./getTranslatedCompanySizeLabel";
import { OUTREACH_TEAM } from "./outreach";
import { sizes } from "./sizes";

export const CompanyListFilter = () => {
  const { identity } = useGetIdentity();
  const { companySectors, noteStatuses } = useConfigurationContext();
  const translate = useTranslate();
  const translatedSizes = sizes.map((size) => ({
    ...size,
    name: getTranslatedCompanySizeLabel(size, translate),
  }));
  return (
    <div className="w-52 min-w-52 flex flex-col gap-8">
      <FilterLiveForm>
        <SearchInput source="q" />
      </FilterLiveForm>

      <FilterCategory
        icon={<TrendingUp className="h-4 w-4" />}
        label="resources.companies.fields.status"
      >
        {noteStatuses.map((status) => (
          <ToggleFilterButton
            className="w-full justify-between"
            key={status.value}
            label={
              <span>
                {status.label} <Status status={status.value} />
              </span>
            }
            value={{ status: status.value }}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        icon={<Building className="h-4 w-4" />}
        label="resources.companies.fields.size"
      >
        {translatedSizes.map((size) => (
          <ToggleFilterButton
            className="w-full justify-between"
            label={size.name}
            key={size.name}
            value={{ size: size.id }}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        icon={<Truck className="h-4 w-4" />}
        label="resources.companies.fields.sector"
      >
        {companySectors.map((sector) => (
          <ToggleFilterButton
            className="w-full justify-between"
            label={sector.label}
            key={sector.value}
            value={{ sector: sector.value }}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        icon={<Mail className="h-4 w-4" />}
        label="resources.companies.fields.outreach"
      >
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("resources.companies.outreach.contacted", {
            _: "Contacted",
          })}
          value={{ outreach_contacted: "yes" }}
        />
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("resources.companies.outreach.not_contacted", {
            _: "Not contacted",
          })}
          value={{ outreach_contacted: "no" }}
        />
        {OUTREACH_TEAM.map((person) => (
          <ToggleFilterButton
            className="w-full justify-between"
            key={person.key}
            label={person.name}
            value={{ outreach_by: person.key }}
          />
        ))}
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("resources.companies.outreach.email", {
            _: "Email",
          })}
          value={{ outreach_method: "email" }}
        />
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("resources.companies.outreach.phone", {
            _: "Phone call",
          })}
          value={{ outreach_method: "phone" }}
        />
      </FilterCategory>

      <FilterCategory
        icon={<Users className="h-4 w-4" />}
        label="resources.companies.fields.sales_id"
      >
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("crm.common.me")}
          value={{ sales_id: identity?.id }}
        />
        <AccountManagerFilter className="w-full justify-between" />
      </FilterCategory>
    </div>
  );
};
