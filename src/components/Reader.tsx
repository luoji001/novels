"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  List,
  Settings2,
  Moon,
  Sun,
  X,
} from "lucide-react";
import { progressKey } from "./Continue";
import { formatChapterText } from "@/lib/chapter-text";
import { copyText } from "@/lib/clipboard";
type Props = {
  id: string;
  number: number;
  title: string;
  name: string;
  contents: { number: number; title: string }[];
  paragraphs: string[];
  saved: number | null;
};
const defaults = {
  size: 20,
  height: 1.95,
  gap: 0.9,
  width: 760,
  font: "serif",
  theme: "paper",
};
const themes = { light: "浅色", paper: "纸张", green: "豆绿", dark: "夜间" };
function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
export default function Reader({
  id,
  number,
  title,
  name,
  contents,
  paragraphs,
  saved,
}: Props) {
  const [prefs, set] = useState(defaults);
  const [menu, show] = useState<"settings" | "list" | null>(null);
  const [bars, display] = useState(true);
  const [percent, progress] = useState(0);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLElement>(null);
  const initialized = useRef(false);
  const touch = useRef<[number, number]>([0, 0]);
  const router = useRouter();
  const home = `/book/${id}`;
  const prev = number > 1 ? `${home}/${number - 1}` : null;
  const next = number < contents.length ? `${home}/${number + 1}` : null;
  function update(p: Partial<typeof defaults>) {
    const settings = { ...prefs, ...p };
    set(settings);
    store("shiye:reader", settings);
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        show(null);
        display(true);
        return;
      }
      if (menu || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowLeft" && prev) router.push(prev);
      if (e.key === "ArrowRight" && next) router.push(next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, prev, next, router]);
  useEffect(() => {
    set({ ...defaults, ...read("shiye:reader") });
    const guest = read(progressKey(id));
    const start = saved ?? (guest?.number === number ? guest.paragraph : 0);
    const nodes = ref.current!.querySelectorAll("p");
    let timer: ReturnType<typeof setTimeout>;
    let last = start;
    function save(paragraph: number, visit: boolean) {
      if (!visit && last === paragraph) return;
      last = paragraph;
      if (saved === null) store(progressKey(id), { number, paragraph });
      if (visit || saved !== null)
        void fetch("/api/reading", {
          method: "POST",
          headers: { "content-type": "application/json", "x-reading": "1" },
          body: JSON.stringify({ bookId: id, number, paragraph, visit }),
          keepalive: true,
        }).catch(() => {});
    }
    function flush() {
      clearTimeout(timer);
      let pos = 0;
      while (
        pos < nodes.length - 1 &&
        nodes[pos].getBoundingClientRect().bottom < 95
      )
        pos++;
      save(pos, false);
    }
    const measure = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      progress(
        max > 0
          ? Math.min(100, Math.max(0, Math.round((scrollY / max) * 100)))
          : 100,
      );
      clearTimeout(timer);
      timer = setTimeout(flush, 300);
    };
    const frame = requestAnimationFrame(() => {
      if (start > 0 && nodes[start])
        nodes[start].scrollIntoView({ block: "start" });
      else window.scrollTo(0, 0);
      if (!initialized.current) {
        save(start, true);
        initialized.current = true;
      }
      measure();
      window.addEventListener("scroll", measure, { passive: true });
      window.addEventListener("pagehide", flush);
    });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("pagehide", flush);
      clearTimeout(timer);
    };
  }, [id, number, saved]);
  const toggleNight = () =>
    update({ theme: prefs.theme === "dark" ? "paper" : "dark" });
  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    [],
  );
  async function copyChapter() {
    if (copyTimer.current) clearTimeout(copyTimer.current);
    const ok = await copyText(formatChapterText(number, title, paragraphs));
    setCopyState(ok ? "copied" : "error");
    copyTimer.current = setTimeout(() => setCopyState("idle"), 2000);
  }
  return (
    <div className={`reader ${prefs.theme} ${bars ? "" : "quiet"}`}>
      <header>
        <Link href={home}>
          <ChevronLeft size={20} />
          {name}
        </Link>
        <span>{percent}%</span>
        <div style={{ width: `${percent}%` }} />
      </header>
      <article
        ref={ref}
        style={{
          maxWidth: prefs.width,
          fontSize: prefs.size,
          lineHeight: prefs.height,
          fontFamily: prefs.font === "serif" ? "var(--serif)" : "inherit",
        }}
        onClick={() => {
          if (!getSelection()?.toString()) {
            display((v) => !v);
            show(null);
          }
        }}
        onTouchStart={(e) => {
          touch.current = [e.touches[0].clientX, e.touches[0].clientY];
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current[0],
            dy = e.changedTouches[0].clientY - touch.current[1];
          if (
            Math.abs(dx) < 90 ||
            Math.abs(dx) < 2 * Math.abs(dy) ||
            getSelection()?.toString()
          )
            return;
          const link = dx < 0 ? next : prev;
          if (link) router.push(link);
        }}
      >
        <h1>
          第{number}章　{title}
        </h1>
        {paragraphs.map((p, i) => (
          <p style={{ marginBottom: `${prefs.gap}em` }} key={i}>
            {p}
          </p>
        ))}
      </article>
      <div className="reader-turn" style={{ maxWidth: prefs.width }}>
        {prev ? (
          <Link href={prev}>
            <ChevronLeft size={17} />
            上一章
          </Link>
        ) : (
          <Link href={home}>作品详情</Link>
        )}
        {next ? (
          <Link href={next} prefetch>
            下一章
            <ChevronRight size={17} />
          </Link>
        ) : (
          <Link href={home}>已读至最新章</Link>
        )}
      </div>
      <nav>
        <button onClick={() => show("list")}>
          <List size={20} />
          目录
        </button>
        <button
          className={copyState === "copied" ? "active" : ""}
          onClick={copyChapter}
          aria-label="复制本章"
        >
          {copyState === "copied" ? (
            <>
              <Check size={20} />
              已复制
            </>
          ) : copyState === "error" ? (
            <>
              <Copy size={20} />
              失败
            </>
          ) : (
            <>
              <Copy size={20} />
              复制
            </>
          )}
        </button>
        <button onClick={() => show("settings")}>
          <Settings2 size={20} />
          设置
        </button>
        <button onClick={toggleNight}>
          {prefs.theme === "dark" ? (
            <>
              <Sun size={20} />
              日间
            </>
          ) : (
            <>
              <Moon size={20} />
              夜间
            </>
          )}
        </button>
      </nav>
      {menu && (
        <div className="reader-shade" onClick={() => show(null)}>
          <aside
            role="dialog"
            aria-label={menu === "list" ? "目录" : "阅读设置"}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>
              {menu === "list" ? "章节目录" : "阅读设置"}
              <button onClick={() => show(null)} aria-label="关闭">
                <X size={21} />
              </button>
            </h2>
            {menu === "list" ? (
              contents.map((c) => (
                <Link
                  className={number === c.number ? "active" : ""}
                  key={c.number}
                  href={`${home}/${c.number}`}
                  onClick={() => show(null)}
                >
                  第{c.number}章　{c.title}
                </Link>
              ))
            ) : (
              <>
                <div className="options">
                  {Object.entries(themes).map(([key, text]) => (
                    <button
                      className={prefs.theme === key ? "active" : ""}
                      key={key}
                      onClick={() => update({ theme: key })}
                    >
                      {text}
                    </button>
                  ))}
                </div>
                <div className="options">
                  {["serif", "sans"].map((key, i) => (
                    <button
                      className={prefs.font === key ? "active" : ""}
                      onClick={() => update({ font: key })}
                      key={key}
                    >
                      {i ? "黑体" : "宋体"}
                    </button>
                  ))}
                </div>
                {(
                  [
                    ["size", "字号", 14, 34, 1],
                    ["height", "行距", 1.4, 2.5, 0.05],
                    ["gap", "段距", 0.2, 2, 0.1],
                    ["width", "页宽", 540, 960, 20],
                  ] as const
                ).map(([key, label, min, max, step]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="range"
                      aria-label={label}
                      min={min}
                      max={max}
                      step={step}
                      value={prefs[key]}
                      onChange={(e) =>
                        update({ [key]: Number(e.target.value) })
                      }
                    />
                    {prefs[key]}
                  </label>
                ))}
                <button onClick={() => update(defaults)}>恢复默认</button>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
