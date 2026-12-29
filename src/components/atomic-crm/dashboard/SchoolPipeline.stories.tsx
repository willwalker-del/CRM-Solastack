import type { Meta } from "@storybook/react-vite";

import { StoryWrapper, buildCompany, buildDeal } from "@/test/StoryWrapper";
import { SchoolPipeline } from "./SchoolPipeline";

const meta = {
  title: "Atomic CRM/Dashboard/School Pipeline",
} satisfies Meta;

export default meta;

const statuses = ["cold", "cold", "cold", "warm", "live-school"];

export const EarlyPipeline = () => (
  <StoryWrapper
    data={{
      companies: statuses.map((status, id) => buildCompany({ id, status })),
      deals: [
        buildDeal({ id: 1, stage: "opportunity", amount: 500 }),
        buildDeal({ id: 2, stage: "lost", amount: 900 }),
      ],
    }}
  >
    <SchoolPipeline />
  </StoryWrapper>
);

export const WithoutStatus = () => (
  <StoryWrapper
    data={{
      companies: [
        buildCompany({ id: 1, status: "cold" }),
        buildCompany({ id: 2, status: null }),
      ],
    }}
  >
    <SchoolPipeline />
  </StoryWrapper>
);
