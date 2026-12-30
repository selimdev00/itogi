import { test, expect } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("sign-in cannot submit a key before hydration", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("Ключ доступа к демонстрации")).toBeDisabled();
  await expect(page.getByRole("button", { name: /Проверяем/ })).toBeDisabled();
  await expect(page.locator("form")).toHaveAttribute("method", "post");
  const notice = page.locator("form noscript");
  await expect(notice).toBeVisible();
  expect(await notice.textContent()).toBe(
    "Для входа включите JavaScript в браузере.",
  );
  await expect(page).toHaveURL("/");
});
