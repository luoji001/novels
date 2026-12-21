"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  LayoutGrid,
  ChartNoAxesColumn,
  Clock,
  LibraryBig,
  Search,
  UserRound,
} from "lucide-react";
import { logout } from "@/app/actions";
const links = [
  ["/", "首页", House],
  ["/library", "分类", LayoutGrid],
  ["/rank", "排行榜", ChartNoAxesColumn],
  ["/updates", "最近更新", Clock],
  ["/shelf", "我的书架", LibraryBig],
] as const;
export function Nav({ name, admin }: { name?: string; admin?: boolean }) {
  const path = usePathname();
  return (
    <header className="mast">
      <div className="wrap navline">
        <Link href="/" className="brand" aria-label="拾页书城首页">
          <svg
            width="39"
            height="36"
            viewBox="0 0 40 36"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M2 6Q11 6 18 13V33Q11 26 2 26Z M38 6Q29 6 22 13V33Q29 26 38 26Z M20 1L25 6L20 11L15 6Z" />
          </svg>
          拾页书城
        </Link>
        <nav>
          {links.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              className={path === href ? "active" : ""}
            >
              <Icon size={20} />
              {label}
            </Link>
          ))}
        </nav>
        <form action="/library" role="search">
          <input
            type="search"
            placeholder="搜索书名、作者"
            aria-label="搜索书名、作者"
            name="q"
            maxLength={80}
          />
          <button aria-label="搜索">
            <Search size={18} />
          </button>
        </form>
        <Link className="desk-shelf" href="/shelf">
          <LibraryBig size={18} />
          我的书架
        </Link>
        {name ? (
          <details className="profile">
            <summary>
              <UserRound size={18} />
              <span>{name}</span>
            </summary>
            <div>
              <Link href="/shelf">我的书架</Link>
              {admin && <Link href="/admin">管理后台</Link>}
              <form action={logout}>
                <button>退出登录</button>
              </form>
            </div>
          </details>
        ) : (
          <Link className="login" href="/login">
            登录
          </Link>
        )}
      </div>
    </header>
  );
}
