import { Mail, Phone, Trash2 } from "lucide-react";
import {
  useDataProvider,
  useLocaleState,
  useNotify,
  useRecordContext,
  useRefresh,
  useTranslate,
} from "ra-core";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { AsideSection } from "../misc/AsideSection";
import { formatLocalizedDate } from "../misc/RelativeDate";
import type { CrmDataProvider } from "../providers/types";
import type { Company } from "../types";
import {
  OUTREACH_METHODS,
  OUTREACH_TEAM,
  outreachPersonName,
  type CompanyOutreach as OutreachEntry,
  type OutreachMethod,
  type OutreachPersonKey,
} from "./outreach";

const dateInputToIso = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return new Date().toISOString();
  return new Date(year, month - 1, day, 12).toISOString();
};

export const CompanyOutreach = () => {
  const record = useRecordContext<Company>();
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [locale = "en"] = useLocaleState();
  const [entries, setEntries] = useState<OutreachEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [person, setPerson] = useState<OutreachPersonKey | "">("");
  const [method, setMethod] = useState<OutreachMethod | "">("");
  const [date, setDate] = useState("");

  const load = useCallback(async () => {
    if (!record?.id) return;
    setLoading(true);
    try {
      const next = await dataProvider.getCompanyOutreach(record.id);
      setEntries(next);
    } catch {
      notify("resources.companies.outreach.load_error", { type: "error" });
    } finally {
      setLoading(false);
    }
  }, [dataProvider, notify, record?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!record) return null;

  const canSave = Boolean(person && method && date);

  const handleSave = async () => {
    if (!person || !method || !date) return;
    setSaving(true);
    try {
      await dataProvider.createCompanyOutreach({
        company_id: record.id,
        reached_out_by: person,
        method,
        reached_out_at: dateInputToIso(date),
      });
      notify("resources.companies.outreach.saved", { type: "success" });
      setPerson("");
      setMethod("");
      setDate("");
      await load();
      refresh();
    } catch {
      notify("resources.companies.outreach.save_error", { type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: OutreachEntry["id"]) => {
    try {
      await dataProvider.deleteCompanyOutreach(id);
      notify("resources.companies.outreach.deleted", { type: "success" });
      await load();
      refresh();
    } catch {
      notify("resources.companies.outreach.delete_error", { type: "error" });
    }
  };

  return (
    <AsideSection
      title={translate("resources.companies.field_categories.outreach", {
        _: "Outreach",
      })}
    >
      {loading ? (
        <p className="text-sm text-muted-foreground">
          {translate("resources.companies.outreach.loading", {
            _: "Loading outreach…",
          })}
        </p>
      ) : entries.length ? (
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <li
              key={String(entry.id)}
              className="flex items-start justify-between gap-2 text-sm"
            >
              <div>
                <p className="font-medium">
                  {outreachPersonName(entry.reached_out_by)}
                </p>
                <p className="text-muted-foreground flex items-center gap-1">
                  {entry.method === "phone" ? (
                    <Phone className="w-3.5 h-3.5" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  {translate(
                    entry.method === "phone"
                      ? "resources.companies.outreach.phone"
                      : "resources.companies.outreach.email",
                    {
                      _: entry.method === "phone" ? "Phone call" : "Email",
                    },
                  )}
                  {" · "}
                  {formatLocalizedDate(entry.reached_out_at, locale)}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => handleDelete(entry.id)}
                aria-label={translate("resources.companies.outreach.delete", {
                  _: "Remove outreach",
                })}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {translate("resources.companies.outreach.empty", {
            _: "Nobody on the team has logged outreach to this school yet.",
          })}
        </p>
      )}

      <form
        className="mt-3 flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
      >
        <label className="text-xs text-muted-foreground">
          {translate("resources.companies.outreach.who", {
            _: "Who reached out",
          })}
          <select
            className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground"
            value={person}
            onChange={(event) =>
              setPerson(event.target.value as OutreachPersonKey | "")
            }
          >
            <option value="">
              {translate("resources.companies.outreach.pick_person", {
                _: "Choose a person",
              })}
            </option>
            {OUTREACH_TEAM.map((member) => (
              <option key={member.key} value={member.key}>
                {member.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          {translate("resources.companies.outreach.method", { _: "Method" })}
          <select
            className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground"
            value={method}
            onChange={(event) =>
              setMethod(event.target.value as OutreachMethod | "")
            }
          >
            <option value="">
              {translate("resources.companies.outreach.pick_method", {
                _: "Choose email or phone",
              })}
            </option>
            {OUTREACH_METHODS.map((value) => (
              <option key={value} value={value}>
                {translate(
                  value === "phone"
                    ? "resources.companies.outreach.phone"
                    : "resources.companies.outreach.email",
                  { _: value === "phone" ? "Phone call" : "Email" },
                )}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">
          {translate("resources.companies.outreach.date", { _: "Date" })}
          <input
            type="date"
            className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-sm text-foreground"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <Button type="submit" size="sm" disabled={saving || !canSave}>
          {translate("resources.companies.outreach.log", {
            _: "Log outreach",
          })}
        </Button>
      </form>
    </AsideSection>
  );
};
