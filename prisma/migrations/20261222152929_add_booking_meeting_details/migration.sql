-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "location" TEXT,
ADD COLUMN     "meetingProvider" TEXT NOT NULL DEFAULT 'NONE';
