import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: { default: "拾页书城 · 在线小说阅读", template: "%s · 拾页书城" },
  description:
    "在拾页书城发现仙侠、悬疑、历史与科幻小说。收藏你的故事，在手机和电脑上接着读。",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
