import type { Consultant } from "../../../types";
import type { Db } from "./types";

const consultants = [
  {
    name: "Maya Chen",
    organization: "Brightpath Education",
    specialty: "Curriculum design",
    status: "hot",
    city: "Seattle",
    state_abbr: "WA",
  },
  {
    name: "Daniel Ortiz",
    organization: "Ortiz Advisory",
    specialty: "School finance",
    status: "warm",
    city: "Austin",
    state_abbr: "TX",
  },
  {
    name: "Priya Raman",
    organization: "Northstar Learning",
    specialty: "Enrollment strategy",
    status: "cold",
    city: "Boston",
    state_abbr: "MA",
  },
  {
    name: "Thomas Becker",
    organization: "Becker & Partners",
    specialty: "Education technology",
    status: "in-contract",
    city: "Denver",
    state_abbr: "CO",
  },
];

export const generateConsultants = (db: Db): Consultant[] =>
  consultants.map((consultant, id) => {
    const handle = consultant.name.toLowerCase().replace(" ", ".");
    return {
      ...consultant,
      id,
      email: `${handle}@example.com`,
      phone_number: `555-010${id}`,
      linkedin_url: `https://www.linkedin.com/in/${handle.replace(".", "-")}`,
      country: "USA",
      description: `Advises schools on ${consultant.specialty.toLowerCase()}.`,
      context_links: [],
      sales_id: db.sales[id % db.sales.length].id,
      created_at: new Date(Date.now() - (id + 1) * 86_400_000).toISOString(),
    };
  });
