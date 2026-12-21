import { runDue } from "../src/lib/publish";
import { db } from "../src/lib/db";
const once = process.argv.includes("--once");
async function tick() {
  try {
    const result = await runDue();
    if (once || result.done) console.log(result);
  } catch (error) {
    console.error(
      "定时发布失败，将在下轮重试",
      error instanceof Error ? error.name : "error",
    );
    if (once) process.exitCode = 1;
  } finally {
    if (!once) setTimeout(tick, 10000);
    else await db.$disconnect();
  }
}
void tick();
