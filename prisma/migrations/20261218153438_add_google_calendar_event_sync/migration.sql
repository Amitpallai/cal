-- CreateTable
CREATE TABLE "CalendarEventSync" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "calendarConnectionId" TEXT NOT NULL,
    "calendarId" TEXT NOT NULL,
    "providerEventId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CalendarEventSync_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CalendarEventSync_bookingId_idx" ON "CalendarEventSync"("bookingId");

-- CreateIndex
CREATE INDEX "CalendarEventSync_calendarConnectionId_idx" ON "CalendarEventSync"("calendarConnectionId");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarEventSync_bookingId_calendarConnectionId_key" ON "CalendarEventSync"("bookingId", "calendarConnectionId");

-- CreateIndex
CREATE UNIQUE INDEX "CalendarEventSync_calendarConnectionId_calendarId_providerE_key" ON "CalendarEventSync"("calendarConnectionId", "calendarId", "providerEventId");

-- AddForeignKey
ALTER TABLE "CalendarEventSync" ADD CONSTRAINT "CalendarEventSync_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CalendarEventSync" ADD CONSTRAINT "CalendarEventSync_calendarConnectionId_fkey" FOREIGN KEY ("calendarConnectionId") REFERENCES "CalendarConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;
