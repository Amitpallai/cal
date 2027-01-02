-- AlterTable
ALTER TABLE "CalendarConnection" ADD COLUMN     "lastSuccessfulSyncAt" TIMESTAMP(3),
ADD COLUMN     "lastSyncAttemptAt" TIMESTAMP(3),
ADD COLUMN     "lastSyncError" TEXT,
ADD COLUMN     "syncStatus" TEXT NOT NULL DEFAULT 'UNKNOWN';
