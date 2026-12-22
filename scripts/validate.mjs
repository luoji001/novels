import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { once } from "node:events";
import { resolve } from "node:path";

const secret = () => randomBytes(32).toString("hex");
const run = (bin, ...args) => execFileSync(bin, args, { stdio: "inherit" });
const docker = (...args) =>
  execFileSync("docker", args, { encoding: "utf8" }).trim();
const context = docker(
  "context",
  "inspect",
  "--format",
  "{{.Endpoints.docker.Host}}",
);
if (
  !context.startsWith("unix://") ||
  (process.env.DOCKER_HOST && !process.env.DOCKER_HOST.startsWith("unix://"))
)
  throw new Error("仅允许本机 Docker");
const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
probe.close();
const agent = resolve(process.env.AGENT_DIR ?? "../information-novle-harness");
const password = secret();
process.env.POSTGRES_PASSWORD = password;
const container = docker(
  "run",
  "-d",
  "--rm",
  "--tmpfs",
  "/var/lib/postgresql/data",
  "-p",
  "127.0.0.1::5432",
  "-e",
  "POSTGRES_PASSWORD",
  "postgres:16-alpine",
).trim();
if (!/^[0-9a-f]{64}$/.test(container)) throw new Error("无效容器 ID");
try {
  const dbPort = docker("port", container, "5432/tcp").split(":").pop();
  Object.assign(process.env, {
    DATABASE_URL: `postgresql://postgres:${password}@127.0.0.1:${dbPort}/postgres`,
    ADMIN_PASSWORD: secret(),
    PUBLISHER_TOKEN: secret(),
    AUTH_SECRET: secret(),
    PUBLISHER_URL: `http://127.0.0.1:${port}`,
    E2E_PORT: String(port),
    AGENT_DIR: agent,
  });
  run(
    "docker",
    "exec",
    container,
    "sh",
    "-c",
    "for n in $(seq 1 40); do pg_isready -q -h 127.0.0.1 -U postgres && exit 0; sleep 0.5; done; exit 1",
  );
  run("pnpm", "db:init");
  run("pnpm", "demo");
  run("pnpm", "exec", "playwright", "test");
  // Restore a logical dump into a brand-new database in this disposable container only.
  const dump = execFileSync(
    "docker",
    ["exec", container, "pg_dump", "-U", "postgres", "-Fc", "postgres"],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  docker("exec", container, "createdb", "-U", "postgres", "restore_check");
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      container,
      "pg_restore",
      "-U",
      "postgres",
      "--exit-on-error",
      "-d",
      "restore_check",
    ],
    { input: dump },
  );
  const fingerprint = (name) =>
    docker(
      "exec",
      container,
      "psql",
      "-U",
      "postgres",
      "-d",
      name,
      "-Atc",
      `
    SELECT (SELECT count(*) FROM "Book"), (SELECT count(*) FROM "Chapter"),
      (SELECT count(*) FROM "Version"),(SELECT count(*) FROM "User"),
      (SELECT count(*) FROM "Progress"),(SELECT count(*) FROM "Shelf"),
      (SELECT md5(string_agg(content, '' ORDER BY id)) FROM "Version"),
      (SELECT md5(string_agg("liveId", '' ORDER BY id)) FROM "Chapter"),
      (SELECT md5(string_agg(encode(cover,'hex'), '' ORDER BY id)) FROM "Book");`,
    );
  if (fingerprint("postgres") !== fingerprint("restore_check"))
    throw new Error("恢复后数据校验不一致");
  console.log(
    "备份与空库恢复通过：图书、章节、版本、用户、进度、收藏、封面和公开版本均一致",
  );
} finally {
  docker("stop", "-t", "2", container);
}
