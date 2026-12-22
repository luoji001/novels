import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

// Pass only the publication credential to the sibling agent, not database/admin settings.
const { PUBLISHER_URL, PUBLISHER_TOKEN } = parseEnv(
  readFileSync(".env", "utf8"),
);
if (PUBLISHER_URL !== "http://127.0.0.1:3210" || !PUBLISHER_TOKEN)
  throw new Error("本地站点配置错误");
const agent = resolve(process.env.AGENT_DIR ?? "../information-novle-harness");
const fixture = process.argv[2] === "--demo-ten";
const result = fixture
  ? spawnSync(
      "pnpm",
      [
        "--filter",
        "@actalk/inkos-core",
        "exec",
        "vitest",
        "run",
        "longform-harness",
        "-t",
        "keeps ten",
      ],
      {
        env: {
          ...process.env,
          INKOS_TEST_SITE: PUBLISHER_URL,
          PUBLISHER_TOKEN,
        },
        cwd: agent,
        stdio: "inherit",
      },
    )
  : spawnSync(
      process.execPath,
      [resolve(agent, "scripts/publish-sync.mjs"), ...process.argv.slice(2)],
      {
        env: { PUBLISHER_URL, PUBLISHER_TOKEN },
        stdio: "inherit",
      },
    );
process.exitCode = result.status ?? 1;
