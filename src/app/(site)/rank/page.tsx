import Link from "next/link";
import { catalog, bookUrl } from "@/lib/books";
import { Cover } from "@/components/Books";
export const metadata = { title: "排行榜" };
export default async function Rank() {
  const columns = await Promise.all(
    ["hot", "shelf", "new"].map((sort) => catalog({ sort, take: 20 })),
  );
  return (
    <>
      <h1 className="heading">排行榜</h1>
      <div className="ranks">
        {columns.map((books, i) => (
          <section key={i}>
            <h2>{["热读榜", "收藏榜", "新书榜"][i]}</h2>
            {books.map((b, n) => (
              <Link href={bookUrl(b)} key={b.id}>
                <i>{n + 1}</i>
                <Cover book={b} />
                <div>
                  <strong>{b.title}</strong>
                  <p>
                    {b.category} ·{" "}
                    {
                      [
                        `${b._count.visits} 次阅读`,
                        `${b._count.shelf} 人收藏`,
                        b.author,
                      ][i]
                    }
                  </p>
                </div>
              </Link>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
