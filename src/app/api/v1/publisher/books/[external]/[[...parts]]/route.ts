import { timingSafeEqual, createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/lib/db";
import { ingestBook, ingestChapter, lock, log } from "@/lib/publish";
import { checkRevision, externalId, RuleError } from "@/lib/policy";

type Context = { params: Promise<{ external: string; parts?: string[] }> };
const source = "inkos";
const response = (body: unknown, status = 200) =>
  Response.json(body, { status });
async function readBody(req: Request, max: number) {
  const reader = req.body?.getReader();
  if (!reader) throw new RuleError("缺少数据", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new RuleError("上传过大", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
async function handle(request: Request, context: Context) {
  const token = process.env.PUBLISHER_TOKEN;
  const auth = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + token);
  if (
    !token ||
    token.length < 32 ||
    auth.length !== expected.length ||
    !timingSafeEqual(auth, expected)
  )
    return response({ error: "凭证无效" }, 401);
  let bookId: string | undefined;
  try {
    const { external, parts = [] } = await context.params;
    const id = externalId.parse(external);
    const json = async () =>
      JSON.parse((await readBody(request, 800000)).toString("utf8"));
    if (request.method === "PUT" && !parts.length)
      return response(await ingestBook(source, id, await json()));
    const book = await db.book.findUnique({
      where: { source_externalId: { source, externalId: id } },
      select: {
        id: true,
        mode: true,
        hidden: true,
        revision: true,
        coverRevision: true,
      },
    });
    if (!book) return response({ error: "请先同步书籍" }, 404);
    bookId = book.id;
    if (
      request.method === "GET" &&
      parts.length === 1 &&
      ["manifest", "status"].includes(parts[0])
    ) {
      const chapters = await db.chapter.findMany({
        where: { bookId },
        orderBy: { number: "asc" },
        select: {
          number: true,
          live: { select: { revision: true } },
          versions: {
            orderBy: { revision: "desc" },
            take: 1,
            select: {
              revision: true,
              digest: true,
              stage: true,
              releaseAt: true,
            },
          },
        },
      });
      return response({
        ...book,
        chapters: chapters.map((c) => ({
          number: c.number,
          live: c.live?.revision ?? null,
          ...c.versions[0],
        })),
      });
    }
    if (
      request.method === "PUT" &&
      parts.length === 2 &&
      parts[0] === "chapters" &&
      /^[1-9]\d{0,6}$/.test(parts[1])
    ) {
      const result = await ingestChapter(bookId, Number(parts[1]), await json());
      revalidatePath("/", "layout");
      return response(result);
    }
    if (
      request.method === "PUT" &&
      parts.length === 1 &&
      parts[0] === "cover"
    ) {
      const revision = z.coerce
        .number()
        .int()
        .positive()
        .max(2147483647)
        .parse(request.headers.get("x-revision"));
      const input = await readBody(request, 5 * 1024 * 1024);
      const digest = createHash("sha256").update(input).digest("hex");
      const image = sharp(input, { limitInputPixels: 25_000_000 });
      const format = (await image.metadata().catch(() => null))?.format;
      if (!format || !["jpeg", "webp", "png"].includes(format))
        throw new RuleError("仅支持 PNG、JPEG、WebP", 415);
      const bytes = await image
        .rotate()
        .resize(720, 1080, { fit: "inside", withoutEnlargement: true })
        .webp()
        .toBuffer();
      return response(
        await db.$transaction(async (tx) => {
          await lock(tx, book.id);
          const current = await tx.book.findUniqueOrThrow({
            where: { id: book.id },
            select: { coverRevision: true, coverDigest: true },
          });
          if (
            checkRevision(
              {
                revision: current.coverRevision,
                digest: current.coverDigest ?? "",
              },
              revision,
              digest,
            ) === "duplicate"
          )
            return { duplicate: true };
          await tx.book.update({
            where: { id: book.id },
            data: {
              cover: new Uint8Array(bytes),
              coverRevision: revision,
              coverDigest: digest,
            },
          });
          await log(tx, book.id, `更新封面 v${revision}`);
          return { revision };
        }),
      );
    }
    return response({ error: "找不到接口" }, 404);
  } catch (e) {
    const error =
      e instanceof RuleError
        ? e
        : e instanceof z.ZodError || e instanceof SyntaxError
          ? new RuleError("数据格式或审稿校验失败", 422)
          : new RuleError("同步失败", 500);
    if (bookId)
      await log(db, bookId, `失败 ${error.status}：${error.message}`).catch(
        () => {},
      );
    if (error.status === 500)
      console.error("publisher", e instanceof Error ? e.name : "error");
    return response({ error: error.message }, error.status);
  }
}
export { handle as GET, handle as PUT };
