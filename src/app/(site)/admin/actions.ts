"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { viewer } from "@/auth";
import { db } from "@/lib/db";
import { lock, log, release, runDue, scheduleBacklog } from "@/lib/publish";
import { RuleError, validSlots } from "@/lib/policy";
const settings = z.object({
  title: z.string().trim().min(1).max(120),
  author: z.string().trim().min(1).max(80),
  category: z.string().trim().min(1).max(40),
  summary: z.string().trim().max(2000),
  featured: z.coerce.number().int().min(0).max(9999),
  mode: z.enum(["AUTO", "MANUAL", "TIMED"]),
  slots: validSlots,
});
export async function edit(form: FormData) {
  if (!(await viewer())?.admin) redirect("/");
  const bookId = String(form.get("bookId") ?? "");
  const action = form.get("action");
  const id = String(form.get("version") ?? "");
  let note = "已保存";
  try {
    if (action === "tick") {
      const { done, checked } = await runDue();
      note = `到期 ${checked} 章，已发布 ${done} 章`;
    } else
      await db.$transaction(async (tx) => {
        await lock(tx, bookId);
        if (action === "backlog") {
          if (!form.has("approved")) throw new RuleError("请先确认待审内容");
          note = `已排期 ${await scheduleBacklog(tx, bookId)} 章`;
          return;
        }
        if (action === "settings") {
          const data = settings.parse(Object.fromEntries(form));
          const hidden = form.has("hidden");
          await tx.book.update({
            where: { id: bookId },
            data: { ...data, hidden },
          });
          await log(
            tx,
            bookId,
            `更新书籍，${hidden ? "已下架" : "允许展示"}，模式 ${data.mode}`,
          );
          return;
        }
        const current = await tx.version.findFirst({
          where: { id, chapter: { bookId } },
          select: {
            stage: true,
            revision: true,
            chapter: { select: { number: true } },
          },
        });
        if (!current) throw new RuleError("版本不存在");
        if (action === "publish" || action === "rollback") {
          await release(tx, id, false, action === "rollback");
          note = "已发布";
          return;
        }
        if (!["PENDING", "SCHEDULED"].includes(current.stage))
          throw new RuleError("状态已改变，请刷新");
        let releaseAt: Date | null = null;
        if (action === "schedule") {
          const when = String(form.get("when"));
          if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(when))
            throw new RuleError("请选择北京时间");
          releaseAt = new Date(`${when}:00+08:00`);
          if (!Number.isFinite(+releaseAt) || +releaseAt <= Date.now())
            throw new RuleError("请选择未来时间");
        } else if (action !== "reject" && action !== "cancel")
          throw new RuleError("未知操作");
        const stage = releaseAt
          ? "SCHEDULED"
          : action === "reject"
            ? "REJECTED"
            : "PENDING";
        await tx.version.update({ where: { id }, data: { stage, releaseAt } });
        await log(
          tx,
          bookId,
          `第 ${current.chapter.number} 章 v${current.revision} → ${stage}`,
        );
      });
  } catch (error) {
    if (error instanceof RuleError) note = error.message;
    else if (error instanceof z.ZodError) note = "请检查书籍资料和发布时间格式";
    else throw error;
  }
  revalidatePath("/", "layout");
  redirect("/admin?" + new URLSearchParams({ book: bookId, note }));
}
