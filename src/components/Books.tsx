import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { bookUrl, type Card, type latest } from "@/lib/books";
import { dateTime } from "@/lib/format";

export function Section({
  title,
  href,
  label = "查看全部",
}: {
  title: string;
  href?: string;
  label?: string;
}) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {href && (
        <Link href={href}>
          {label}
          <ChevronRight size={15} />
        </Link>
      )}
    </div>
  );
}
export function Cover({ book }: { book: Card }) {
  const url = book.coverRevision
    ? `/api/cover/${book.id}?v=${book.coverRevision}`
    : `/art/${book.artwork ?? "peaks"}.webp`;
  return (
    <div
      className={"cover cover-" + book.artwork}
      style={{ backgroundImage: `url('${url}')` }}
      aria-hidden="true"
    >
      {!book.coverRevision && (
        <>
          <b>{book.title.slice(0, 8)}</b>
          <span>{book.author.slice(0, 6)} 著</span>
        </>
      )}
    </div>
  );
}
export function Cards({ books }: { books: Card[] }) {
  if (!books.length) return <p className="empty">这里暂时没有作品</p>;
  return (
    <div className="book-grid">
      {books.map((b) => (
        <Link className="book-tile" key={b.id} href={bookUrl(b)}>
          <Cover book={b} />
          <h3>{b.title}</h3>
          <p>
            {b.author} <span>·</span> {b.category}
          </p>
        </Link>
      ))}
    </div>
  );
}
export function Updates({
  entries,
}: {
  entries: Awaited<ReturnType<typeof latest>>;
}) {
  return (
    <div className="updates">
      {entries.map((e) => (
        <div key={e.id}>
          <span>{e.book.category}</span>
          <Link href={bookUrl(e.book)}>{e.book.title}</Link>
          <Link href={`${bookUrl(e.book)}/${e.number}`}>
            第{e.number}章　{e.live?.title}
          </Link>
          <span>{e.book.author}</span>
          <time>{dateTime(e.publishedAt!)}</time>
        </div>
      ))}
    </div>
  );
}
