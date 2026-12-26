import { test, expect, type Page } from "@playwright/test";
import { db } from "../src/lib/db";
import { login } from "./utils";

async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
}
test("宽屏、平板与手机书城：轮播、搜索、分类、榜单、最近更新", async ({
  page,
}) => {
  for (const width of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("雾山行");
    await fits(page);
  }
  await page.getByRole("button", { name: "下一本" }).click();
  await expect(page.locator("h1")).toHaveText("午夜来电");
  await page.getByRole("searchbox").fill("林序");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.locator(".book-tile")).toHaveCount(1);
  await expect(page.locator(".book-tile")).toContainText("星海回声");
  await page.getByText("清除搜索", { exact: false }).click();
  await page.locator(".filters").getByText("科幻").click();
  const published = await db.book.count({
    where: {
      category: "科幻",
      hidden: false,
      chapters: { some: { liveId: { not: null } } },
    },
  });
  await expect(page.locator(".book-tile")).toHaveCount(published);
  await expect(
    page.locator(".book-tile").filter({ hasNotText: "科幻" }),
  ).toHaveCount(0);
  for (const label of ["排行榜", "最近更新"]) {
    await page.getByRole("navigation").getByText(label).click();
    await expect(page.locator("h1")).toHaveText(label);
    await fits(page);
  }
});
test("手机游客阅读、主题保持、切章、本地续读", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator(".hero h1 a").click();
  await expect(page.locator(".book-detail")).toBeVisible();
  const detail = page.url();
  await page.getByText("开始阅读").click();
  await expect(page.locator("article")).toContainText("陆青");
  await fits(page);
  await page.getByText("夜间").click();
  await page.getByText("设置").click();
  await page.getByLabel("字号").press("ArrowRight");
  await page.getByLabel("关闭").click();
  await expect(page.locator("article")).toHaveCSS("font-size", "21px");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("h1")).toContainText("第2章");
  await expect(page.locator(".reader")).toHaveClass(/dark/);
  await page.getByText("目录", { exact: true }).click();
  await page
    .getByRole("dialog")
    .getByText("山河入梦", { exact: false })
    .click();
  await expect(page.locator("h1")).toContainText("第3章");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some(
          (k) =>
            k.startsWith("shiye:guest") &&
            JSON.parse(localStorage[k]).number === 3,
        ),
      ),
    )
    .toBe(true);
  await page.goto(detail);
  await expect(page.locator(".book-detail .primary")).toContainText(
    "续读第 3 章",
  );
});
test("作品详情页与阅读页均可一键复制整章正文", async ({
  page,
  context,
  request,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator(".hero h1 a").click();
  await expect(page.locator(".book-detail")).toBeVisible();
  await fits(page);
  const bookId = new URL(page.url()).pathname.split("/").pop()!;

  const badNum = await request.get(`/api/books/${bookId}/chapters/0`);
  expect(badNum.status()).toBe(400);
  const missing = await request.get(`/api/books/${bookId}/chapters/9999`);
  expect(missing.status()).toBe(404);

  const detailCopy = page.getByRole("button", { name: "复制第1章" });
  await detailCopy.click();
  await expect(detailCopy).toContainText("已复制");
  const copiedFromDetail = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  expect(copiedFromDetail).toContain("第1章　");
  expect(copiedFromDetail).toContain("陆青");

  await page.getByText("开始阅读").click();
  await expect(page.locator("article")).toContainText("陆青");
  await fits(page);
  const readerCopy = page.getByRole("button", { name: "复制本章" });
  await readerCopy.click();
  await expect(readerCopy).toContainText("已复制");
  const copiedFromReader = await page.evaluate(() =>
    navigator.clipboard.readText(),
  );
  expect(copiedFromReader).toBe(copiedFromDetail);
});
test("读者注册、收藏、权限隔离与两台设备间段落续读", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 720 });
  await login(page, "读者小舟", "reader-password", true);
  await page.goto("/admin");
  await expect(page.getByText("书城管理")).toHaveCount(0);
  await page.goto("/");
  await page.locator(".hero h1 a").click();
  await page.getByText("加入书架").click();
  await expect(page.getByText("已在书架")).toBeVisible();
  await page.getByText("开始阅读").click();
  await expect(page.locator("article p").first()).toBeVisible();
  const where = { user: { name: "读者小舟" }, book: { externalId: "fog" } };
  await expect.poll(() => db.progress.count({ where })).toBe(1);
  await page.evaluate(() => scrollTo(0, 850));
  await expect
    .poll(async () => (await db.progress.findFirst({ where }))?.paragraph ?? 0)
    .toBeGreaterThan(1);
  const desktop = await browser.newPage({
    baseURL,
    viewport: { width: 1280, height: 700 },
  });
  try {
    await login(desktop, "读者小舟", "reader-password");
    await desktop.goto("/shelf");
    await desktop.locator(".book-tile").click();
    await desktop.getByText("续读第 1 章").click();
    await expect
      .poll(() => desktop.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    await fits(desktop);
  } finally {
    await desktop.close();
  }
});
