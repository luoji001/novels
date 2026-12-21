import { latest } from "@/lib/books";
import { Updates } from "@/components/Books";
import Link from "next/link";
export const metadata = { title: "最近更新" };
export default async function Recent({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = Math.min(
    50000,
    Math.max(1, Math.floor(Number((await searchParams).page) || 1)),
  );
  const entries = await latest(31, (page - 1) * 30);
  return (
    <>
      <h1 className="heading">最近更新</h1>
      <Updates entries={entries.slice(0, 30)} />
      <div className="pager">
        {page > 1 && <Link href={`?page=${page - 1}`}>上一页</Link>}
        {entries.length > 30 && <Link href={`?page=${page + 1}`}>下一页</Link>}
      </div>
    </>
  );
}
