import Link from "next/link";
import { catalog, visible } from "@/lib/books";
import { db } from "@/lib/db";
import { Cards } from "@/components/Books";
export const metadata = { title: "分类书库" };
export default async function Library({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; c?: string; page?: string }>;
}) {
  const params = await searchParams;
  const q = String(params.q ?? "")
    .trim()
    .slice(0, 80);
  const category = String(params.c ?? "").slice(0, 40);
  const page = Math.min(
    50000,
    Math.max(1, Math.floor(Number(params.page) || 1)),
  );
  const [categories, books] = await Promise.all([
    db.book.findMany({
      where: visible,
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
    catalog({ q, category, take: 25, skip: (page - 1) * 24 }),
  ]);
  const url = (c: string, p = 1) =>
    "/library?" + new URLSearchParams({ q, c, page: String(p) });
  return (
    <>
      <h1 className="heading">{q ? `搜索“${q}”` : "分类书库"}</h1>
      <div className="filters">
        {["", ...categories.map((b) => b.category)].map((c) => (
          <Link
            key={c}
            className={c === category ? "selected" : ""}
            href={url(c)}
          >
            {c || "全部"}
          </Link>
        ))}
        {q && <Link href="/library">清除搜索 ×</Link>}
      </div>
      <Cards books={books.slice(0, 24)} />
      <div className="pager">
        {page > 1 && <Link href={url(category, page - 1)}>上一页</Link>}
        {books.length > 24 && (
          <Link href={url(category, page + 1)}>下一页</Link>
        )}
      </div>
    </>
  );
}
