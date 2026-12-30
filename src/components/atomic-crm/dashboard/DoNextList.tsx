import { ListTodo } from "lucide-react";
import { useGetList, useGetMany, useLocaleState, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Card } from "@/components/ui/card";

import type { Company, Contact } from "../types";
import { AddDoNext } from "./AddDoNext";

const formatDueDate = (date: string, locale: string) => {
  const [year, month, day] = date.split("-").map(Number);
  if (year && month && day) {
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(year, month - 1, day));
  }
  return date;
};

export const DoNextList = () => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const { data: schools, isPending } = useGetList<Company>("companies", {
    pagination: { page: 1, perPage: 50 },
    sort: { field: "name", order: "ASC" },
  });

  const contactIds = (schools ?? [])
    .map((school) => school.primary_contact_id)
    .filter((id): id is NonNullable<typeof id> => id != null);

  const { data: contacts } = useGetMany<Contact>(
    "contacts",
    { ids: contactIds },
    { enabled: contactIds.length > 0 },
  );

  const contactsById = new Map(
    (contacts ?? []).map((contact) => [String(contact.id), contact]),
  );

  const queued = [...(schools ?? [])]
    .filter((school) => Boolean(school.next_step?.trim()))
    .sort((a, b) => {
      if (a.next_step_due_date && b.next_step_due_date) {
        return a.next_step_due_date.localeCompare(b.next_step_due_date);
      }
      if (a.next_step_due_date) return -1;
      if (b.next_step_due_date) return 1;
      return a.name.localeCompare(b.name);
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center">
        <div className="mr-3 flex">
          <ListTodo className="text-muted-foreground w-6 h-6" />
        </div>
        <h2 className="flex-1 text-xl font-semibold text-muted-foreground">
          {translate("crm.dashboard.do_next", { _: "Do next" })}
        </h2>
        {isPending ? null : (
          <span className="text-sm text-muted-foreground tabular-nums mr-1">
            {translate("crm.dashboard.do_next_count", {
              smart_count: queued.length,
              _: "%{smart_count} school |||| %{smart_count} schools",
            })}
          </span>
        )}
        <AddDoNext />
      </div>
      <Card className="gap-0 p-4">
        {queued.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {translate("crm.dashboard.do_next_empty", {
              _: "No school has a next step yet. Click + to add one.",
            })}
          </p>
        ) : (
          <ul className="flex flex-col">
            {queued.map((school) => {
              const contact = school.primary_contact_id
                ? contactsById.get(String(school.primary_contact_id))
                : undefined;
              return (
                <li key={school.id}>
                  <Link
                    to={`/companies/${school.id}/show`}
                    className="flex flex-col gap-1 rounded-md px-2 py-2 no-underline hover:bg-muted/50"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{school.name}</span>
                      {school.next_step_due_date ? (
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {formatDueDate(school.next_step_due_date, locale)}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {school.next_step}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {[
                        contact
                          ? `${contact.first_name} ${contact.last_name}`
                          : null,
                        school.current_software,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
};
