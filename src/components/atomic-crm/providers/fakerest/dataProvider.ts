import {
  withLifecycleCallbacks,
  type CreateParams,
  type DataProvider,
  type Identifier,
  type ResourceCallbacks,
  type UpdateParams,
} from "ra-core";
import fakeRestDataProvider from "ra-data-fakerest";

import type {
  Company,
  Consultant,
  Contact,
  ContactNote,
  Deal,
  DealNote,
  KnowledgeBaseFile,
  Sale,
  SalesFormData,
  SearchResourceName,
  SearchResult,
  SignUpData,
  Tag,
  Task,
} from "../../types";
import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { defaultNoteStatuses } from "../../root/defaultConfiguration";
import {
  getFileCategory,
  getStoredMimeType,
} from "../../knowledgeBase/fileTypes";
import { getActivityLog } from "../commons/activity";
import { getCompanyAvatar } from "../commons/getCompanyAvatar";
import { getContactAvatar } from "../commons/getContactAvatar";
import { mergeContacts } from "../commons/mergeContacts";
import { getSearchResults } from "./search";
import type { CrmDataProvider } from "../types";
import {
  authProvider as defaultAuthProvider,
  USER_STORAGE_KEY,
} from "./authProvider";
import generateData from "./dataGenerator";
import type { Db } from "./dataGenerator/types";
import { withSupabaseFilterAdapter } from "./internal/supabaseAdapter";
import {
  attachOutreachToCompanies,
  companyMatchesOutreach,
  paginateRecords,
  sortCompaniesByLastOutreach,
  splitOutreachFilters,
  type CompanyOutreach,
  type CompanyOutreachInput,
} from "../../companies/outreach";

const TASK_MARKED_AS_DONE = "TASK_MARKED_AS_DONE";
const TASK_MARKED_AS_UNDONE = "TASK_MARKED_AS_UNDONE";
const TASK_DONE_NOT_CHANGED = "TASK_DONE_NOT_CHANGED";

const processCompanyLogo = async (params: any) => {
  let logo = params.data.logo;
  if (params.data.logo === undefined) return params;

  if (typeof logo !== "object" || logo === null || !logo.src) {
    logo = await getCompanyAvatar(params.data);
  } else if (logo.rawFile instanceof File) {
    logo = { src: logo.src, title: logo.title };
  }

  return {
    ...params,
    data: {
      ...params.data,
      logo,
    },
  };
};

const stripRawFile = (avatar: any) =>
  avatar?.rawFile instanceof File
    ? { src: avatar.src, title: avatar.title }
    : avatar;

async function processContactAvatar(
  params: UpdateParams<Contact>,
): Promise<UpdateParams<Contact>>;

async function processContactAvatar(
  params: CreateParams<Contact>,
): Promise<CreateParams<Contact>>;

async function processContactAvatar(
  params: CreateParams<Contact> | UpdateParams<Contact>,
): Promise<CreateParams<Contact> | UpdateParams<Contact>> {
  const { data } = params;
  if (data.avatar?.rawFile instanceof File) {
    // A picture the user just picked: its src is already a data URL
    const { src, title } = data.avatar;
    return { ...params, data: { ...data, avatar: { src, title } } };
  }
  if (data.avatar?.src || !data.email_jsonb || !data.email_jsonb.length) {
    return params;
  }
  const avatarUrl = await getContactAvatar(data);

  // Clone the data and modify the clone
  const newData = { ...data, avatar: { src: avatarUrl || undefined } };

  return { ...params, data: newData };
}

async function fetchAndUpdateCompanyData(
  params: UpdateParams<Contact>,
  dataProvider: DataProvider,
): Promise<UpdateParams<Contact>>;

async function fetchAndUpdateCompanyData(
  params: CreateParams<Contact>,
  dataProvider: DataProvider,
): Promise<CreateParams<Contact>>;

