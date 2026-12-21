import { viewer } from "@/auth";
import { Nav } from "@/components/Nav";
export default async function Site({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await viewer();
  return (
    <>
      <Nav name={user?.name} admin={user?.admin} />
      <main className="wrap main">{children}</main>
      <footer className="wrap foot">拾页书城　·　部分作品由 AI 辅助创作</footer>
    </>
  );
}
