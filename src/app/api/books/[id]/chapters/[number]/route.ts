import { db } from "@/lib/db";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string; number: string }> },
) {
  const { id, number: rawNumber } = await params;
  if (!/^[1-9]\d{0,6}$/.test(rawNumber))
    return new Response(null, { status: 400 });
  const number = Number(rawNumber);
  const chapter = await db.chapter.findFirst({
    where: {
      bookId: id,
      number,
      book: { hidden: false },
      liveId: { not: null },
    },
    select: {
      number: true,
      live: { select: { title: true, content: true } },
    },
  });
  if (!chapter?.live) return new Response(null, { status: 404 });
  return Response.json(
    {
      number: chapter.number,
      title: chapter.live.title,
      content: chapter.live.content,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
