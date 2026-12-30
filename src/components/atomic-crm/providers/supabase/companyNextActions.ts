import type { Identifier } from "ra-core";

import { getSupabaseClient } from "./supabase";

export type CompanyNextAction = {
  primary_contact_id?: Identifier | null;
  current_software?: string | null;
  next_step?: string | null;
  next_step_due_date?: string | null;
};

const NEXT_ACTION_FIELDS = [
  "primary_contact_id",
  "current_software",
  "next_step",
  "next_step_due_date",
] as const;

let columnsExistCache: boolean | null = null;

export const companyNextActionColumnsExist = async () => {
  if (columnsExistCache != null) return columnsExistCache;
  const { error } = await getSupabaseClient()
    .from("companies_summary")
    .select("next_step")
    .limit(1);
  columnsExistCache = !error;
  return columnsExistCache;
};

const emptyNextAction = (): CompanyNextAction => ({
  primary_contact_id: null,
  current_software: null,
  next_step: null,
  next_step_due_date: null,
});

export const hasNextActionFields = (
  data: Record<string, unknown> | undefined,
) => NEXT_ACTION_FIELDS.some((field) => data != null && field in data);

export const pickNextAction = (
  data: Record<string, unknown> | undefined,
): CompanyNextAction => ({
  primary_contact_id:
    (data?.primary_contact_id as Identifier | null | undefined) ?? null,
  current_software:
    (data?.current_software as string | null | undefined) ?? null,
  next_step: (data?.next_step as string | null | undefined) ?? null,
  next_step_due_date:
    (data?.next_step_due_date as string | null | undefined) ?? null,
});

export const stripNextActionFields = <T extends Record<string, unknown>>(
  data: T,
): T => {
  const next = { ...data };
  for (const field of NEXT_ACTION_FIELDS) {
    delete next[field];
  }
  return next;
};

const readConfiguration = async () => {
  const { data, error } = await getSupabaseClient()
    .from("configuration")
    .select("config")
    .eq("id", 1)
    .single();
  if (error) throw error;
  return (data?.config ?? {}) as Record<string, unknown>;
};

export const loadCompanyNextActions = async (): Promise<
  Record<string, CompanyNextAction>
> => {
  const config = await readConfiguration();
  const stored = config.companyNextActions;
  if (!stored || typeof stored !== "object") return {};
  return stored as Record<string, CompanyNextAction>;
};

export const saveCompanyNextAction = async (
  id: Identifier,
  action: CompanyNextAction,
) => {
  const config = await readConfiguration();
  const companyNextActions = {
    ...((config.companyNextActions as Record<string, CompanyNextAction>) ?? {}),
    [String(id)]: action,
  };
  const { error } = await getSupabaseClient()
    .from("configuration")
    .update({ config: { ...config, companyNextActions } })
    .eq("id", 1);
  if (error) throw error;
};

export const mergeCompanyNextAction = async <T extends { id: Identifier }>(
  record: T,
  actions?: Record<string, CompanyNextAction>,
): Promise<T & CompanyNextAction> => {
  if (await companyNextActionColumnsExist()) {
    return record as T & CompanyNextAction;
  }
  const stored = actions ?? (await loadCompanyNextActions());
  return {
    ...emptyNextAction(),
    ...record,
    ...(stored[String(record.id)] ?? {}),
  };
};

export const mergeCompanyNextActions = async <T extends { id: Identifier }>(
  records: T[],
): Promise<Array<T & CompanyNextAction>> => {
  if (await companyNextActionColumnsExist()) {
    return records as Array<T & CompanyNextAction>;
  }
  const stored = await loadCompanyNextActions();
  return Promise.all(
    records.map((record) => mergeCompanyNextAction(record, stored)),
  );
};
