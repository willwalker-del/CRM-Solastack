import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";

import {
  AdminAccountManagerFilter,
  NonAdminAccountManagerFilter,
  RequiredFieldsOnly,
} from "./DealList.stories";

describe("DealList", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  it("lets an admin filter the board by account manager instead of only-mine", async () => {
    const screen = await render(<AdminAccountManagerFilter />);

    await expect.element(screen.getByText("Jane deal")).toBeVisible();
    await expect.element(screen.getByText("Marie deal")).toBeVisible();
    await expect
      .element(screen.getByText("Only deals I manage"))
      .not.toBeInTheDocument();

    await screen.getByRole("combobox", { name: "Account manager" }).click();
    await screen.getByRole("option", { name: "Marie Curie" }).click();

    await expect.element(screen.getByText("Jane deal")).not.toBeInTheDocument();

    const clearButton = screen.getByRole("button", { name: "Clear value" });
    await clearButton.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(screen.getByText("Jane deal")).toBeVisible();
    await expect.element(screen.getByText("Marie deal")).toBeVisible();
  });

  it.each(["/deals", "/deals/1/show", "/deals/1"])(
    "shows a deal that only has the fields the database requires at %s",
    async (path) => {
      const screen = await render(<RequiredFieldsOnly path={path} />);

      await expect.element(screen.getByText(/Acme deal/).first()).toBeVisible();
    },
  );

  it("shows only the selected stages", async () => {
    const screen = await render(<AdminAccountManagerFilter />);
    const opportunity = screen.getByRole("region", { name: "Opportunity" });
    const won = screen.getByRole("region", { name: "Won" });
    await expect.element(opportunity).toBeVisible();
    await expect.element(won).toBeVisible();

    await screen.getByRole("button", { name: "Stages" }).click();
    await screen.getByRole("checkbox", { name: "Won" }).click();
    await expect.element(won).not.toBeInTheDocument();
    await expect.element(opportunity).toBeInTheDocument();

    await screen.getByRole("button", { name: "Show only Won" }).click();
    await expect.element(won).toBeInTheDocument();
    await expect.element(opportunity).not.toBeInTheDocument();
    // the last visible stage can't be hidden
    await expect
      .element(screen.getByRole("checkbox", { name: "Won" }))
      .toBeDisabled();

    await screen.getByRole("button", { name: "Show all stages" }).click();
    await expect.element(opportunity).toBeInTheDocument();
  });

  it("keeps the only-mine switch for a user who is not an admin", async () => {
    const screen = await render(<NonAdminAccountManagerFilter />);

    await expect.element(screen.getByText("Only deals I manage")).toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: "Account manager" }))
      .not.toBeInTheDocument();
  });
});
