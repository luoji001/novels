import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const secret = () => randomBytes(32).toString("hex");
const endpoint = execFileSync(
  "docker",
  ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"],
  { encoding: "utf8" },
).trim();
if (
  !endpoint.startsWith("unix://") ||
  (process.env.DOCKER_HOST && !process.env.DOCKER_HOST.startsWith("unix://"))
)
  throw new Error("仅允许本机 Docker");
if (!existsSync(".env")) {
  const password = secret();
  const config = {
    PG_PASSWORD: password,
    DATABASE_URL: `postgresql://shiye:${password}@127.0.0.1:55439/shiye`,
    AUTH_SECRET: secret(),
    ADMIN_PASSWORD: secret().slice(0, 20),
    PUBLISHER_TOKEN: secret(),
    PUBLISHER_URL: "http://127.0.0.1:3210",
  };
  writeFileSync(
    ".env",
    Object.entries(config)
      .map(([k, v]) => `${k}=${v}\n`)
      .join(""),
    { flag: "wx", mode: 0o600 },
  );
}
process.loadEnvFile(".env");
if (
  !/^postgresql:\/\/shiye:\w+@127\.0\.0\.1:55439\/shiye$/.test(
    process.env.DATABASE_URL ?? "",
  )
)
  throw new Error("pnpm local 仅用于本机独立数据库，请核对 .env");
execFileSync("docker", ["compose", "up", "-d", "--wait", "db"], {
  stdio: "inherit",
});
if (!process.argv.includes("--db-only")) {
  execFileSync("pnpm", ["db:init"], { stdio: "inherit" });
  execFileSync("pnpm", ["demo"], { stdio: "inherit" });
  console.log(
    "本地书库已就绪，运行 pnpm dev 和 pnpm worker。管理员 admin 密码见 .env 的 ADMIN_PASSWORD。",
  );
}
