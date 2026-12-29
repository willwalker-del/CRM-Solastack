import { Globe, Linkedin, Mail, Phone } from "lucide-react";
import {
  useGetIdentity,
  useLocaleState,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { DeleteButton } from "@/components/admin/delete-button";
import { EditButton } from "@/components/admin/edit-button";
import { ShowButton } from "@/components/admin/show-button";
import { TextField } from "@/components/admin/text-field";
import { UrlField } from "@/components/admin/url-field";

import { AsideSection } from "../misc/AsideSection";
import { formatLocalizedDate } from "../misc/RelativeDate";
import { useGetSalesName } from "../sales/useGetSalesName";
import type { Consultant } from "../types";
import { ConsultantStatusSelector } from "./ConsultantInputs";

export const ConsultantAside = ({ link = "edit" }: { link?: string }) => {
  const record = useRecordContext<Consultant>();
  const translate = useTranslate();
  if (!record) return null;

  return (
    <div className="hidden sm:block w-92 min-w-92 space-y-4">
      <div className="flex flex-row space-x-1">
        {link === "edit" ? (
          <EditButton label={translate("resources.consultants.action.edit")} />
        ) : (
          <ShowButton label={translate("resources.consultants.action.show")} />
        )}
      </div>

      {link === "edit" && (
        <AsideSection title={translate("resources.consultants.fields.status")}>
          <ConsultantStatusSelector />
        </AsideSection>
      )}

      <ConsultantInfo record={record} />
      <ConsultantAddressInfo record={record} />
      <ConsultantContextInfo record={record} />
      <ConsultantAdditionalInfo record={record} />

      {link !== "edit" && (
        <div className="mt-6 pt-6 border-t hidden sm:flex flex-col gap-2 items-start">
          <DeleteButton
            className="h-6 cursor-pointer hover:bg-destructive/10! text-destructive! border-destructive! focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40"
            size="sm"
          />
        </div>
      )}
    </div>
  );
};

const InfoRow = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-row items-center gap-1 min-h-[24px]">
    {children}
  </div>
);

export const ConsultantInfo = ({ record }: { record: Consultant }) => {
  const translate = useTranslate();
  if (
    !record.email &&
    !record.phone_number &&
    !record.website &&
    !record.linkedin_url
  ) {
    return null;
  }

  return (
    <AsideSection
      title={translate("resources.consultants.field_categories.contact")}
    >
      {record.email && (
        <InfoRow>
          <Mail className="w-4 h-4" />
          <a
            className="underline hover:no-underline"
            href={`mailto:${record.email}`}
          >
            {record.email}
          </a>
        </InfoRow>
      )}
      {record.phone_number && (
        <InfoRow>
          <Phone className="w-4 h-4" />
          <TextField source="phone_number" />
        </InfoRow>
      )}
      {record.website && (
        <InfoRow>
          <Globe className="w-4 h-4" />
          <UrlField
            source="website"
            target="_blank"
            rel="noopener"
            content={record.website.replace(/^https?:\/\//, "")}
          />
        </InfoRow>
      )}
      {record.linkedin_url && (
        <InfoRow>
          <Linkedin className="w-4 h-4" />
          <a
            className="underline hover:no-underline"
            href={record.linkedin_url}
            target="_blank"
            rel="noopener noreferrer"
            title={record.linkedin_url}
          >
            LinkedIn
          </a>
        </InfoRow>
      )}
    </AsideSection>
  );
};

export const ConsultantAddressInfo = ({ record }: { record: Consultant }) => {
  const translate = useTranslate();
  const fields = [
    "address",
    "city",
    "zipcode",
    "state_abbr",
    "country",
  ] as const;
  if (!fields.some((field) => record[field])) return null;

  return (
    <AsideSection
      title={translate("resources.consultants.field_categories.address")}
      noGap
    >
      {fields.map((field) => (
        <TextField key={field} source={field} />
      ))}
    </AsideSection>
  );
};

export const ConsultantContextInfo = ({ record }: { record: Consultant }) => {
  const translate = useTranslate();
  if (!record.organization && !record.specialty) return null;

  return (
    <AsideSection
      title={translate("resources.consultants.field_categories.context")}
    >
      {record.organization && (
        <span>
          {translate("resources.consultants.fields.organization")}:{" "}
          {record.organization}
        </span>
      )}
      {record.specialty && (
        <span>
          {translate("resources.consultants.fields.specialty")}:{" "}
          {record.specialty}
        </span>
      )}
    </AsideSection>
  );
};

const toHref = (url: string) =>
  url.startsWith("http") ? url : `https://${url}`;

export const ConsultantAdditionalInfo = ({
  record,
}: {
  record: Consultant;
}) => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const { identity } = useGetIdentity();
  const isCurrentUser = record.sales_id === identity?.id;
  const salesName = useGetSalesName(record.sales_id, {
    enabled: !isCurrentUser,
  });

  return (
    <AsideSection
      title={translate(
        "resources.consultants.field_categories.additional_info",
      )}
    >
      {record.context_links?.map((link, index) =>
        link ? (
          <a
            key={index}
            className="text-sm underline hover:no-underline mb-1"
            href={toHref(link)}
            target="_blank"
            rel="noopener noreferrer"
            title={link}
          >
            {new URL(toHref(link)).hostname}
          </a>
        ) : null,
      )}
      {record.sales_id != null && (
        <div className="inline-flex text-sm text-muted-foreground mb-1">
          {translate(
            isCurrentUser
              ? "resources.consultants.followed_by_you"
              : "resources.consultants.followed_by",
            { name: salesName },
          )}
        </div>
      )}
      {record.created_at && (
        <p className="text-sm text-muted-foreground mb-1">
          {translate("resources.consultants.added_on", {
            date: formatLocalizedDate(record.created_at, locale),
          })}
        </p>
      )}
    </AsideSection>
  );
};
