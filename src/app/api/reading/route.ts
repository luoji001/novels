import { viewer } from "@/auth";
import { db } from "@/lib/db";
import { z } from "zod";

const event = z.object({
  bookId: z.string().max(50),
  number: z.number().int().positive().max(9999999),
  paragraph: z.number().int().min(0).max(150000),
  visit: z.boolean(),
});
export async function POST(req: Request) {
  if (req.headers.get("x-reading") !== "1")
    return new Response(null, { status: 403 });
  const data = event.safeParse(await req.json().catch(() => null));
  if (!data.success) return new Response(null, { status: 400 });
  const { bookId, number, paragraph, visit } = data.data;
  const user = await viewer();
  const chapter = await db.chapter.findFirst({
    where: { bookId, number, book: { hidden: false }, liveId: { not: null } },
    select: { id: true },
  });
  if (!chapter) return new Response(null, { status: 404 });
  if (visit) await db.visit.create({ data: { bookId, number } });
  if (user)
    await db.progress.upsert({
      where: { userId_bookId: { userId: user.id, bookId } },
      create: { userId: user.id, bookId, number, paragraph },
      update: { number, paragraph },
    });
  return new Response(null, { status: 204 });
}