async function fetchAndUpdateCompanyData(
  params: CreateParams<Contact> | UpdateParams<Contact>,
  dataProvider: DataProvider,
): Promise<CreateParams<Contact> | UpdateParams<Contact>> {
  const { data } = params;
  const newData = { ...data };

  if (!newData.company_id) {
    return params;
  }

  const { data: company } = await dataProvider.getOne("companies", {
    id: newData.company_id,
  });

  if (!company) {
    return params;
  }

  newData.company_name = company.name;
  return { ...params, data: newData };
}

export interface CreateFakeRestDataProviderOptions {
  db?: Db;
  latency?: number;
  authProvider?: Pick<typeof defaultAuthProvider, "getIdentity">;
  silent?: boolean;
}

const processConfigLogo = (logo: any): string =>
  typeof logo === "string" ? logo : (logo?.src ?? "");

const preserveAttachmentMimeType = <
  NoteType extends { attachments?: Array<{ rawFile?: File; type?: string }> },
>(
  note: NoteType,
): NoteType => ({
  ...note,
  attachments: (note.attachments ?? []).map((attachment) => ({
    ...attachment,
    type: attachment.type ?? attachment.rawFile?.type,
  })),
});

export const createDataProvider = ({
  db = generateData(),
  latency = 300,
  authProvider,
  silent = false,
}: CreateFakeRestDataProviderOptions = {}): CrmDataProvider => {
  const baseDataProvider = fakeRestDataProvider(db, !silent, latency);
  let taskUpdateType = TASK_DONE_NOT_CHANGED;
  let companiesToUpdate:
    { increment?: Identifier; decrement?: Identifier } | undefined = undefined;
  let contactStatusChanged = false;
  const getIdentity = async () =>
    authProvider?.getIdentity?.() ?? defaultAuthProvider.getIdentity?.();

  const updateCompany = async (
    companyId: Identifier,
    updateFn: (company: Company) => Partial<Company>,
  ) => {
    const { data: company } = await dataProvider.getOne<Company>("companies", {
      id: companyId,
    });

    return await dataProvider.update("companies", {
      id: companyId,
      data: {
        ...updateFn(company),
      },
      previousData: company,
    });
  };

  // Mirror the on_contact_status_changed database trigger
  const syncCompanyStatus = async ({ company_id, status }: Contact) => {
    if (company_id == null || !status) return;
    await updateCompany(company_id, () => ({ status }));
  };

  const dataProviderWithCustomMethod: CrmDataProvider = {
    ...baseDataProvider,
    async getOne(resource: string, params: any) {
      const result = await baseDataProvider.getOne(resource, params);
      if (resource !== "companies") return result;
      return {
        data: attachFakeOutreach([result.data], db)[0],
      };
    },
    async getMany(resource: string, params: any) {
      if (resource === "tags" || resource === "contacts") {
        // like PostgREST, ignore unknown ids (a deleted tag may still be in cached contacts,
        // a deleted contact in the recently viewed contacts)
        const { data } = await baseDataProvider.getList(resource, {
          filter: { id_eq_any: params.ids },
          pagination: { page: 1, perPage: params.ids.length },
          sort: { field: "id", order: "ASC" },
        });
        return { data };
      }
      return baseDataProvider.getMany(resource, params);
    },
    async getList(resource: string, params: any) {
      if (resource === "companies") {
        return listFakeCompaniesWithOutreach(baseDataProvider, db, params);
      }
      if (resource === "activity_log") {
        const { filter = {}, pagination } = params;
        const all = await getActivityLog(
          withSupabaseFilterAdapter(baseDataProvider),
          filter.company_id,
          filter.sales_id,
        );
        const { page, perPage } = pagination;
        const start = (page - 1) * perPage;
        return { data: all.slice(start, start + perPage), total: all.length };
      }
      const hasStatusAndLocation =
        resource === "companies" || resource === "consultants";
      if (hasStatusAndLocation && params.sort?.field === "status") {
        // Mirror companies_summary.status_rank: configured order, unset last.
        const { data: all } = await baseDataProvider.getList<Company>(
          resource,
          { ...params, pagination: { page: 1, perPage: 100000 } },
        );
        const { data: configuration } = await baseDataProvider.getOne(
          "configuration",
          { id: 1 },
        );
        const statuses: { value: string }[] =
          configuration?.config?.noteStatuses ?? defaultNoteStatuses;
        const rank = (company: Company) =>
          statuses.findIndex((status) => status.value === company.status);
        const direction = params.sort.order === "DESC" ? -1 : 1;
        const sorted = [...all].sort((a, b) => {
          const [rankA, rankB] = [rank(a), rank(b)];
          if (rankA === -1 || rankB === -1) {
            return Number(rankA === -1) - Number(rankB === -1);
          }
          return (rankA - rankB) * direction;
        });
        const { page, perPage } = params.pagination;
        const start = (page - 1) * perPage;
        return {
          data: sorted.slice(start, start + perPage),
          total: all.length,
        };
      }
      if (hasStatusAndLocation && params.sort?.field === "location") {
        // Mirror the Supabase provider: by state, then city, unset last.
        const { data: all } = await baseDataProvider.getList<Company>(
          resource,
          {
            ...params,
            sort: { field: "id", order: "ASC" },
            pagination: { page: 1, perPage: 100000 },
          },
        );
        const direction = params.sort.order === "DESC" ? -1 : 1;
        const compare = (a?: string | null, b?: string | null) =>
          a && b ? a.localeCompare(b) * direction : Number(!a) - Number(!b);
        const sorted = [...all].sort(
          (a, b) =>
            compare(a.state_abbr, b.state_abbr) || compare(a.city, b.city),
        );
        const { page, perPage } = params.pagination;
        const start = (page - 1) * perPage;
        return {
          data: sorted.slice(start, start + perPage),
          total: all.length,
        };
      }
      return baseDataProvider.getList(resource, params);
    },
    unarchiveDeal: async (deal: Deal) => {
      // get all deals where stage is the same as the deal to unarchive
      const { data: deals } = await baseDataProvider.getList<Deal>("deals", {
        filter: { stage: deal.stage },
        pagination: { page: 1, perPage: 1000 },
        sort: { field: "index", order: "ASC" },
      });

      // set index for each deal starting from 1, if the deal to unarchive is found, set its index to the last one
      const updatedDeals = deals.map((d, index) => ({
        ...d,
        index: d.id === deal.id ? 0 : index + 1,
        archived_at: d.id === deal.id ? null : d.archived_at,
      }));

      return await Promise.all(
        updatedDeals.map((updatedDeal) =>
          dataProvider.update("deals", {
            id: updatedDeal.id,
            data: updatedDeal,
            previousData: deals.find((d) => d.id === updatedDeal.id),
          }),
        ),
      );
    },
    signUp: async ({
      email,
      password,
      first_name,
      last_name,
    }: SignUpData): Promise<{
      id: string;
      email: string;
      password: string;
    }> => {
      const user = await baseDataProvider.create("sales", {
        data: {
          email,
          first_name,
          last_name,
        },
      });

      return {
        ...user.data,
        password,
      };
    },
    salesCreate: async ({ ...data }: SalesFormData): Promise<Sale> => {
      const response = await dataProvider.create("sales", {
        data: {
          ...data,
          password: "new_password",
        },
      });

      return response.data;
    },
    salesUpdate: async (
      id: Identifier,
      data: Partial<Omit<SalesFormData, "password">>,
    ): Promise<Sale> => {
      const { data: previousData } = await dataProvider.getOne<Sale>("sales", {
        id,
      });

      if (!previousData) {
        throw new Error("User not found");
      }

      const { data: sale } = await dataProvider.update<Sale>("sales", {
        id,
        data,
        previousData,
      });
      return { ...sale, user_id: sale.id.toString() };
    },
    isInitialized: async (): Promise<boolean> => {
      const sales = await dataProvider.getList<Sale>("sales", {
        filter: {},
        pagination: { page: 1, perPage: 1 },
        sort: { field: "id", order: "ASC" },
      });
      if (sales.data.length === 0) {
        return false;
      }
      return true;
    },
    updatePassword: async (id: Identifier): Promise<true> => {
      const currentUser = await getIdentity();
      if (!currentUser) {
        throw new Error("User not found");
      }
      const { data: previousData } = await dataProvider.getOne<Sale>("sales", {
        id: currentUser.id,
      });

      if (!previousData) {
        throw new Error("User not found");
      }

      await dataProvider.update("sales", {
        id,
        data: {
          password: "demo_newPassword",
        },
        previousData,
      });

      return true;
    },
    globalSearch: async (
      query: string,
      resources: readonly SearchResourceName[],
      maxResults: number,
    ): Promise<SearchResult[]> => {
      return getSearchResults(
        withSupabaseFilterAdapter(baseDataProvider),
        query,
        resources,
        maxResults,
      );
    },
    mergeContacts: async (sourceId: Identifier, targetId: Identifier) => {
      return mergeContacts(sourceId, targetId, baseDataProvider);
    },
    uploadKnowledgeBaseFile: async (file: File): Promise<KnowledgeBaseFile> => {
      const mimeType = getStoredMimeType(file.type);
      const { data } = await baseDataProvider.create<KnowledgeBaseFile>(
        "knowledge_base_files",
        {
          data: {
            created_at: new Date().toISOString(),
            name: file.name,
            category: getFileCategory(file),
            mime_type: mimeType,
            size: file.size,
            path: URL.createObjectURL(new Blob([file], { type: mimeType })),
            sales_id: (await getIdentity())?.id,
          },
        },
      );
      return data;
    },
    getKnowledgeBaseFileUrls: async ({ path }: KnowledgeBaseFile) => ({
      view: path,
      download: path,
    }),
    getConfiguration: async (): Promise<ConfigurationContextValue> => {
      const { data } = await baseDataProvider.getOne("configuration", {
        id: 1,
      });
      return (data?.config as ConfigurationContextValue) ?? {};
    },
    updateConfiguration: async (
      config: ConfigurationContextValue,
    ): Promise<ConfigurationContextValue> => {
      const { data: prev } = await baseDataProvider.getOne("configuration", {
        id: 1,
      });
      await baseDataProvider.update("configuration", {
        id: 1,
        data: { config },
        previousData: prev,
      });
      return config;
    },
    getCompanyOutreach: async (companyId: Identifier) =>
      (db.company_outreach ?? [])
        .filter((entry) => String(entry.company_id) === String(companyId))
        .sort(
          (a, b) =>
            new Date(b.reached_out_at).valueOf() -
            new Date(a.reached_out_at).valueOf(),
        ),
    createCompanyOutreach: async (input: CompanyOutreachInput) => {
      const entry: CompanyOutreach = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        company_id: input.company_id,
        reached_out_by: input.reached_out_by,
        method: input.method,
        reached_out_at: input.reached_out_at ?? new Date().toISOString(),
      };
      db.company_outreach = [...(db.company_outreach ?? []), entry];
      return entry;
    },
    deleteCompanyOutreach: async (id: Identifier) => {
      db.company_outreach = (db.company_outreach ?? []).filter(
        (entry) => String(entry.id) !== String(id),
      );
    },
  };

  const dataProvider = withLifecycleCallbacks(
    withSupabaseFilterAdapter(dataProviderWithCustomMethod),
    [
      {
        resource: "configuration",
        beforeUpdate: async (params) => {
          const config = params.data.config;
          if (config) {
            config.lightModeLogo = processConfigLogo(config.lightModeLogo);
            config.darkModeLogo = processConfigLogo(config.darkModeLogo);
          }
          return params;
        },
      },
      {
        resource: "sales",
        beforeCreate: async (params) => {
          const { data } = params;
          // If administrator role is not set, we simply set it to false
          if (data.administrator == null) {
            data.administrator = false;
          }
          return params;
        },
        afterSave: async (data) => {
          // Since the current user is stored in localStorage in fakerest authProvider
          // we need to update it to keep information up to date in the UI
          const currentUser = await getIdentity();
          if (currentUser?.id === data.id) {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data));
          }
          return data;
        },
        beforeDelete: async (params) => {
          if (params.meta?.identity?.id == null) {
            throw new Error("Identity MUST be set in meta");
          }

          const newSaleId = params.meta.identity.id as Identifier;

          const [companies, contacts, contactNotes, deals] = await Promise.all([
            dataProvider.getList("companies", {
              filter: { sales_id: params.id },
              pagination: {
                page: 1,
                perPage: 10_000,
              },
              sort: { field: "id", order: "ASC" },
            }),
            dataProvider.getList("contacts", {
              filter: { sales_id: params.id },
              pagination: {
                page: 1,
                perPage: 10_000,
              },
              sort: { field: "id", order: "ASC" },
            }),
            dataProvider.getList("contact_notes", {
              filter: { sales_id: params.id },
              pagination: {
                page: 1,
                perPage: 10_000,
              },
              sort: { field: "id", order: "ASC" },
            }),
            dataProvider.getList("deals", {
              filter: { sales_id: params.id },
              pagination: {
                page: 1,
                perPage: 10_000,
              },
              sort: { field: "id", order: "ASC" },
            }),
          ]);

          await Promise.all([
            dataProvider.updateMany("companies", {
              ids: companies.data.map((company) => company.id),
              data: {
                sales_id: newSaleId,
              },
            }),
            dataProvider.updateMany("contacts", {
              ids: contacts.data.map((company) => company.id),
              data: {
                sales_id: newSaleId,
              },
            }),
            dataProvider.updateMany("contact_notes", {
              ids: contactNotes.data.map((company) => company.id),
              data: {
                sales_id: newSaleId,
              },
            }),
            dataProvider.updateMany("deals", {
              ids: deals.data.map((company) => company.id),
              data: {
                sales_id: newSaleId,
              },
            }),
          ]);

          return params;
        },
      } satisfies ResourceCallbacks<Sale>,
      {
        resource: "contacts",
        beforeCreate: async (createParams, dataProvider) => {
          const params = {
            ...createParams,
            data: {
              ...createParams.data,
              first_seen:
                createParams.data.first_seen ?? new Date().toISOString(),
              last_seen:
                createParams.data.last_seen ?? new Date().toISOString(),
            },
          };
          const newParams = await processContactAvatar(params);
          return fetchAndUpdateCompanyData(newParams, dataProvider);
        },
        afterCreate: async (result) => {
          if (result.data.company_id != null) {
            await updateCompany(result.data.company_id, (company) => ({
              nb_contacts: (company.nb_contacts ?? 0) + 1,
            }));
          }
          await syncCompanyStatus(result.data);

          return result;
        },
        beforeUpdate: async (params) => {
          const newParams = await processContactAvatar(params);
          contactStatusChanged =
            params.data.status !== undefined &&
            params.data.status !== params.previousData.status;
          if (params.data.company_id != params.previousData.company_id) {
            companiesToUpdate = {};
            if (params.data.company_id != null) {
              companiesToUpdate.increment = params.data.company_id;
            }
            if (params.previousData.company_id != null) {
              companiesToUpdate.decrement = params.previousData.company_id;
            }
          }

          return fetchAndUpdateCompanyData(newParams, dataProvider);
        },
        afterUpdate: async (result) => {
          if (companiesToUpdate != null) {
            if (companiesToUpdate.increment) {
              await updateCompany(companiesToUpdate.increment, (company) => ({
                nb_contacts: (company.nb_contacts ?? 0) + 1,
              }));
            }
            if (companiesToUpdate.decrement) {
              await updateCompany(companiesToUpdate.decrement, (company) => ({
                nb_contacts: (company.nb_contacts ?? 0) - 1,
              }));
            }
            companiesToUpdate = undefined;
          }
          if (contactStatusChanged) {
            contactStatusChanged = false;
            await syncCompanyStatus(result.data);
          }

          return result;
        },
        afterDelete: async (result) => {
          if (result.data.company_id != null) {
            await updateCompany(result.data.company_id, (company) => ({
              nb_contacts: (company.nb_contacts ?? 1) - 1,
            }));
          }

          return result;
        },
      } satisfies ResourceCallbacks<Contact>,
      {
        resource: "tasks",
        beforeCreate: async (params) => ({
          ...params,
          data: { ...params.data, created_at: new Date().toISOString() },
        }),
        afterCreate: async (result, dataProvider) => {
          // update the task count in the related contact
          const { contact_id } = result.data;
          const { data: contact } = await dataProvider.getOne("contacts", {
            id: contact_id,
          });
          await dataProvider.update("contacts", {
            id: contact_id,
            data: {
              nb_tasks: (contact.nb_tasks ?? 0) + 1,
            },
            previousData: contact,
          });
          return result;
        },
        beforeUpdate: async (params) => {
          const { data, previousData } = params;
          if (previousData.done_date !== data.done_date) {
            taskUpdateType = data.done_date
              ? TASK_MARKED_AS_DONE
              : TASK_MARKED_AS_UNDONE;
          } else {
            taskUpdateType = TASK_DONE_NOT_CHANGED;
          }
          return params;
        },
        afterUpdate: async (result, dataProvider) => {
          // update the contact: if the task is done, decrement the nb tasks, otherwise increment it
          const { contact_id } = result.data;
          const { data: contact } = await dataProvider.getOne("contacts", {
            id: contact_id,
          });
          if (taskUpdateType !== TASK_DONE_NOT_CHANGED) {
            await dataProvider.update("contacts", {
              id: contact_id,
              data: {
                nb_tasks:
                  taskUpdateType === TASK_MARKED_AS_DONE
                    ? (contact.nb_tasks ?? 0) - 1
                    : (contact.nb_tasks ?? 0) + 1,
              },
              previousData: contact,
            });
          }
          return result;
        },
        afterDelete: async (result, dataProvider) => {
          // update the task count in the related contact
          const { contact_id } = result.data;
          if (result.data.done_date) {
            // if the task is done, we don't need to update the contact's nb of active tasks
            return result;
          }
          const { data: contact } = await dataProvider.getOne("contacts", {
            id: contact_id,
          });
          await dataProvider.update("contacts", {
            id: contact_id,
            data: {
              nb_tasks: (contact.nb_tasks ?? 0) - 1,
            },
            previousData: contact,
          });
          return result;
        },
      } satisfies ResourceCallbacks<Task>,
      {
        resource: "companies",
        beforeCreate: async (params) => {
          const createParams = await processCompanyLogo(params);

          return {
            ...createParams,
            data: {
              ...createParams.data,
              created_at: new Date().toISOString(),
            },
          };
        },
        beforeUpdate: async (params) => {
          return await processCompanyLogo(params);
        },
        afterUpdate: async (result, dataProvider) => {
          // get all contacts of the company and for each contact, update the company_name
          const { id, name } = result.data;
          const { data: contacts } = await dataProvider.getList("contacts", {
            filter: { company_id: id },
            pagination: { page: 1, perPage: 1000 },
            sort: { field: "id", order: "ASC" },
          });

          const contactIds = contacts.map((contact) => contact.id);
          await dataProvider.updateMany("contacts", {
            ids: contactIds,
            data: { company_name: name },
          });
          return result;
        },
      } satisfies ResourceCallbacks<Company>,
      {
        resource: "consultants",
        beforeCreate: async (params) => ({
          ...params,
          data: {
            ...params.data,
            avatar: stripRawFile(params.data.avatar),
            created_at: new Date().toISOString(),
          },
        }),
        beforeUpdate: async (params) =>
          params.data.avatar === undefined
            ? params
            : {
                ...params,
                data: {
                  ...params.data,
                  avatar: stripRawFile(params.data.avatar),
                },
              },
      } satisfies ResourceCallbacks<Consultant>,
      {
        resource: "deals",
        beforeCreate: async (params) => {
          return {
            ...params,
            data: {
              ...params.data,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          };
        },
        afterCreate: async (result) => {
          await updateCompany(result.data.company_id, (company) => ({
            nb_deals: (company.nb_deals ?? 0) + 1,
          }));

          return result;
        },
        beforeUpdate: async (params) => {
          return {
            ...params,
            data: {
              ...params.data,
              updated_at: new Date().toISOString(),
            },
          };
        },
        afterDelete: async (result) => {
          await updateCompany(result.data.company_id, (company) => ({
            nb_deals: (company.nb_deals ?? 1) - 1,
          }));

          return result;
        },
      } satisfies ResourceCallbacks<Deal>,
      {
        resource: "tags",
        afterDelete: async (result, dataProvider) => {
          // remove the deleted tag from all contacts, like the on_tag_deleted DB trigger
          const tagId = result.data.id;
          const { data: contacts } = await dataProvider.getList<Contact>(
            "contacts",
            {
              filter: { "tags@cs": `{${tagId}}` },
              pagination: { page: 1, perPage: 10_000 },
              sort: { field: "id", order: "ASC" },
            },
          );
          await Promise.all(
            contacts.map((contact) =>
              dataProvider.update("contacts", {
                id: contact.id,
                data: { tags: contact.tags.filter((id) => id !== tagId) },
                previousData: contact,
              }),
            ),
          );
          return result;
        },
      } satisfies ResourceCallbacks<Tag>,
      {
        resource: "contact_notes",
        beforeSave: async (params) => preserveAttachmentMimeType(params),
      } satisfies ResourceCallbacks<ContactNote>,
      {
        resource: "deal_notes",
        beforeSave: async (params) => preserveAttachmentMimeType(params),
      } satisfies ResourceCallbacks<DealNote>,
    ],
  ) as CrmDataProvider;

  return dataProvider;
};

