import Link from "next/link";
import { Flame, ChevronRight } from "lucide-react";
import { bookUrl, catalog, latest } from "@/lib/books";
import { Section, Cards, Updates } from "@/components/Books";
import { Feature } from "@/components/Feature";
export default async function Home() {
  const [books, hot, updates] = await Promise.all([
    catalog({ take: 9 }),
    catalog({ sort: "hot", take: 6 }),
    latest(),
  ]);
  if (!books.length)
    return <div className="empty">书城正在准备新书，敬请期待。</div>;
  return (
    <>
      <div className="lead">
        <Feature books={books.slice(0, 3)} />
        <section className="hot">
          <div>
            <h2>
              <Flame size={21} />
              热读榜
            </h2>
            <Link href="/rank">
              完整榜单
              <ChevronRight size={15} />
            </Link>
          </div>
          <ol>
            {hot.map((b, i) => (
              <li key={b.id}>
                <Link href={bookUrl(b)}>
                  <i>{i + 1}</i>
                  <strong>{b.title}</strong>
                  <small>{b.category}</small>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <Section title="编辑推荐" href="/library" label="全部作品" />
      <Cards books={books.length > 6 ? books.slice(3) : books.slice(0, 6)} />
      <Section title="最近更新" href="/updates" />
      <Updates entries={updates} />
    </>
  );
}
