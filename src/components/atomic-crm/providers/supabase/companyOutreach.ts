import type { Identifier } from "ra-core";

import {
  isOutreachMethod,
  isOutreachPersonKey,
  type CompanyOutreach,
  type CompanyOutreachInput,
} from "../../companies/outreach";
import { getSupabaseClient } from "./supabase";

let tableExistsCache: boolean | null = null;

const missingTable = (error: { code?: string } | null) =>
  error?.code === "PGRST205" || error?.code === "42P01";

export const companyOutreachTableExists = async () => {
  if (tableExistsCache != null) return tableExistsCache;
  const { error } = await getSupabaseClient()
    .from("company_outreach")
    .select("id")
    .limit(1);
  tableExistsCache = !missingTable(error);
  return tableExistsCache;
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

const parseStoredOutreach = (
  stored: unknown,
): Record<string, CompanyOutreach[]> => {
  if (!stored || typeof stored !== "object") return {};
  const result: Record<string, CompanyOutreach[]> = {};
  for (const [companyId, entries] of Object.entries(
    stored as Record<string, unknown>,
  )) {
    if (!Array.isArray(entries)) continue;
    result[companyId] = entries.filter(isStoredEntry).map((entry) => ({
      ...entry,
      company_id: entry.company_id ?? companyId,
    }));
  }
  return result;
};

const isStoredEntry = (entry: unknown): entry is CompanyOutreach => {
  if (!entry || typeof entry !== "object") return false;
  const value = entry as CompanyOutreach;
  return (
    value.id != null &&
    isOutreachPersonKey(value.reached_out_by) &&
    isOutreachMethod(value.method) &&
    typeof value.reached_out_at === "string"
  );
};

export const loadStoredCompanyOutreach = async (): Promise<
  Record<string, CompanyOutreach[]>
> => {
  const config = await readConfiguration();
  return parseStoredOutreach(config.companyOutreach);
};

const saveStoredCompanyOutreach = async (
  stored: Record<string, CompanyOutreach[]>,
) => {
  const config = await readConfiguration();
  const { error } = await getSupabaseClient()
    .from("configuration")
    .update({ config: { ...config, companyOutreach: stored } })
    .eq("id", 1);
  if (error) throw error;
};

const fromTableRow = (row: Record<string, unknown>): CompanyOutreach | null => {
  if (
    row.id == null ||
    row.company_id == null ||
    !isOutreachPersonKey(row.reached_out_by) ||
    !isOutreachMethod(row.method) ||
    typeof row.reached_out_at !== "string"
  ) {
    return null;
  }
  return {
    id: row.id as Identifier,
    company_id: row.company_id as Identifier,
    reached_out_by: row.reached_out_by,
    method: row.method,
    reached_out_at: row.reached_out_at,
  };
};

export const listCompanyOutreach = async (
  companyId?: Identifier,
): Promise<CompanyOutreach[]> => {
  if (await companyOutreachTableExists()) {
    let query = getSupabaseClient()
      .from("company_outreach")
      .select("id, company_id, reached_out_by, method, reached_out_at")
      .order("reached_out_at", { ascending: false });
    if (companyId != null) {
      query = query.eq("company_id", companyId);
    }
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? [])
      .map((row) => fromTableRow(row as Record<string, unknown>))
      .filter((entry): entry is CompanyOutreach => entry != null);
  }

  const stored = await loadStoredCompanyOutreach();
  const entries =
    companyId != null
      ? (stored[String(companyId)] ?? [])
      : Object.values(stored).flat();
  return [...entries].sort(
    (a, b) =>
      new Date(b.reached_out_at).valueOf() -
      new Date(a.reached_out_at).valueOf(),
  );
};

export const createCompanyOutreach = async (
  input: CompanyOutreachInput,
): Promise<CompanyOutreach> => {
  const reached_out_at = input.reached_out_at ?? new Date().toISOString();
  if (await companyOutreachTableExists()) {
    const { data, error } = await getSupabaseClient()
      .from("company_outreach")
      .insert({
        company_id: input.company_id,
        reached_out_by: input.reached_out_by,
        method: input.method,
        reached_out_at,
      })
      .select("id, company_id, reached_out_by, method, reached_out_at")
      .single();
    if (error) throw error;
    const entry = fromTableRow(data as Record<string, unknown>);
    if (!entry) throw new Error("Could not save outreach");
    return entry;
  }

  const stored = await loadStoredCompanyOutreach();
  const entry: CompanyOutreach = {
    id: crypto.randomUUID(),
    company_id: input.company_id,
    reached_out_by: input.reached_out_by,
    method: input.method,
    reached_out_at,
  };
  const key = String(input.company_id);
  stored[key] = [entry, ...(stored[key] ?? [])];
  await saveStoredCompanyOutreach(stored);
  return entry;
};

export const deleteCompanyOutreach = async (id: Identifier) => {
  if (await companyOutreachTableExists()) {
    const { error } = await getSupabaseClient()
      .from("company_outreach")
      .delete()
      .eq("id", id);
    if (error) throw error;
    return;
  }

  const stored = await loadStoredCompanyOutreach();
  for (const [companyId, entries] of Object.entries(stored)) {
    stored[companyId] = entries.filter(
      (entry) => String(entry.id) !== String(id),
    );
  }
  await saveStoredCompanyOutreach(stored);
};

export const groupOutreachByCompany = (entries: CompanyOutreach[]) => {
  const grouped: Record<string, CompanyOutreach[]> = {};
  for (const entry of entries) {
    const key = String(entry.company_id);
    grouped[key] = grouped[key] ? [...grouped[key], entry] : [entry];
  }
  return grouped;
};
