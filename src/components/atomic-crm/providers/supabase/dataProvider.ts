import { supabaseDataProvider } from "ra-supabase-core";
import {
  HttpError,
  withLifecycleCallbacks,
  type DataProvider,
  type GetListParams,
  type Identifier,
  type ResourceCallbacks,
  type SortPayload,
} from "ra-core";
import type {
  ContactNote,
  Deal,
  DealNote,
  KnowledgeBaseFile,
  RAFile,
  Sale,
  SalesFormData,
  SearchResourceName,
  SearchResult,
  SignUpData,
} from "../../types";
import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { ATTACHMENTS_BUCKET, getSafeContentType } from "../commons/attachments";
import { config } from "../../root/config";
import {
  getFileCategory,
  getFileExtension,
  getStoredMimeType,
  KNOWLEDGE_BASE_BUCKET,
} from "../../knowledgeBase/fileTypes";
import { getIsInitialized } from "./authProvider";
import { searchDealCategories } from "./searchDealCategories";
import { getSupabaseClient } from "./supabase";
import {
  companyNextActionColumnsExist,
  hasNextActionFields,
  mergeCompanyNextAction,
  mergeCompanyNextActions,
  pickNextAction,
  saveCompanyNextAction,
  stripNextActionFields,
  type CompanyNextAction,
} from "./companyNextActions";
import {
  createCompanyOutreach,
  deleteCompanyOutreach,
  groupOutreachByCompany,
  listCompanyOutreach,
} from "./companyOutreach";
import {
  attachOutreachToCompanies,
  companyMatchesOutreach,
  hasOutreachFilter,
  paginateRecords,
  sortCompaniesByLastOutreach,
  splitOutreachFilters,
  type CompanyOutreachInput,
} from "../../companies/outreach";

let pendingCompanyNextAction: CompanyNextAction | null = null;

const getBaseDataProvider = () =>
  supabaseDataProvider({
    instanceUrl: config.supabaseUrl!,
    apiKey: config.supabasePublishableKey!,
    supabaseClient: getSupabaseClient(),
    sortOrder: "asc,desc.nullslast" as any,
  });

const processCompanyLogo = async (params: any) => {
  const logo = params.data.logo;

  if (logo?.rawFile instanceof File) {
    await uploadToBucket(logo);
  }

  return {
    ...params,
    data: {
      ...params.data,
      logo,
    },
  };
};

const processContactAvatar = async <T extends { data: any }>(
  params: T,
): Promise<T> => {
  const avatar = params.data.avatar;

  if (avatar?.rawFile instanceof File) {
    await uploadToBucket(avatar);
  }

  return params;
};

const mergeCompaniesOutreach = async <T extends { id: Identifier }>(
  records: T[],
) => {
  const grouped = groupOutreachByCompany(await listCompanyOutreach());
  return attachOutreachToCompanies(records, grouped);
};

const mergeCompanyOutreach = async <T extends { id: Identifier }>(
  record: T,
) => {
  const grouped = groupOutreachByCompany(await listCompanyOutreach(record.id));
  return attachOutreachToCompanies([record], grouped)[0];
};

const listCompaniesWithOutreach = async (
  baseDataProvider: DataProvider,
  params: GetListParams,
) => {
  const { rest, outreach } = splitOutreachFilters(
    (params.filter ?? {}) as Record<string, unknown>,
  );
  const outreachSort = params.sort?.field === "last_outreach_at";
  const needsFullScan = hasOutreachFilter(outreach) || outreachSort;
  const listParams = {
    ...params,
    filter: rest,
    sort:
      params.sort && !outreachSort
        ? getCompanySort(params.sort)
        : outreachSort
          ? { field: "name", order: "ASC" as const }
          : params.sort,
    pagination: needsFullScan ? { page: 1, perPage: 10000 } : params.pagination,
  };
  const { data, ...restResult } = await baseDataProvider.getList(
    "companies_summary",
    listParams,
  );
  const records = await mergeCompaniesOutreach(
    await mergeCompanyNextActions(
      data.map(({ status_rank: _, ...record }: any) => record),
    ),
  );
  if (!needsFullScan) {
    return { ...restResult, data: records };
  }
  const filtered = records.filter((record) =>
    companyMatchesOutreach(record.outreach, outreach),
  );
  const sorted = outreachSort
    ? sortCompaniesByLastOutreach(filtered, params.sort?.order ?? "DESC")
    : filtered;
  return {
    data: paginateRecords(sorted, params.pagination),
    total: sorted.length,
  };
};

