import { createHash } from "node:crypto";
import { z } from "zod";

export class RuleError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
export const digest = (text: string) =>
  "sha256:" + createHash("sha256").update(text).digest("hex");
export const externalId = z.string().regex(/^[\p{L}\p{N}_-]{1,100}$/u);
const revision = z.number().int().positive().max(2147483647);
export const metadata = z
  .object({
    revision,
    title: z.string().trim().min(1).max(120),
    author: z.string().trim().min(1).max(80),
    summary: z.string().trim().max(2000),
    category: z.string().trim().min(1).max(40),
  })
  .strict();
export const submission = z
  .object({
    revision,
    title: z.string().trim().min(1).max(180),
    content: z.string().trim().min(1).max(150000),
    reviewStatus: z.literal("passed"),
    contentHash: z.string(),
  })
  .strict()
  .refine((v) => digest(v.content) === v.contentHash, {
    message: "审稿与正文不一致",
  });
export const validSlots = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d(?:,(?:[01]\d|2[0-3]):[0-5]\d){0,23}$/);
export function nextSlot(after: Date, slots: string) {
  const localDay = new Date(+after + 8 * 3600000).toISOString().slice(0, 10);
  const times = validSlots
    .parse(slots)
    .split(",")
    .sort()
    .map((time) => Date.parse(`${localDay}T${time}:00+08:00`));
  return new Date(times.find((time) => time > +after) ?? times[0] + 86400000);
}
export function checkRevision(
  last: { revision: number; digest: string } | null,
  revision: number,
  hash: string,
) {
  if (!last || revision > last.revision) return "create";
  if (revision === last.revision && last.digest === hash) return "duplicate";
  throw new RuleError("版本已过期或同版本内容冲突");
}
