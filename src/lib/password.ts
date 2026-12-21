import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export async function passwordHash(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  const key = (await derive(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString("hex")}`;
}
export async function matches(password: string, stored: string) {
  const candidate = await passwordHash(password, stored.split(":")[0]);
  return (
    stored.length === candidate.length &&
    timingSafeEqual(Buffer.from(candidate), Buffer.from(stored))
  );
}