const getCompanySort = (sort: SortPayload): SortPayload => {
  switch (sort.field) {
    case "status":
      // Sort statuses in their configured order, not alphabetically.
      return { ...sort, field: "status_rank" };
    case "location": {
      // By state, then city. The provider appends the direction to the last
      // column only, so the first one carries its own.
      const direction = sort.order === "DESC" ? "desc.nullslast" : "asc";
      return { ...sort, field: `state_abbr.${direction},city` };
    }
    default:
      return sort;
  }
};

const getDataProviderWithCustomMethods = () => {
  const baseDataProvider = getBaseDataProvider();

  return {
    ...baseDataProvider,
    async getList(resource: string, params: GetListParams) {
      if (resource === "companies" || resource === "consultants") {
        if (resource === "companies") {
          return listCompaniesWithOutreach(baseDataProvider, params);
        }
        const listParams = params.sort
          ? { ...params, sort: getCompanySort(params.sort) }
          : params;
        const { data, ...rest } = await baseDataProvider.getList(
          `${resource}_summary`,
          listParams,
        );
        const records = data.map(
          ({ status_rank: _, ...record }: any) => record,
        );
        return {
          ...rest,
          data: records,
        };
      }
      if (resource === "contacts") {
        return baseDataProvider.getList("contacts_summary", params);
      }
      if (resource === "activity_log") {
        const { data, total } = await baseDataProvider.getList(
          "activity_log",
          params,
        );
        // Rename snake_case view columns to camelCase to match Activity type
        return {
          data: data.map((row: any) => ({
            ...row,
            contactNote: row.contact_note ?? undefined,
            dealNote: row.deal_note ?? undefined,
            contact_note: undefined,
            deal_note: undefined,
          })),
          total,
        };
      }

      return baseDataProvider.getList(resource, params);
    },
    async getOne(resource: string, params: any) {
      if (resource === "companies" || resource === "consultants") {
        const { data } = await baseDataProvider.getOne(
          `${resource}_summary`,
          params,
        );
        const { status_rank: _, ...record } = data;
        return {
          data:
            resource === "companies"
              ? await mergeCompanyOutreach(await mergeCompanyNextAction(record))
              : record,
        };
      }
      if (resource === "contacts") {
        return baseDataProvider.getOne("contacts_summary", params);
      }

      return baseDataProvider.getOne(resource, params);
    },
    async getMany(resource: string, params: any) {
      const result = await baseDataProvider.getMany(resource, params);
      if (resource !== "companies") return result;
      return {
        ...result,
        data: await mergeCompaniesOutreach(
          await mergeCompanyNextActions(result.data),
        ),
      };
    },

    async signUp({ email, password, first_name, last_name }: SignUpData) {
      const response = await getSupabaseClient().auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name,
            last_name,
          },
        },
      });

      if (!response.data?.user || response.error) {
        console.error("signUp.error", response.error);
        throw new Error(response?.error?.message || "Failed to create account");
      }

      // Update the is initialized cache
      (getIsInitialized as any)._is_initialized_cache = true;

      return {
        id: response.data.user.id,
        email,
        password,
      };
    },
    async salesCreate(body: SalesFormData) {
      const { data, error } = await getSupabaseClient().functions.invoke<{
        data: Sale;
      }>("users", {
        method: "POST",
        body,
      });

      if (!data || error) {
        console.error("salesCreate.error", error);
        const errorDetails = await (async () => {
          try {
            return (await error?.context?.json()) ?? {};
          } catch {
            return {};
          }
        })();
        throw Object.assign(
          new Error(errorDetails?.message || "Failed to create the user"),
          { code: errorDetails?.code, email: errorDetails?.email },
        );
      }

      return data.data;
    },
    async salesUpdate(
      id: Identifier,
      data: Partial<Omit<SalesFormData, "password">>,
    ) {
      const {
        email,
        secondary_emails,
        first_name,
        last_name,
        administrator,
        avatar,
        disabled,
      } = data;

      const { data: updatedData, error } =
        await getSupabaseClient().functions.invoke<{
          data: Sale;
        }>("users", {
          method: "PATCH",
          body: {
            sales_id: id,
            email,
            secondary_emails,
            first_name,
            last_name,
            administrator,
            disabled,
            avatar,
          },
        });

      if (!updatedData || error) {
        console.error("salesUpdate.error", error);
        const errorDetails = await (async () => {
          try {
            return (await error?.context?.json()) ?? {};
          } catch {
            return {};
          }
        })();
        throw Object.assign(
          new Error(
            errorDetails?.message || "Failed to update account manager",
          ),
          { code: errorDetails?.code, email: errorDetails?.email },
        );
      }

      return updatedData.data;
    },
    async updatePassword(id: Identifier) {
      const { data: passwordUpdated, error } =
        await getSupabaseClient().functions.invoke<boolean>("update_password", {
          method: "PATCH",
          body: {
            sales_id: id,
          },
        });

      if (!passwordUpdated || error) {
        console.error("update_password.error", error);
        throw new Error("Failed to update password");
      }

      return passwordUpdated;
    },
    async unarchiveDeal(deal: Deal) {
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
          baseDataProvider.update("deals", {
            id: updatedDeal.id,
            data: updatedDeal,
            previousData: deals.find((d) => d.id === updatedDeal.id),
          }),
        ),
      );
    },
    async isInitialized() {
      return getIsInitialized();
    },
    async globalSearch(
      query: string,
      resources: readonly SearchResourceName[],
      maxResults: number,
    ): Promise<SearchResult[]> {
      const { data, error, status } = await getSupabaseClient().rpc(
        "global_search",
        { query, resources, max_results: maxResults },
      );
      if (error) {
        console.error("global_search.error", error);
        // the status lets authProvider.checkError log out an expired session
        throw new HttpError("Failed to search", status, error);
      }
      return data ?? [];
    },
    async mergeContacts(sourceId: Identifier, targetId: Identifier) {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "merge_contacts",
        {
          method: "POST",
          body: { loserId: sourceId, winnerId: targetId },
        },
      );

      if (error) {
        console.error("merge_contacts.error", error);
        throw new Error("Failed to merge contacts");
      }

      return data;
    },
    async uploadKnowledgeBaseFile(file: File): Promise<KnowledgeBaseFile> {
      const bucket = getSupabaseClient().storage.from(KNOWLEDGE_BASE_BUCKET);
      const extension = getFileExtension(file.name);
      const path = `${crypto.randomUUID()}${extension && `.${extension}`}`;
      const mimeType = getStoredMimeType(file.type);

      // supabase-js uploads a File with its own type and ignores the
      // contentType option, so wrap it in a Blob of the safe type.
      const { error } = await bucket.upload(
        path,
        new Blob([file], { type: mimeType }),
      );
      if (error) {
        console.error("uploadKnowledgeBaseFile.error", error);
        // The storage API may answer 400 with the real status in statusCode
        const { status, statusCode } = error as {
          status?: number;
          statusCode?: string;
        };
        throw new HttpError(
          "Failed to upload the file",
          Number(statusCode) || status || 500,
          error,
        );
      }

      try {
        const { data } = await baseDataProvider.create<KnowledgeBaseFile>(
          "knowledge_base_files",
          {
            data: {
              name: file.name,
              category: getFileCategory(file),
              mime_type: mimeType,
              size: file.size,
              path,
            },
          },
        );
        return data;
      } catch (error) {
        // Don't leave a file that no one can see in the storage
        await bucket.remove([path]);
        throw error;
      }
    },
    async getKnowledgeBaseFileUrls(
      file: KnowledgeBaseFile,
    ): Promise<{ view: string; download: string }> {
      const bucket = getSupabaseClient().storage.from(KNOWLEDGE_BASE_BUCKET);
      const expiresIn = 60 * 60 * 4; // long enough to watch a video
      const [view, download] = await Promise.all([
        bucket.createSignedUrl(file.path, expiresIn),
        bucket.createSignedUrl(file.path, expiresIn, { download: file.name }),
      ]);
      if (view.error || download.error) {
        console.error(
          "getKnowledgeBaseFileUrls.error",
          view.error ?? download.error,
        );
        throw new Error("Failed to open the file");
      }
      return {
        view: view.data.signedUrl,
        download: download.data.signedUrl,
      };
    },
    async getConfiguration(): Promise<ConfigurationContextValue> {
      const { data } = await baseDataProvider.getOne("configuration", {
        id: 1,
      });
      return (data?.config as ConfigurationContextValue) ?? {};
    },
    async updateConfiguration(
      config: ConfigurationContextValue,
    ): Promise<ConfigurationContextValue> {
      const { data } = await baseDataProvider.update("configuration", {
        id: 1,
        data: { config },
        previousData: { id: 1 },
      });
      return data.config as ConfigurationContextValue;
    },
    async getCompanyOutreach(companyId: Identifier) {
      return listCompanyOutreach(companyId);
    },
    async createCompanyOutreach(input: CompanyOutreachInput) {
      return createCompanyOutreach(input);
    },
    async deleteCompanyOutreach(id: Identifier) {
      await deleteCompanyOutreach(id);
    },
  } satisfies DataProvider;
};

