import { expect, test } from "./fixtures";

test("consultants can be added and managed from their tab", async ({
  page,
  isMobile,
  createSales,
}) => {
  test.skip(isMobile, "The header tabs are only available on desktop");

  await createSales({
    administrator: true,
    email: "john@doe.com",
    first_name: "John",
    last_name: "Doe",
    password: "password",
  });

  await page.goto("/");
  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();

  const tabs = page
    .getByRole("navigation")
    .first()
    .getByRole("link", { name: /^(Schools|Consultants|Deals)$/ });
  await expect(tabs).toHaveText(["Schools", "Consultants", "Deals"]);

  await page.getByRole("link", { name: "Consultants" }).click();
  await expect(
    page.getByRole("heading", { name: "No consultants found" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Create Consultant" }).click();
  await page.getByPlaceholder("Consultant name").fill("Jordan Lee");
  await page.getByLabel("Specialty").fill("Curriculum design");
  await page.getByRole("button", { name: "Create Consultant" }).click();
  await expect(page.getByRole("heading", { name: "Jordan Lee" })).toBeVisible();

  await page.getByRole("link", { name: "Edit consultant" }).click();
  await page.getByLabel("Organization").fill("Lee Advisory");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization: Lee Advisory")).toBeVisible();

  await page.getByRole("link", { name: "Consultants" }).click();
  await expect(page.getByRole("link", { name: /Jordan Lee/ })).toBeVisible();
});
