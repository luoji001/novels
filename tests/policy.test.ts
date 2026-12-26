import { it, expect } from "vitest";
import {
  checkRevision,
  digest,
  nextSlot,
  submission,
  validSlots,
} from "../src/lib/policy";
import {
  formatChapterText,
  splitChapterParagraphs,
} from "../src/lib/chapter-text";
it("北京时间排期：跨日、同一时段不重复、无须按顺序填写", () => {
  expect(
    nextSlot(new Date("2026-01-01T00:00:00Z"), "20:00,08:00").toISOString(),
  ).toBe("2026-01-01T12:00:00.000Z");
  expect(
    nextSlot(new Date("2026-01-01T12:00:00Z"), "08:00,20:00").toISOString(),
  ).toBe("2026-01-02T00:00:00.000Z");
  expect(validSlots.safeParse("24:23,21:59").success).toBe(false);
});
it("重复、冲突、晚到的旧版本", () => {
  const last = { revision: 2, digest: "b" };
  expect(checkRevision(last, 2, "b")).toBe("duplicate");
  expect(() => checkRevision(last, 2, "a")).toThrow();
  expect(() => checkRevision(last, 1, "a")).toThrow();
  expect(checkRevision(last, 3, "a")).toBe("create");
});
it("未审核或审稿后有改动的正文都不能发布", () => {
  const packet = {
    revision: 1,
    content: "正文",
    contentHash: digest("正文"),
    title: "首章",
    reviewStatus: "passed",
  };
  expect(submission.safeParse(packet).success).toBe(true);
  for (const change of [
    { content: "修改" },
    { reviewStatus: "pending" },
    { reviewStatus: undefined },
    { content: "" },
  ]) {
    expect(submission.safeParse({ ...packet, ...change }).success).toBe(false);
  }
});
it("整章复制格式化：去除多余空行并以双换行拼接标题与正文", () => {
  expect(splitChapterParagraphs("  第一段 \r\n\r\n  第二段\n\n")).toEqual([
    "第一段",
    "第二段",
  ]);
  expect(formatChapterText(3, " 十分之一的反击 ", "第一段\r\n\n第二段")).toBe(
    "第3章　十分之一的反击\n\n第一段\n\n第二段",
  );
  expect(formatChapterText(1, "首章", ["甲", "", " 乙 "])).toBe(
    "第1章　首章\n\n甲\n\n乙",
  );
});
