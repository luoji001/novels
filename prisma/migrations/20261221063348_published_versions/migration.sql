-- AlterTable
ALTER TABLE "Book" ADD COLUMN     "coverDigest" TEXT,
ADD COLUMN     "coverRevision" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Version" ADD COLUMN     "published" BOOLEAN NOT NULL DEFAULT false;
