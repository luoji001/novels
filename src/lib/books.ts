import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

export const visible = {
  hidden: false,
  chapters: { some: { liveId: { not: null } } },
};
export const cardFields = {
  id: true,
  title: true,
  summary: true,
  category: true,
  author: true,
  artwork: true,
  coverRevision: true,
  featured: true,
  source: true,
  _count: {
    select: {
      visits: true,
      shelf: true,
      chapters: { where: { liveId: { not: null } } },
    },
  },
} satisfies Prisma.BookSelect;
export type Card = Prisma.BookGetPayload<{ select: typeof cardFields }>;
export const bookUrl = (b: { id: string }) => `/book/${b.id}`;
export function catalog({
  q = "",
  category = "",
  sort = "featured",
  take = 24,
  skip = 0,
} = {}) {
  const where: Prisma.BookWhereInput = {
    ...visible,
    category: category || undefined,
    OR: q
      ? ["title", "author", "summary"].map((k) => ({
          [k]: { contains: q, mode: "insensitive" },
        }))
      : undefined,
  };
  const orderBy: Prisma.BookOrderByWithRelationInput[] = [];
  if (sort === "hot") orderBy.push({ visits: { _count: "desc" } });
  if (sort === "shelf") orderBy.push({ shelf: { _count: "desc" } });
  if (sort === "new") orderBy.push({ createdAt: "desc" });
  orderBy.push({ featured: "desc" }, { createdAt: "desc" }, { id: "asc" });
  return db.book.findMany({ where, select: cardFields, orderBy, take, skip });
}
export const latest = (take = 8, skip = 0) =>
  db.chapter.findMany({
    where: { liveId: { not: null }, book: { hidden: false } },
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    take,
    skip,
    select: {
      id: true,
      number: true,
      publishedAt: true,
      live: { select: { title: true } },
      book: { select: { id: true, title: true, category: true, author: true } },
    },
  });
