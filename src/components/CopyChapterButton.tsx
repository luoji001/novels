"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { formatChapterText } from "@/lib/chapter-text";
import { copyAsyncText } from "@/lib/clipboard";

type Props = {
  bookId: string;
  number: number;
  title: string;
};

export function CopyChapterButton({ bookId, number, title }: Props) {
  const [state, setState] = useState<"idle" | "loading" | "copied" | "error">(
    "idle",
  );
  const cached = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function handleCopy() {
    if (state === "loading") return;
    if (timer.current) clearTimeout(timer.current);
    setState("loading");
    try {
      const ok = await copyAsyncText(async () => {
        if (cached.current !== null) return cached.current;
        const res = await fetch(
          `/api/books/${encodeURIComponent(bookId)}/chapters/${number}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          number: number;
          title: string;
          content: string;
        };
        const formatted = formatChapterText(
          data.number,
          data.title || title,
          data.content,
        );
        cached.current = formatted;
        return formatted;
      });
      setState(ok ? "copied" : "error");
    } catch {
      setState("error");
    }
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button
      type="button"
      className={`chapter-copy${state === "copied" ? " copied" : ""}${state === "error" ? " failed" : ""}`}
      onClick={handleCopy}
      disabled={state === "loading"}
      aria-label={`复制第${number}章`}
      title={`复制第${number}章全文`}
    >
      {state === "loading" ? (
        <>
          <Loader2 size={13} className="spin" />
          复制中
        </>
      ) : state === "copied" ? (
        <>
          <Check size={13} />
          已复制
        </>
      ) : state === "error" ? (
        <>
          <Copy size={13} />
          失败
        </>
      ) : (
        <>
          <Copy size={13} />
          复制
        </>
      )}
    </button>
  );
}
