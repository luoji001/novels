import { cache } from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { viewer } from "@/auth";
import Reader from "@/components/Reader";
import "./reader.css";

type Props = { params: Promise<{ id: string; number: string }> };
const load = cache(async (id: string, n: string) => {
  if (!/^[1-9]\d{0,6}$/.test(n)) notFound();
  const number = Number(n);
  const chapter = await db.chapter.findFirst({
    where: {
      bookId: id,
      number,
      book: { hidden: false },
      liveId: { not: null },
    },
    select: {
      number: true,
      live: { select: { content: true, title: true } },
      book: {
        select: {
          title: true,
          chapters: {
            where: { liveId: { not: null } },
            orderBy: { number: "asc" },
            select: { number: true, live: { select: { title: true } } },
          },
        },
      },
    },
  });
  if (!chapter?.live) notFound();
  return { ...chapter, live: chapter.live };
});
export async function generateMetadata({ params }: Props) {
  const { id, number } = await params;
  const { book, live } = await load(id, number);
  return { title: `${book.title} · 第${number}章 ${live.title}` };
}
export default async function Read({ params }: Props) {
  const { id, number: n } = await params;
  const [{ number, live, book }, user] = await Promise.all([
    load(id, n),
    viewer(),
  ]);
  const progress = user
    ? await db.progress.findUnique({
        where: { userId_bookId: { userId: user.id, bookId: id } },
      })
    : null;
  return (
    <Reader
      key={`${id}-${n}`}
      id={id}
      number={number}
      title={live.title}
      name={book.title}
      contents={book.chapters.map((c) => ({
        number: c.number,
        title: c.live!.title,
      }))}
      paragraphs={live.content
        .split(/\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean)}
      saved={
        user ? (progress?.number === number ? progress.paragraph : 0) : null
      }
    />
  );
}
