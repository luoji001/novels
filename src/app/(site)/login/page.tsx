import { redirect } from "next/navigation";
import { viewer } from "@/auth";
import { account } from "@/app/actions";
export const metadata = { title: "登录" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  if (await viewer()) redirect("/shelf");
  return (
    <form action={account} className="signin">
      <h1 className="heading">登录拾页</h1>
      <p>收藏小说，在不同设备上接着读。</p>
      <input type="hidden" value={next ?? ""} name="next" />
      <label>
        用户名
        <input
          name="name"
          required
          minLength={2}
          maxLength={24}
          autoComplete="username"
          placeholder="2–24 个字，支持中文"
        />
      </label>
      <label>
        密码
        <input
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={100}
          autoComplete="current-password"
          placeholder="至少 8 位"
        />
      </label>
      {error && (
        <p role="alert">
          {error === "duplicate"
            ? "该用户名已被占用"
            : error === "format"
              ? "请检查用户名或密码格式"
              : "用户名或密码不正确"}
        </p>
      )}
      <button className="primary" name="action" value="login">
        登录
      </button>
      <button className="secondary" name="action" value="register">
        用以上信息注册
      </button>
    </form>
  );
}
