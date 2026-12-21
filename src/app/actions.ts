"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AuthError } from "next-auth";
import { viewer, credentials, signIn, signOut } from "@/auth";
import { passwordHash } from "@/lib/password";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

export async function account(form: FormData) {
  const data = credentials.safeParse(Object.fromEntries(form));
  if (!data.success) redirect("/login?error=format");
  const { name, password } = data.data;
  const next = String(form.get("next") ?? "");
  const redirectTo = /^\/(shelf|admin|book\/[a-z0-9]+)$/.test(next)
    ? next
    : "/";
  if (form.get("action") === "register") {
    if (name.toLowerCase() === "admin") redirect("/login?error=duplicate");
    try {
      await db.user.create({
        data: { name, password: await passwordHash(password) },
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        redirect("/login?error=duplicate");
      throw e;
    }
  }
  try {
    await signIn("credentials", { name, password, redirectTo });
  } catch (e) {
    if (e instanceof AuthError) redirect("/login?error=invalid");
    throw e;
  }
}
export async function logout() {
  await signOut({ redirectTo: "/" });
}
export async function toggleShelf(bookId: string) {
  const user = await viewer();
  if (!user) redirect(`/login?next=/book/${bookId}`);
  const userId = user.id;
  if (
    !(await db.book.count({
      where: {
        id: bookId,
        hidden: false,
        chapters: { some: { liveId: { not: null } } },
      },
    }))
  )
    return;
  const where = { userId_bookId: { userId, bookId } };
  if (await db.shelf.findUnique({ where }))
    await db.shelf.deleteMany({ where: { userId, bookId } });
  else await db.shelf.upsert({ where, create: { userId, bookId }, update: {} });
  revalidatePath(`/book/${bookId}`);
  revalidatePath("/shelf");
}
