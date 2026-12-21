"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Feather } from "lucide-react";
import type { Card } from "@/lib/books";
export function Feature({ books }: { books: Card[] }) {
  const [index, setIndex] = useState(0);
  const b = books[index % books.length];
  if (!b) return null;
  const url = b.coverRevision
    ? `/api/cover/${b.id}?v=${b.coverRevision}`
    : `/art/${b.artwork ?? "fog"}.webp`;
  return (
    <section className="hero" style={{ backgroundImage: `url(${url})` }}>
      <div className="hero-info">
        <span>
          <Feather size={16} /> 今日精选
        </span>
        <h1>
          <Link href={`/book/${b.id}`}>{b.title}</Link>
        </h1>
        <div>
          {b.author} 著　·　{b.category}　·　共 {b._count.chapters} 章
        </div>
        <p>{b.summary || "打开第一章，开始阅读。"}</p>
        <Link className="primary" href={`/book/${b.id}/1`}>
          立即阅读 <ArrowRight size={17} />
        </Link>
      </div>
      {books.length > 1 && (
        <div className="switcher">
          {books.map((book, i) => (
            <button
              key={book.id}
              className={i === index ? "chosen" : ""}
              onClick={() => setIndex(i)}
              aria-label={`推荐：${book.title}`}
            />
          ))}
          <button
            onClick={() => setIndex((index + books.length - 1) % books.length)}
            aria-label="上一本"
          >
            <ChevronLeft size={19} />
          </button>
          <button
            onClick={() => setIndex((index + 1) % books.length)}
            aria-label="下一本"
          >
            <ChevronRight size={19} />
          </button>
        </div>
      )}
    </section>
  );
}
