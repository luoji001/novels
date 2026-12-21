import { db } from "@/lib/db";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const book = await db.book.findFirst({
    where: { id, hidden: false, chapters: { some: { liveId: { not: null } } } },
    select: { cover: true },
  });
  if (!book?.cover) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(book.cover), {
    headers: { "content-type": "image/webp", "cache-control": "no-cache" },
  });
}
