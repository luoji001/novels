import { expect, type Page } from "@playwright/test";
export async function login(
  page: Page,
  name: string,
  password: string,
  register = false,
) {
  await page.goto("/login");
  await page.getByLabel("用户名").fill(name);
  await page.getByLabel("密码").fill(password);
  await page
    .getByRole("button", {
      name: register ? "用以上信息注册" : "登录",
      exact: true,
    })
    .click();
  await expect(page.locator(".profile summary")).toContainText(name);
}
