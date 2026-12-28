import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { viewer } from "@/auth";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { Section } from "@/components/Books";
import { edit } from "./actions";
import "./admin.css";
export const metadata = { title: "管理后台", robots: { index: false } };
const stageText = {
  LIVE: "已发布",
  PENDING: "待审核",
  SCHEDULED: "已排期",
  ARCHIVED: "历史版",
  REJECTED: "已驳回",
};
const modeText = { MANUAL: "人工审核", AUTO: "自动发布", TIMED: "定时发布" };
type Params = { book?: string; note?: string; preview?: string; page?: string };
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const user = await viewer();
  if (!user) redirect("/login?next=/admin");
  if (!user.admin) notFound();
  const { book, preview, note, page } = await searchParams;
  const offset =
    (Math.min(50000, Math.max(1, Math.floor(Number(page) || 1))) - 1) * 40;
  const today = new Date(
    Math.floor((Date.now() + 28800000) / 86400000) * 86400000 - 28800000,
  );
  const [books, visits, todayVisits, users, pending, scheduled, reads, logs] =
    await Promise.all([
      db.book.findMany({
        select: {
          id: true,
          title: true,
          source: true,
          mode: true,
          hidden: true,
          _count: { select: { chapters: true, visits: true, shelf: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.visit.count(),
      db.visit.count({ where: { createdAt: { gte: today } } }),
      db.user.count({ where: { admin: false } }),
      db.version.count({ where: { stage: "PENDING" } }),
      db.version.count({ where: { stage: "SCHEDULED" } }),
      db.chapter.count({ where: { liveId: { not: null } } }),
      db.syncLog.findMany({
        where: book ? { bookId: book } : {},
        take: 15,
        include: { book: { select: { title: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);
  const selected = book
    ? await db.book.findUnique({ where: { id: book }, omit: { cover: true } })
    : null;
  const readers = selected
    ? []
    : await db.user.findMany({
        where: { admin: false },
        take: 30,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          createdAt: true,
          _count: { select: { shelf: true, progress: true } },
        },
      });
  const ready = { chapter: { bookId: book, liveId: null } };
  const [waiting, stock] = selected
    ? await Promise.all([
        db.version.count({ where: { ...ready, stage: "PENDING" } }),
        db.version.count({ where: { ...ready, stage: "SCHEDULED" } }),
      ])
    : [0, 0];
  const versions = selected
    ? await db.version.findMany({
        where: { chapter: { bookId: selected.id } },
        orderBy: [{ chapter: { number: "desc" } }, { revision: "desc" }],
        take: 41,
        skip: offset,
        select: {
          id: true,
          revision: true,
          wordCount: true,
          title: true,
          stage: true,
          published: true,
          releaseAt: true,
          chapter: { select: { number: true } },
        },
      })
    : [];
  const manuscript =
    preview && selected
      ? await db.version.findFirst({
          where: { id: preview, chapter: { bookId: book } },
        })
      : null;
  return (
    <div className="admin">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="heading">
          <Link href="/admin">书城管理</Link>
        </h1>
        <form action={edit}>
          <input type="hidden" name="bookId" value={book ?? ""} />
          <button className="secondary" name="action" value="tick">
            执行到期任务
          </button>
        </form>
      </div>
      {note && <p role="status">{note}</p>}
      <div className="metrics">
        {Object.entries({
          小说: books.length,
          上线章节: reads,
          待审核: pending,
          存稿排期: scheduled,
          累计阅读: visits,
          今日阅读: todayVisits,
          注册读者: users,
        }).map(([k, v]) => (
          <div key={k}>
            {k}
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {!selected ? (
        <>
          <Section title="全部小说" />
          <div className="panel">
            {books.map((b) => (
              <Link
                className="admin-row"
                key={b.id}
                href={`/admin?book=${b.id}`}
              >
                <strong>{b.title}</strong>
                <span>{b.source === "demo" ? "示例" : "InkOS"}</span>
                <span>{b.hidden ? "已下架" : modeText[b.mode]}</span>
                <span>{b._count.chapters} 章</span>
                <span>
                  {b._count.visits} 阅读 · {b._count.shelf} 收藏
                </span>
                <b>管理 →</b>
              </Link>
            ))}
            {!books.length && "暂无书籍，请先通过 Agent 同步。"}
          </div>
        </>
      ) : (
        <>
          <Section title={selected.title} href="/admin" label="返回列表" />
          <form className="panel edit-book" action={edit}>
            <input type="hidden" name="bookId" value={book} />
            <label>
              书名
              <input required name="title" defaultValue={selected.title} />
            </label>
            <label>
              作者
              <input required name="author" defaultValue={selected.author} />
            </label>
            <label>
              分类
              <input
                required
                name="category"
                defaultValue={selected.category}
              />
            </label>
            <label>
              推荐权重
              <input
                type="number"
                name="featured"
                min="0"
                max="9999"
                defaultValue={selected.featured}
              />
            </label>
            <label>
              后续新章
              <select name="mode" defaultValue={selected.mode}>
                {Object.entries(modeText).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              每日时段（北京时间）
              <input required name="slots" defaultValue={selected.slots} />
            </label>
            <label className="col-span-full">
              作品简介
              <textarea name="summary" defaultValue={selected.summary} />
            </label>
            <label>
              <input
                type="checkbox"
                name="hidden"
                defaultChecked={selected.hidden}
              />{" "}
              整书下架
            </label>
            <button name="action" value="settings" className="primary">
              保存设置
            </button>
            <small>新设置不改变已有排期。自动/定时模式下修订已公开章节将自动发布替换。</small>
          </form>
          <form action={edit} className="panel admin-row mt-4">
            <input type="hidden" name="bookId" value={book} />
            <strong>
              待审新章 {waiting} · 已排期 {stock}
            </strong>
            {selected.mode === "TIMED" && stock < 10 && (
              <b>
                {stock === 0
                  ? "存稿用尽，等待补充"
                  : stock < 3
                    ? "存稿紧急"
                    : "存稿不足 10 章"}
              </b>
            )}
            {waiting > 0 && (
              <>
                <label className="flex gap-2">
                  <input
                    type="checkbox"
                    required
                    name="approved"
                    style={{ width: "auto" }}
                  />
                  确认通过前 {Math.min(100, waiting)} 个待审新章，按{" "}
                  {selected.slots} 依次发布
                </label>
                <button name="action" value="backlog">
                  批量排期
                </button>
              </>
            )}
          </form>
          {manuscript && (
            <section className="panel preview">
              <h2>
                {manuscript.title} · v{manuscript.revision}
              </h2>
              <p>{manuscript.content}</p>
              <Link href={`/admin?book=${book}`}>收起预览</Link>
            </section>
          )}
          <Section title="章节与修订" />
          <div className="panel">
            {versions.slice(0, 40).map((v) => (
              <form key={v.id} action={edit} className="admin-row">
                <input type="hidden" name="bookId" value={book} />
                <input type="hidden" name="version" value={v.id} />
                <Link
                  href={`/admin?book=${book}&preview=${v.id}&page=${1 + offset / 40}`}
                >
                  <strong>
                    第{v.chapter.number}章　{v.title}
                  </strong>{" "}
                  · v{v.revision}　预览
                </Link>
                <span>
                  {v.wordCount} 字 · {stageText[v.stage]}{" "}
                  {v.stage === "SCHEDULED" && dateTime(v.releaseAt!)}
                </span>
                {["SCHEDULED", "PENDING"].includes(v.stage) && (
                  <>
                    <button name="action" value="publish">
                      立即发布
                    </button>
                    <button name="action" value="reject">
                      驳回
                    </button>
                    {v.stage === "SCHEDULED" ? (
                      <button name="action" value="cancel">
                        取消排期
                      </button>
                    ) : (
                      <>
                        <input
                          name="when"
                          aria-label="北京时间"
                          type="datetime-local"
                        />
                        <button name="action" value="schedule">
                          定时发布
                        </button>
                      </>
                    )}
                  </>
                )}
                {v.stage === "ARCHIVED" && v.published && (
                  <button name="action" value="rollback">
                    回滚此版
                  </button>
                )}
              </form>
            ))}
          </div>
          <div className="pager">
            {offset > 0 && (
              <Link href={`/admin?book=${book}&page=${offset / 40}`}>
                上一页
              </Link>
            )}
            {versions.length > 40 && (
              <Link href={`/admin?book=${book}&page=${2 + offset / 40}`}>
                下一页
              </Link>
            )}
          </div>
        </>
      )}
      <Section title="近期同步与发布记录" />
      <div className="panel">
        {logs.map((l) => (
          <div key={l.id} className="admin-row">
            <time>{dateTime(l.createdAt)}</time>《{l.book.title}》 {l.message}
          </div>
        ))}
      </div>
      {!selected && readers.length > 0 && (
        <>
          <Section title="最近注册的读者" />
          <div className="panel">
            {readers.map((r) => (
              <div className="admin-row" key={r.id}>
                <strong>{r.name}</strong>
                <time>{dateTime(r.createdAt)} 注册</time>
                <span>
                  读过 {r._count.progress} 本 · 收藏 {r._count.shelf} 本
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
