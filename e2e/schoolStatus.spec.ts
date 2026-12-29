import { expect, test } from "./fixtures";

test("schools can be filtered, sorted and updated by status", async ({
  page,
  isMobile,
  createSales,
  createCompany,
}) => {
  test.skip(isMobile, "The schools list is only available on desktop");

  const sales = await createSales({
    administrator: true,
    email: "john@doe.com",
    first_name: "John",
    last_name: "Doe",
    password: "password",
  });
  await createCompany({
    name: "Alpha",
    salesId: sales.id,
    status: "live-school",
  });
  await createCompany({ name: "Beta", salesId: sales.id, status: "warm" });
  await createCompany({ name: "Gamma", salesId: sales.id, status: "cold" });

  await page.goto("/");
  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Schools" }).click();

  const schools = page.getByRole("link", { name: /^(Alpha|Beta|Gamma)/ });
  await expect(schools).toHaveText([/Alpha/, /Beta/, /Gamma/]);

  await page.getByRole("button", { name: /Sort by/ }).click();
  await page.getByRole("menuitem", { name: /^Status/ }).click();
  await expect(schools).toHaveText([/Gamma/, /Beta/, /Alpha/]);

  await page.getByRole("button", { name: /^Live School/ }).click();
  await expect(schools).toHaveText([/Alpha/]);

  await schools.click();
  await page.getByRole("combobox").filter({ hasText: "Live School" }).click();
  await page.getByRole("option", { name: "Hot" }).click();
  await expect(
    page.getByRole("combobox").filter({ hasText: "Hot" }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("combobox").filter({ hasText: "Hot" }),
  ).toBeVisible();
});
