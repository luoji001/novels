"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
export const progressKey = (book: string) => "shiye:guest:" + book;
export function Continue({
  id,
  count,
  progress,
}: {
  id: string;
  count: number;
  progress: number | null;
}) {
  const [local, setLocal] = useState(0);
  useEffect(() => {
    try {
      setLocal(
        JSON.parse(localStorage.getItem(progressKey(id)) ?? "null")?.number ??
          0,
      );
    } catch {}
  }, [id]);
  const n = progress ?? local;
  const resume = Number.isInteger(n) && n > 0 && n <= count;
  return (
    <Link className="primary" href={`/book/${id}/${resume ? n : 1}`}>
      <BookOpen size={17} />
      {resume ? `续读第 ${n} 章` : "开始阅读"}
    </Link>
  );
}
