import { test, expect } from "@playwright/test";
test("WebKit 手机触屏：选书、沉浸模式、目录和主题", async ({ page }) => {
  await page.goto("/");
  await page.getByText("立即阅读").tap();
  await expect(page.locator("article")).toContainText("陆青");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some((k) => k.startsWith("shiye:guest")),
      ),
    )
    .toBe(true);
  await page.locator("article p").first().tap();
  await expect(page.locator(".reader nav")).toBeHidden();
  await page.locator("article p").first().tap();
  await page.getByText("设置").tap();
  await page.getByRole("dialog").getByText("豆绿").tap();
  await page.getByLabel("关闭").tap();
  await page.locator("nav").getByText("目录").tap();
  await page.getByRole("dialog").getByText("雾门", { exact: false }).tap();
  await expect(page.locator("h1")).toContainText("第2章");
  await expect(page.locator(".reader")).toHaveClass(/green/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
});
