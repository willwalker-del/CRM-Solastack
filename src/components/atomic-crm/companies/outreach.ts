import type { Identifier } from "ra-core";

export const OUTREACH_METHODS = ["email", "phone"] as const;
export type OutreachMethod = (typeof OUTREACH_METHODS)[number];

export const OUTREACH_TEAM = [
  {
    key: "kai-smith",
    name: "Kai Smith",
    emails: ["malakaimsmith@gmail.com"],
    names: [
      ["Kai", "Smith"],
      ["Malakai", "Smith"],
    ],
  },
  {
    key: "will-walker",
    name: "Will Walker",
    emails: ["will.walker@solastack.com"],
    names: [["Will", "Walker"]],
  },
  {
    key: "seth-copeland",
    name: "Seth Copeland",
    emails: ["seth.copeland@solastack.com"],
    names: [["Seth", "Copeland"]],
  },
  {
    key: "john-bolt",
    name: "John Bolt",
    emails: ["jon.boldt@solastack.com"],
    names: [
      ["John", "Bolt"],
      ["Jon", "Boldt"],
      ["John", "Boldt"],
      ["Jon", "Bolt"],
    ],
  },
] as const;

export type OutreachPersonKey = (typeof OUTREACH_TEAM)[number]["key"];

export type CompanyOutreach = {
  id: Identifier;
  company_id: Identifier;
  reached_out_by: OutreachPersonKey;
  method: OutreachMethod;
  reached_out_at: string;
};

export type CompanyOutreachInput = {
  company_id: Identifier;
  reached_out_by: OutreachPersonKey;
  method: OutreachMethod;
  reached_out_at?: string;
};

export type OutreachFilter = {
  contacted?: "yes" | "no";
  by?: OutreachPersonKey;
  method?: OutreachMethod;
};

export const OUTREACH_FILTER_KEYS = [
  "outreach_contacted",
  "outreach_by",
  "outreach_method",
] as const;

const normalize = (value?: string | null) => (value ?? "").trim().toLowerCase();

export const isOutreachPersonKey = (
  value: unknown,
): value is OutreachPersonKey =>
  OUTREACH_TEAM.some((person) => person.key === value);

export const isOutreachMethod = (value: unknown): value is OutreachMethod =>
  OUTREACH_METHODS.includes(value as OutreachMethod);

export const outreachPersonName = (key?: string | null) =>
  OUTREACH_TEAM.find((person) => person.key === key)?.name ?? key ?? "";

export const matchOutreachPerson = (sale?: {
  email?: string | null;
  first_name?: string | null;
  last_name?: string | null;
}): OutreachPersonKey | undefined => {
  if (!sale) return undefined;
  const email = normalize(sale.email);
  const first = normalize(sale.first_name);
  const last = normalize(sale.last_name);
  return OUTREACH_TEAM.find((person) => {
    if (person.emails.some((candidate) => normalize(candidate) === email)) {
      return true;
    }
    return person.names.some(
      ([personFirst, personLast]) =>
        normalize(personFirst) === first && normalize(personLast) === last,
    );
  })?.key;
};

export const splitOutreachFilters = (filter: Record<string, unknown> = {}) => {
  const rest = { ...filter };
  const outreach: OutreachFilter = {};
  if (rest.outreach_contacted === "yes" || rest.outreach_contacted === "no") {
    outreach.contacted = rest.outreach_contacted;
  }
  if (isOutreachPersonKey(rest.outreach_by)) {
    outreach.by = rest.outreach_by;
  }
  if (isOutreachMethod(rest.outreach_method)) {
    outreach.method = rest.outreach_method;
  }
  for (const key of OUTREACH_FILTER_KEYS) {
    delete rest[key];
  }
  return { rest, outreach };
};

export const hasOutreachFilter = (outreach: OutreachFilter) =>
  Boolean(outreach.contacted || outreach.by || outreach.method);

export const attachOutreachToCompanies = <T extends { id: Identifier }>(
  records: T[],
  grouped: Record<string, CompanyOutreach[]>,
) =>
  records.map((record) => ({
    ...record,
    ...summarizeOutreach(grouped[String(record.id)] ?? []),
  }));

export const summarizeOutreach = (entries: CompanyOutreach[]) => {
  const sorted = [...entries].sort(
    (a, b) =>
      new Date(b.reached_out_at).valueOf() -
      new Date(a.reached_out_at).valueOf(),
  );
  const latest = sorted[0];
  return {
    outreach: sorted,
    last_outreach_at: latest?.reached_out_at ?? null,
    last_outreach_by: latest?.reached_out_by ?? null,
    last_outreach_method: latest?.method ?? null,
  };
};

export const companyMatchesOutreach = (
  entries: CompanyOutreach[] | undefined,
  outreach: OutreachFilter,
) => {
  const list = entries ?? [];
  if (outreach.contacted === "yes" && list.length === 0) return false;
  if (outreach.contacted === "no" && list.length > 0) return false;
  if (outreach.by || outreach.method) {
    return list.some((entry) => {
      if (outreach.by && entry.reached_out_by !== outreach.by) return false;
      if (outreach.method && entry.method !== outreach.method) return false;
      return true;
    });
  }
  return true;
};

export const sortCompaniesByLastOutreach = <
  T extends { last_outreach_at?: string | null; name?: string },
>(
  records: T[],
  order: "ASC" | "DESC" = "DESC",
) => {
  const direction = order === "ASC" ? 1 : -1;
  return [...records].sort((a, b) => {
    const aTime = a.last_outreach_at
      ? new Date(a.last_outreach_at).valueOf()
      : null;
    const bTime = b.last_outreach_at
      ? new Date(b.last_outreach_at).valueOf()
      : null;
    if (aTime == null && bTime == null) {
      return (a.name ?? "").localeCompare(b.name ?? "");
    }
    if (aTime == null) return 1;
    if (bTime == null) return -1;
    return (aTime - bTime) * direction;
  });
};

export const paginateRecords = <T>(
  records: T[],
  pagination?: { page: number; perPage: number },
) => {
  if (!pagination) return records;
  const start = (pagination.page - 1) * pagination.perPage;
  return records.slice(start, start + pagination.perPage);
};
