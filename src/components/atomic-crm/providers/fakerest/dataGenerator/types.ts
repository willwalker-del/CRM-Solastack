import type { CompanyOutreach } from "../../../companies/outreach";
import type {
  Company,
  Consultant,
  Contact,
  ContactNote,
  Deal,
  DealNote,
  KnowledgeBaseFile,
  Sale,
  Tag,
  Task,
} from "../../../types";
import type { ConfigurationContextValue } from "../../../root/ConfigurationContext";

export interface Db {
  companies: Company[];
  consultants: Consultant[];
  company_outreach: CompanyOutreach[];
  contacts: Contact[];
  contact_notes: ContactNote[];
  deals: Deal[];
  deal_notes: DealNote[];
  knowledge_base_files: KnowledgeBaseFile[];
  sales: Sale[];
  tags: Tag[];
  tasks: Task[];
  configuration: Array<{ id: number; config: ConfigurationContextValue }>;
}
