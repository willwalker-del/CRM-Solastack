import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { EarlyPipeline, WithoutStatus } from "./SchoolPipeline.stories";

describe("SchoolPipeline", () => {
  it("counts the schools at each status and links to them", async () => {
    const screen = await render(<EarlyPipeline />);

    await expect.element(screen.getByText("5 schools")).toBeVisible();
    const cold = screen.getByRole("link", { name: /^Cold/ });
    await expect.element(cold).toHaveTextContent("Cold360%");
    await expect
      .element(cold)
      .toHaveAttribute(
        "href",
        `/companies?filter=${encodeURIComponent('{"status":"cold"}')}`,
      );
    await expect
      .element(screen.getByRole("link", { name: /^Hot/ }))
      .toHaveTextContent("Hot00%");
    await expect.element(screen.getByText("No status")).not.toBeInTheDocument();
  });

  it("sums open deals at full value and leaves lost ones out", async () => {
    const screen = await render(<EarlyPipeline />);

    await expect
      .element(screen.getByRole("link", { name: /Open deals/ }))
      .toHaveTextContent("Open deals: 1 · $500Won: 0 · $0");
  });

  it("shows the schools that have no status", async () => {
    const screen = await render(<WithoutStatus />);

    await expect.element(screen.getByText("No status")).toBeVisible();
  });
});
