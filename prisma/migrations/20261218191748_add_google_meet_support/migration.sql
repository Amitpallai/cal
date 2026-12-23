-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "meetingUrl" TEXT;

-- AlterTable
ALTER TABLE "EventType" ADD COLUMN     "meetingProvider" TEXT NOT NULL DEFAULT 'NONE';