export type CrmDataProvider = ReturnType<
  typeof getDataProviderWithCustomMethods
>;

const processConfigLogo = async (logo: any): Promise<string> => {
  if (typeof logo === "string") return logo;
  if (logo?.rawFile instanceof File) {
    await uploadToBucket(logo);
    return logo.src;
  }
  return logo?.src ?? "";
};

const lifeCycleCallbacks: ResourceCallbacks[] = [
  {
    resource: "knowledge_base_files",
    beforeGetList: async (params) => applyFullTextSearch(["name"])(params),
    afterDelete: async (result) => {
      const { error } = await getSupabaseClient()
        .storage.from(KNOWLEDGE_BASE_BUCKET)
        .remove([result.data.path]);
      if (error) {
        // The file is already gone for the users: only its storage is wasted
        console.error("deleteKnowledgeBaseFile.error", error);
      }
      return result;
    },
  },
  {
    resource: "configuration",
    beforeUpdate: async (params) => {
      const config = params.data.config;
      if (config) {
        config.lightModeLogo = await processConfigLogo(config.lightModeLogo);
        config.darkModeLogo = await processConfigLogo(config.darkModeLogo);
        const { data: previous } = await getSupabaseClient()
          .from("configuration")
          .select("config")
          .eq("id", 1)
          .single();
        if (
          previous?.config?.companyNextActions &&
          !config.companyNextActions
        ) {
          config.companyNextActions = previous.config.companyNextActions;
        }
        if (previous?.config?.companyOutreach && !config.companyOutreach) {
          config.companyOutreach = previous.config.companyOutreach;
        }
      }
      return params;
    },
  },
  {
    resource: "contact_notes",
    beforeSave: async (data: ContactNote, _, __) => {
      if (data.attachments) {
        data.attachments = await Promise.all(
          data.attachments.map((fi) => uploadToBucket(fi)),
        );
      }
      return data;
    },
  },
  {
    resource: "deal_notes",
    beforeSave: async (data: DealNote, _, __) => {
      if (data.attachments) {
        data.attachments = await Promise.all(
          data.attachments.map((fi) => uploadToBucket(fi)),
        );
      }
      return data;
    },
  },
  {
    resource: "sales",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["first_name", "last_name"])(params);
    },
    beforeSave: async (data: Sale, _, __) => {
      if (data.avatar) {
        await uploadToBucket(data.avatar);
      }
      return data;
    },
  },
  {
    resource: "contacts",
    beforeGetList: async (params) => {
      return applyFullTextSearch([
        "first_name",
        "last_name",
        "company_name",
        "title",
        "email",
        "phone",
        "background",
      ])(params);
    },
    beforeCreate: processContactAvatar,
    beforeUpdate: processContactAvatar,
  },
  {
    resource: "companies",
    beforeGetList: async (params) => {
      return applyFullTextSearch([
        "name",
        "phone_number",
        "website",
        "zipcode",
        "city",
        "state_abbr",
      ])(params);
    },
    beforeCreate: async (params) => {
      const createParams = await processCompanyLogo(params);
      const useColumns = await companyNextActionColumnsExist();
      pendingCompanyNextAction = useColumns
        ? null
        : pickNextAction(createParams.data);
      const data = useColumns
        ? createParams.data
        : stripNextActionFields(createParams.data);

      return {
        ...createParams,
        data: {
          created_at: new Date().toISOString(),
          ...data,
        },
      };
    },
    afterCreate: async (result) => {
      if (pendingCompanyNextAction && result.data?.id != null) {
        await saveCompanyNextAction(result.data.id, pendingCompanyNextAction);
        pendingCompanyNextAction = null;
      }
      return {
        ...result,
        data: await mergeCompanyNextAction(result.data),
      };
    },
    beforeUpdate: async (params) => {
      const updateParams = await processCompanyLogo(params);
      if (
        (await companyNextActionColumnsExist()) ||
        !hasNextActionFields(updateParams.data)
      ) {
        pendingCompanyNextAction = null;
        return updateParams;
      }
      pendingCompanyNextAction = pickNextAction(updateParams.data);
      return {
        ...updateParams,
        data: stripNextActionFields(updateParams.data),
      };
    },
    afterUpdate: async (result) => {
      if (pendingCompanyNextAction && result.data?.id != null) {
        await saveCompanyNextAction(result.data.id, pendingCompanyNextAction);
        pendingCompanyNextAction = null;
      }
      return {
        ...result,
        data: await mergeCompanyNextAction(result.data),
      };
    },
  },
  {
    resource: "consultants",
    beforeGetList: async (params) => {
      return applyFullTextSearch([
        "name",
        "organization",
        "specialty",
        "phone_number",
        "website",
        "zipcode",
        "city",
        "state_abbr",
      ])(params);
    },
    beforeCreate: processContactAvatar,
    beforeUpdate: processContactAvatar,
  },
  {
    resource: "contacts_summary",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["first_name", "last_name"])(params);
    },
  },
  {
    resource: "deals",
    beforeGetList: async (params, dataProvider) => {
      return searchDealCategories(
        applyFullTextSearch(["name", "description"])(params),
        params.filter?.q,
        dataProvider,
      );
    },
  },
];

