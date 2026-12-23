-- CreateEnum
CREATE TYPE "TeamSchedulingMode" AS ENUM ('ROUND_ROBIN', 'COLLECTIVE');

-- CreateTable
CREATE TABLE "TeamEvent" (
    "id" TEXT NOT NULL,
    "schedulingMode" "TeamSchedulingMode" NOT NULL DEFAULT 'ROUND_ROBIN',
    "teamId" TEXT NOT NULL,
    "eventTypeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamEventMember" (
    "id" TEXT NOT NULL,
    "teamEventId" TEXT NOT NULL,
    "teamMemberId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamEventMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamBookingHost" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamBookingHost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeamEvent_eventTypeId_key" ON "TeamEvent"("eventTypeId");

-- CreateIndex
CREATE INDEX "TeamEvent_teamId_idx" ON "TeamEvent"("teamId");

-- CreateIndex
CREATE INDEX "TeamEventMember_teamMemberId_idx" ON "TeamEventMember"("teamMemberId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamEventMember_teamEventId_teamMemberId_key" ON "TeamEventMember"("teamEventId", "teamMemberId");

-- CreateIndex
CREATE INDEX "TeamBookingHost_userId_idx" ON "TeamBookingHost"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamBookingHost_bookingId_userId_key" ON "TeamBookingHost"("bookingId", "userId");

-- AddForeignKey
ALTER TABLE "TeamEvent" ADD CONSTRAINT "TeamEvent_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamEvent" ADD CONSTRAINT "TeamEvent_eventTypeId_fkey" FOREIGN KEY ("eventTypeId") REFERENCES "EventType"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamEventMember" ADD CONSTRAINT "TeamEventMember_teamEventId_fkey" FOREIGN KEY ("teamEventId") REFERENCES "TeamEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamEventMember" ADD CONSTRAINT "TeamEventMember_teamMemberId_fkey" FOREIGN KEY ("teamMemberId") REFERENCES "TeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamBookingHost" ADD CONSTRAINT "TeamBookingHost_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamBookingHost" ADD CONSTRAINT "TeamBookingHost_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
