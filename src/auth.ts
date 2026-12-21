import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { db } from "@/lib/db";
import { matches } from "@/lib/password";
export const credentials = z.object({
  name: z
    .string()
    .trim()
    .regex(/^[\p{L}\p{N}_-]{2,24}$/u),
  password: z.string().min(8).max(100),
});
export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 30 * 86400 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { name: {}, password: { type: "password" } },
      async authorize(input) {
        const parsed = credentials.safeParse(input);
        if (!parsed.success) return null;
        const { name, password } = parsed.data;
        const user = await db.user.findUnique({ where: { name } });
        const ok = await matches(password, user?.password ?? "not-registered");
        return user && ok ? { id: user.id, name: user.name } : null;
      },
    }),
  ],
  callbacks: {
    session({ session, token }) {
      session.user.id = token.sub!;
      return session;
    },
  },
});
export async function viewer() {
  const id = (await auth())?.user?.id;
  return id
    ? db.user.findUnique({
        where: { id },
        select: { id: true, name: true, admin: true },
      })
    : null;
}