export const getDataProvider = () => {
  if (!window._atomicCrmConfig) {
    throw new Error(
      "config.js is not loaded: index.html must load it before the app. See https://marmelab.com/atomic-crm/doc/developers/upgrade/",
    );
  }
  if (!config.supabaseUrl) {
    throw new Error(
      "Please set the VITE_SUPABASE_URL environment variable (or supabaseUrl in config.js)",
    );
  }
  if (!config.supabasePublishableKey) {
    throw new Error(
      "Please set the VITE_SB_PUBLISHABLE_KEY environment variable (or supabasePublishableKey in config.js)",
    );
  }
  return withLifecycleCallbacks(
    getDataProviderWithCustomMethods(),
    lifeCycleCallbacks,
  ) as CrmDataProvider;
};

const applyFullTextSearch = (columns: string[]) => (params: GetListParams) => {
  if (!params.filter?.q) {
    return params;
  }
  const { q, ...filter } = params.filter;
  return {
    ...params,
    filter: {
      ...filter,
      "@or": columns.reduce((acc, column) => {
        if (column === "email")
          return {
            ...acc,
            [`email_fts@ilike`]: q,
          };
        if (column === "phone")
          return {
            ...acc,
            [`phone_fts@ilike`]: q,
          };
        else
          return {
            ...acc,
            [`${column}@ilike`]: q,
          };
      }, {}),
    },
  };
};

