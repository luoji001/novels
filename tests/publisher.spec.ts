import { test, expect } from "@playwright/test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, writeFile, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { digest } from "../src/lib/policy";
import { db } from "../src/lib/db";
import { login } from "./utils";
const headers = { authorization: "Bearer " + process.env.PUBLISHER_TOKEN };
const api = "/api/v1/publisher/books/";
test("定时连载、缺章等待、并发重放和版本冲突", async ({ request, page }) => {
  const url = api + "serial";
  const data = {
    revision: 1,
    title: "远海",
    category: "科幻",
    summary: "未公开",
    author: "灯",
  };
  expect((await request.put(url, { data })).status()).toBe(401);
  const res = await request.put(url, { headers, data });
  const { id } = await res.json();
  await login(page, "admin", process.env.ADMIN_PASSWORD!);
  await page.goto(`/admin?book=${id}`);
  await page.getByLabel("后续新章").selectOption("TIMED");
  await page.getByText("保存设置").click();
  await expect(page.getByRole("status")).toContainText("已保存");
  const submit = (n: number, payload: unknown) =>
    request.put(url + `/chapters/${n}`, { headers, data: payload as object });
  expect(
    (await submit(1, { ...packet("正文"), content: "篡改后" })).status(),
  ).toBe(422);
  const results = await Promise.all(
    [1, 2, 3].map(() => submit(2, packet("第二章", 2))),
  );
  for (const result of results) expect(result.status()).toBe(200);
  const where = { chapter: { bookId: id } };
  expect(await db.version.count({ where })).toBe(1);
  expect((await submit(2, packet("早先版本"))).status()).toBe(409);
  expect((await submit(2, packet("冲突版本", 2))).status()).toBe(409);
  const worker = () =>
    execFileSync("pnpm", ["worker", "--once"], { encoding: "utf8" });
  await db.version.updateMany({ where, data: { releaseAt: new Date(0) } });
  worker();
  expect(await db.version.count({ where: { ...where, stage: "LIVE" } })).toBe(
    0,
  );
  for (const n of [1, 3, 4, 5, 6, 7, 8, 9, 10])
    expect((await submit(n, packet(`正文 ${n}`))).ok()).toBe(true);
  const queued = await db.version.findMany({
    where: { ...where, stage: "SCHEDULED" },
  });
  expect(new Set(queued.map((q) => Number(q.releaseAt))).size).toBe(10);
  worker();
  expect(await db.version.count({ where: { ...where, stage: "LIVE" } })).toBe(
    0,
  );
  await db.version.updateMany({
    where: { ...where, chapter: { bookId: id, number: 1 } },
    data: { releaseAt: new Date(0) },
  });
  worker();
  expect(await db.version.count({ where: { ...where, stage: "LIVE" } })).toBe(
    2,
  );
  expect(
    await db.version.count({ where: { ...where, stage: "SCHEDULED" } }),
  ).toBe(8);
  await page.goto(`/book/${id}`);
  await expect(page.locator(".chapters a")).toHaveCount(2);
  await page.goto(`/book/${id}/3`);
  await expect(page.locator("article")).toHaveCount(0);
});
function packet(content: string, revision = 1) {
  return {
    title: "首章",
    revision,
    content,
    contentHash: digest(content),
    reviewStatus: "passed",
  };
}
test("InkOS 实际写作管线（固定模型输出）→ 10 章存稿 → 公开首章 → 手机阅读", async ({
  page,
  request,
}) => {
  execFileSync(
    "pnpm",
    [
      "--filter",
      "@actalk/inkos-core",
      "exec",
      "vitest",
      "run",
      "longform-harness",
      "-t",
      "keeps ten",
    ],
    {
      cwd: process.env.AGENT_DIR,
      env: { ...process.env, INKOS_TEST_SITE: process.env.PUBLISHER_URL },
      stdio: "inherit",
    },
  );
  const read = async () =>
    (await request.get(api + "ten-chapters/manifest", { headers })).json();
  const manifest = await read();
  expect(manifest.chapters).toHaveLength(10);
  expect(
    manifest.chapters.every((c: { stage: string }) => c.stage === "PENDING"),
  ).toBe(true);
  await login(page, "admin", process.env.ADMIN_PASSWORD!);
  await page.goto(`/admin?book=${manifest.id}`);
  const first = page.locator("form.admin-row").filter({ hasText: "第1章" });
  await first.getByText("立即发布").click();
  await expect.poll(async () => (await read()).chapters[0].live).toBe(1);
  await page.getByLabel("确认通过", { exact: false }).check();
  await page.getByText("批量排期").click();
  await expect(page.getByRole("status")).toHaveText("已排期 9 章");
  const rest = (await read()).chapters
    .slice(1)
    .map((c: { releaseAt: string }) => Date.parse(c.releaseAt));
  expect(
    rest.every(
      (time: number, i: number) =>
        time > Date.now() && (i === 0 || time > rest[i - 1]),
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/book/${manifest.id}`);
  await expect(page.locator(".chapters a")).toHaveCount(1);
  await page.getByText("开始阅读").click();
  await expect(page.locator("article p")).toContainText("Day 1.");
  await expect(page.getByText("下一章")).toHaveCount(0);
});
test("Agent CLI 推送、失败补发、去重、审核、版本回滚和下架", async ({
  page,
  request,
}, info) => {
  const root = info.outputPath("workspace");
  const source = join(root, "works", "bridge", "source");
  const dir = join(source, "chapters");
  await mkdir(dir, { recursive: true });
  await writeFile(
    join(source, "book.json"),
    JSON.stringify({
      id: "bridge",
      title: "跨海之桥",
      genre: "历史",
      language: "zh",
      chapterWordCount: 3000,
    }),
  );
  await writeFile(
    join(source, "publisher.json"),
    JSON.stringify({
      author: "过客",
      cover: "front.webp",
      summary: "测试书籍",
    }),
  );
  await copyFile("public/art/city.webp", join(source, "front.webp"));
  const chapter = async (content: string, reviewed = content) => {
    await writeFile(join(dir, "0001_渡口.md"), `# 第1章 渡口\n\n${content}\n`);
    const index = [
      {
        number: 1,
        title: "渡口",
        observations: [],
        reviewedContentHash: digest(reviewed),
      },
    ];
    await writeFile(join(dir, "index.json"), JSON.stringify(index));
  };
  const sync = (code = 0, flags: string[] = [], bad = false) => {
    const proc = spawnSync(
      process.execPath,
      ["scripts/publish-sync.mjs", "--dir", root, "--book", "bridge", ...flags],
      {
        encoding: "utf8",
        cwd: process.env.AGENT_DIR,
        env: bad
          ? { ...process.env, PUBLISHER_TOKEN: "a".repeat(48) }
          : process.env,
      },
    );
    expect(proc.status, proc.stderr).toBe(code);
    return code !== 1 ? JSON.parse(proc.stdout) : null;
  };
  await chapter("第一版的秘密渡口");
  sync(1, [], true);
  expect(sync(0, ["--retry"]).sent).toBe(3);
  expect(sync().unchanged).toBe(3);
  expect(sync(0, ["--whole"]).sent).toBe(3);
  expect(
    await db.version.count({
      where: { chapter: { book: { externalId: "bridge" } } },
    }),
  ).toBe(1);
  const manifest = async () =>
    (await request.get(api + "bridge/manifest", { headers })).json();
  const { id, chapters } = await manifest();
  expect(chapters[0].stage).toBe("PENDING");
  const url = `/book/${id}`;
  expect((await request.get(`/api/cover/${id}`)).status()).toBe(404);
  await page.goto(url + "/1");
  await expect(page.getByText("第一版的秘密渡口")).toHaveCount(0);
  await login(page, "admin", process.env.ADMIN_PASSWORD!);
  const admin = `/admin?book=${id}`;
  await page.goto(admin);
  await page.getByText("预览", { exact: false }).first().click();
  await expect(page.locator(".preview")).toContainText("第一版的秘密渡口");
  await page.getByText("立即发布").click();
  await expect(page.getByRole("status")).toHaveText("已发布");
  expect(
    (await request.get(`/api/cover/${id}`)).headers()["content-type"],
  ).toBe("image/webp");
  await page.goto(url + "/1");
  await expect(page.locator("article p")).toHaveText("第一版的秘密渡口");
  await chapter("修订版的渡口", "第一版的秘密渡口");
  expect(sync(2).blocked).toHaveLength(1);
  await chapter("修订版的渡口");
  expect(sync().sent).toBe(1);
  expect((await manifest()).chapters[0]).toMatchObject({
    live: 1,
    revision: 2,
    stage: "PENDING",
  });
  await page.goto(admin);
  await page.getByText("立即发布").click();
  await expect(page.getByText("回滚此版")).toBeVisible();
  await page.getByText("回滚此版").click();
  await expect.poll(async () => (await manifest()).chapters[0].live).toBe(1);
  // Switch to AUTO mode: updating an already-live chapter replaces immediately without manual confirmation
  await page.getByLabel("后续新章").selectOption("AUTO");
  await page.getByText("保存设置").click();
  await expect(page.getByRole("status")).toContainText("已保存");
  await chapter("自动替换后的渡口");
  expect(sync().sent).toBe(1);
  expect((await manifest()).chapters[0]).toMatchObject({
    live: 3,
    revision: 3,
    stage: "LIVE",
  });
  await page.goto(url + "/1");
  await expect(page.locator("article p")).toHaveText("自动替换后的渡口");
  await page.goto(admin);
  await page.getByLabel("整书下架").check();
  await page.getByText("保存设置").click();
  await expect.poll(async () => (await manifest()).hidden).toBe(true);
  await page.goto(url + "/1");
  await expect(page.locator("article")).toHaveCount(0);
});
