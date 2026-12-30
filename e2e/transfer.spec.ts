import { expect, test, type Page } from "@playwright/test";

// Users and balances come from prisma/seed.ts
async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password").fill("pass123");
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.getByText("Balance:")).toBeVisible();
}

async function transferToJohn(page: Page, amount: string) {
  await page.getByLabel("To").selectOption({ label: "John" });
  await page.getByLabel("Value").fill(amount);
  await page.getByRole("button", { name: "Transfer" }).click();
}

test("transfer updates both balances and the history", async ({ page }) => {
  await login(page, "ana@bank.dev");
  await expect(page.getByText("Balance:")).toHaveText("Balance: R$ 1.000,00");

  await transferToJohn(page, "10,50");

  await expect(page.getByRole("status")).toHaveText("Transfer completed");
  await expect(page.getByText("Balance:")).toHaveText("Balance: R$ 989,50");
  await expect(page.getByRole("row", { name: "Ana John R$ 10,50" })).toBeVisible();

  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL("/login");
  await login(page, "john@bank.dev");
  await expect(page.getByText("Balance:")).toHaveText("Balance: R$ 2.010,50");
});

for (const { name, amount, message } of [
  { name: "invalid amount", amount: "abc", message: "The value should be greater than 0" },
  { name: "insufficient funds", amount: "999999", message: "Insufficient funds" },
]) {
  test(`${name} is rejected and keeps the balance`, async ({ page }) => {
    await login(page, "ana@bank.dev");
    const balance = await page.getByText("Balance:").innerText();

    await transferToJohn(page, amount);

    await expect(page.getByRole("status")).toContainText(message);
    await page.reload();
    await expect(page.getByText("Balance:")).toHaveText(balance);
  });
}