const uploadToBucket = async (fi: RAFile) => {
  if (!fi.src.startsWith("blob:") && !fi.src.startsWith("data:")) {
    // Sign URL check if path exists in the bucket
    if (fi.path) {
      const { error } = await getSupabaseClient()
        .storage.from(ATTACHMENTS_BUCKET)
        .createSignedUrl(fi.path, 60);

      if (!error) {
        return fi;
      }
    }
  }

  const dataContent = fi.src
    ? await fetch(fi.src)
        .then((res) => {
          if (res.status !== 200) {
            return null;
          }
          return res.blob();
        })
        .catch(() => null)
    : fi.rawFile;

  if (dataContent == null) {
    // We weren't able to download the file from its src (e.g. user must be signed in on another website to access it)
    // or the file has no content (not probable)
    // In that case, just return it as is: when trying to download it, users should be redirected to the other website
    // and see they need to be signed in. It will then be their responsibility to upload the file back to the note.
    return fi;
  }

  // Never let the uploaded file pick the type it is served with (e.g. an SVG
  // running a script): the bucket rejects every type a browser can run.
  // supabase-js uploads a Blob with its own type and ignores the contentType
  // option, so the content is wrapped in a Blob of the safe type.
  const contentType = getSafeContentType(dataContent.type || fi.rawFile?.type);
  const file = fi.rawFile;
  const fileParts = file.name.split(".");
  const fileExt = fileParts.length > 1 ? `.${file.name.split(".").pop()}` : "";
  const fileName = `${Math.random()}${fileExt}`;
  const filePath = `${fileName}`;
  const { error: uploadError } = await getSupabaseClient()
    .storage.from(ATTACHMENTS_BUCKET)
    .upload(filePath, new Blob([dataContent], { type: contentType }));

  if (uploadError) {
    console.error("uploadError", uploadError);
    throw new Error("Failed to upload attachment");
  }

  const { data } = getSupabaseClient()
    .storage.from(ATTACHMENTS_BUCKET)
    .getPublicUrl(filePath);

  fi.path = filePath;
  fi.src = data.publicUrl;

  // save MIME type
  fi.type = contentType;

  return fi;
};
