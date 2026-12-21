import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import type { Prisma } from "../generated/prisma/client";

const globalDB = globalThis as unknown as { novleDb?: PrismaClient };
export const db = (globalDB.novleDb ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 8 }),
}));
export type Tx = Prisma.TransactionClient;
