import { viewer } from "@/auth";
import { db } from "@/lib/db";
import { cardFields, visible } from "@/lib/books";
import { Section, Cards } from "@/components/Books";
import Link from "next/link";
export const metadata = { title: "我的书架" };
export default async function Shelf() {
  const user = await viewer();
  if (!user)
    return (
      <div className="empty">
        登录后可以收藏小说并同步进度。{" "}
        <Link href="/login?next=/shelf">去登录 →</Link>
      </div>
    );
  const where = { userId: user.id, book: visible };
  const [shelf, history] = await Promise.all([
    db.shelf.findMany({
      where,
      select: { book: { select: cardFields } },
      orderBy: { createdAt: "desc" },
    }),
    db.progress.findMany({
      where,
      select: { bookId: true, number: true, book: { select: { title: true } } },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
  ]);
  return (
    <>
      <h1 className="heading">我的书架</h1>
      <Cards books={shelf.map((s) => s.book)} />
      <Section title="最近阅读" />
      <div className="chapters">
        {history.map((h) => (
          <Link href={`/book/${h.bookId}/${h.number}`} key={h.bookId}>
            《{h.book.title}》 · 第 {h.number} 章
          </Link>
        ))}
      </div>
      {!history.length && <p>还没有阅读记录。</p>}
    </>
  );
}
