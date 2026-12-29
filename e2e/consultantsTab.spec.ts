import { expect, test } from "./fixtures";

test("the Consultants tab sits between Schools and Deals", async ({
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
});