const groupFakeOutreach = (db: Db) => {
  const grouped: Record<string, CompanyOutreach[]> = {};
  for (const entry of db.company_outreach ?? []) {
    const key = String(entry.company_id);
    grouped[key] = grouped[key] ? [...grouped[key], entry] : [entry];
  }
  return grouped;
};

const attachFakeOutreach = <T extends { id: Identifier }>(
  records: T[],
  db: Db,
) => attachOutreachToCompanies(records, groupFakeOutreach(db));

const listFakeCompaniesWithOutreach = async (
  baseDataProvider: DataProvider,
  db: Db,
  params: any,
) => {
  const { rest, outreach } = splitOutreachFilters(params.filter ?? {});
  const { data: configuration } = await baseDataProvider.getOne(
    "configuration",
    { id: 1 },
  );
  const statuses: { value: string }[] =
    configuration?.config?.noteStatuses ?? defaultNoteStatuses;
  const { data: all } = await baseDataProvider.getList<Company>("companies", {
    ...params,
    filter: rest,
    sort:
      params.sort?.field === "status" ||
      params.sort?.field === "location" ||
      params.sort?.field === "last_outreach_at"
        ? { field: "id", order: "ASC" }
        : params.sort,
    pagination: { page: 1, perPage: 100000 },
  });
  let records = attachFakeOutreach(all, db).filter((record) =>
    companyMatchesOutreach(record.outreach, outreach),
  );
  const direction = params.sort?.order === "DESC" ? -1 : 1;
  if (params.sort?.field === "status") {
    const rank = (company: Company) =>
      statuses.findIndex((status) => status.value === company.status);
    records = [...records].sort((a, b) => {
      const [rankA, rankB] = [rank(a), rank(b)];
      if (rankA === -1 || rankB === -1) {
        return Number(rankA === -1) - Number(rankB === -1);
      }
      return (rankA - rankB) * direction;
    });
  } else if (params.sort?.field === "location") {
    const compare = (a?: string | null, b?: string | null) =>
      a && b ? a.localeCompare(b) * direction : Number(!a) - Number(!b);
    records = [...records].sort(
      (a, b) => compare(a.state_abbr, b.state_abbr) || compare(a.city, b.city),
    );
  } else if (params.sort?.field === "last_outreach_at") {
    records = sortCompaniesByLastOutreach(records, params.sort.order ?? "DESC");
  } else if (params.sort?.field) {
    const field = params.sort.field as keyof Company;
    records = [...records].sort((a, b) => {
      const aValue = a[field];
      const bValue = b[field];
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return 1;
      if (bValue == null) return -1;
      if (typeof aValue === "string" && typeof bValue === "string") {
        return aValue.localeCompare(bValue) * direction;
      }
      return ((aValue as number) - (bValue as number)) * direction;
    });
  }
  return {
    data: paginateRecords(records, params.pagination),
    total: records.length,
  };
};

export const dataProvider = createDataProvider();
