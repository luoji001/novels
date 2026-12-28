import { db, type Tx } from "./db";
import {
  checkRevision,
  digest,
  metadata,
  nextSlot,
  RuleError,
  submission,
} from "./policy";

export async function lock(tx: Tx, key: string) {
  await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
export function log(tx: Tx, bookId: string, message: string) {
  return tx.syncLog.create({ data: { bookId, message } });
}
async function slotCursor(tx: Tx, bookId: string) {
  const latest = await tx.version.aggregate({
    where: { chapter: { bookId }, stage: "SCHEDULED" },
    _max: { releaseAt: true },
  });
  return new Date(Math.max(Date.now(), +(latest._max.releaseAt ?? 0)));
}
// Explicit admin approval for the initial backlog only. Never batch-approve edits to live prose.
export async function scheduleBacklog(tx: Tx, bookId: string) {
  const { slots } = await tx.book.findUniqueOrThrow({
    where: { id: bookId },
    select: { slots: true },
  });
  const pending = await tx.version.findMany({
    where: { chapter: { bookId, liveId: null }, stage: "PENDING" },
    orderBy: { chapter: { number: "asc" } },
    select: { id: true, chapter: { select: { number: true } } },
    take: 100,
  });
  let cursor = await slotCursor(tx, bookId);
  for (const entry of pending) {
    cursor = nextSlot(cursor, slots);
    await tx.version.update({
      where: { id: entry.id },
      data: { stage: "SCHEDULED", releaseAt: cursor },
    });
  }
  if (pending.length)
    await log(tx, bookId, `批量审核排期 ${pending.length} 章，时段 ${slots}`);
  return pending.length;
}
export async function ingestBook(
  source: string,
  externalId: string,
  input: unknown,
) {
  const data = metadata.parse(input);
  const hash = digest(JSON.stringify(data));
  return db.$transaction(async (tx) => {
    await lock(tx, source + ":" + externalId);
    const where = { source_externalId: { source, externalId } };
    const last = await tx.book.findUnique({
      where,
      select: { id: true, revision: true, digest: true },
    });
    if (checkRevision(last, data.revision, hash) === "duplicate")
      return { id: last!.id, duplicate: true };
    const { id } = await tx.book.upsert({
      where,
      create: { source, externalId, ...data, digest: hash },
      update: { ...data, digest: hash },
      select: { id: true },
    });
    await log(tx, id, `同步书籍 v${data.revision}`);
    return { id };
  });
}
export async function ingestChapter(
  bookId: string,
  number: number,
  input: unknown,
) {
  const chapterData = submission.parse(input);
  const { revision, title, content } = chapterData;
  const hash = digest(JSON.stringify([title, content]));
  return db.$transaction(async (tx) => {
    await lock(tx, bookId);
    const book = await tx.book.findUniqueOrThrow({
      where: { id: bookId },
      select: { mode: true, slots: true },
    });
    const chapter = await tx.chapter.upsert({
      where: { bookId_number: { bookId, number } },
      create: { number, bookId },
      update: {},
      include: {
        versions: {
          orderBy: { revision: "desc" },
          take: 1,
          select: { revision: true, digest: true, id: true, stage: true },
        },
      },
    });
    const last = chapter.versions[0] ?? null;
    if (checkRevision(last, revision, hash) === "duplicate") {
      if (
        last &&
        last.stage === "PENDING" &&
        (book.mode === "AUTO" ||
          (book.mode === "TIMED" && Boolean(chapter.liveId)))
      ) {
        const released = await release(tx, last.id, false);
        return { id: last.id, released };
      }
      return { id: last.id, duplicate: true };
    }
    const chapterId = chapter.id;
    await tx.version.updateMany({
      where: { chapterId, stage: { in: ["PENDING", "SCHEDULED"] } },
      data: { stage: "ARCHIVED" },
    });
    let releaseAt: Date | null = null;
    // In AUTO mode, both new chapters and revisions to live chapters publish automatically.
    // In TIMED mode, new chapters enter the scheduled queue while revisions to live chapters replace immediately.
    if (book.mode === "AUTO") {
      releaseAt = new Date();
    } else if (book.mode === "TIMED") {
      releaseAt = chapter.liveId
        ? new Date()
        : nextSlot(await slotCursor(tx, bookId), book.slots);
    }
    const version = await tx.version.create({
      data: {
        chapterId,
        revision,
        title,
        content,
        digest: hash,
        wordCount: [...content.replace(/\s/g, "")].length,
        stage: releaseAt ? "SCHEDULED" : "PENDING",
        releaseAt,
      },
    });
    await log(tx, bookId, `接收第 ${number} 章 v${revision}`);
    if (
      releaseAt &&
      (book.mode === "AUTO" ||
        (book.mode === "TIMED" && Boolean(chapter.liveId)))
    ) {
      await release(tx, version.id, true);
    }
    return { id: version.id };
  });
}

// Call only inside the per-book lock. Re-read stage after waiting for that lock.
export async function release(
  tx: Tx,
  id: string,
  scheduled = false,
  rollback = false,
) {
  const version = await tx.version.findUniqueOrThrow({
    where: { id },
    include: { chapter: true },
  });
  const {
    chapter: { bookId, number, liveId, id: chapterId },
    stage,
  } = version;
  if (
    scheduled &&
    (stage !== "SCHEDULED" ||
      !version.releaseAt ||
      version.releaseAt > new Date())
  )
    return false;
  if (
    rollback
      ? stage !== "ARCHIVED" || !version.published
      : !["PENDING", "SCHEDULED"].includes(stage)
  )
    throw new RuleError("版本状态已改变，请刷新");
  if (
    number > 1 &&
    !(await tx.chapter.findFirst({
      where: { bookId, number: number - 1, liveId: { not: null } },
    }))
  ) {
    if (scheduled) return false;
    throw new RuleError("请先发布上一章");
  }
  if (liveId)
    await tx.version.update({
      where: { id: liveId },
      data: { stage: "ARCHIVED" },
    });
  await tx.version.update({
    where: { id },
    data: { stage: "LIVE", published: true },
  });
  await tx.chapter.update({
    where: { id: chapterId },
    data: { liveId: id, publishedAt: new Date() },
  });
  await log(tx, bookId, `发布第 ${number} 章 v${version.revision}`);
  return true;
}
export async function runDue() {
  const jobs = await db.version.findMany({
    where: { stage: "SCHEDULED", releaseAt: { lte: new Date() } },
    select: { id: true, chapter: { select: { bookId: true } } },
    orderBy: [{ chapter: { bookId: "asc" } }, { chapter: { number: "asc" } }],
  });
  let done = 0;
  for (const job of jobs) {
    const ok = await db.$transaction(async (tx) => {
      await lock(tx, job.chapter.bookId);
      return release(tx, job.id, true);
    });
    if (ok) done++;
  }
  return { checked: jobs.length, done };
}
