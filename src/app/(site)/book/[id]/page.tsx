import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { db } from "@/lib/db";
import { visible, cardFields } from "@/lib/books";
import { viewer } from "@/auth";
import { toggleShelf } from "@/app/actions";
import { Cover, Section } from "@/components/Books";
import { Continue } from "@/components/Continue";
import { CopyChapterButton } from "@/components/CopyChapterButton";
const details = cache(async (id: string) => {
  const book = await db.book.findFirst({
    where: { id, ...visible },
    select: {
      ...cardFields,
      chapters: {
        where: { liveId: { not: null } },
        orderBy: { number: "asc" },
        select: {
          number: true,
          live: { select: { title: true, wordCount: true } },
        },
      },
    },
  });
  if (!book) notFound();
  return book;
});
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const book = await details((await params).id);
  return { title: book.title, description: book.summary };
}
export default async function Book({ params }: Props) {
  const { id } = await params;
  const [book, user] = await Promise.all([details(id), viewer()]);
  const where = user
    ? { userId_bookId: { userId: user.id, bookId: id } }
    : null;
  const [shelf, progress] = where
    ? await Promise.all([
        db.shelf.findUnique({ where }),
        db.progress.findUnique({ where }),
      ])
    : [null, null];
  return (
    <>
      <div className="book-detail">
        <Cover book={book} />
        <section>
          <h1>{book.title}</h1>
          <div>
            {book.author} 著　·　{book.category}　·　
            {book.chapters
              .reduce((s, c) => s + c.live!.wordCount, 0)
              .toLocaleString()}{" "}
            字
          </div>
          <p>{book.summary}</p>
          <small>
            {book.source === "demo" ? "本地示例作品" : "AI 辅助创作"}
          </small>
          <form action={toggleShelf.bind(null, id)}>
            <Continue
              id={id}
              count={book.chapters.length}
              progress={user ? (progress?.number ?? 0) : null}
            />
            <button className="secondary">
              {shelf ? (
                <>
                  <BookmarkCheck size={17} />
                  已在书架
                </>
              ) : (
                <>
                  <Bookmark size={17} />
                  加入书架
                </>
              )}
            </button>
          </form>
        </section>
      </div>
      <Section title={`章节目录 · ${book.chapters.length} 章`} />
      <div className="chapters">
        {book.chapters.map((c) => (
          <div className="chapter-row" key={c.number}>
            <Link href={`/book/${id}/${c.number}`}>
              第{c.number}章　{c.live!.title}
            </Link>
            <CopyChapterButton
              bookId={id}
              number={c.number}
              title={c.live!.title}
            />
          </div>
        ))}
      </div>
    </>
  );
}
