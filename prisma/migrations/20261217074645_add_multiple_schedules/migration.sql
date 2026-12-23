
/*
  Warnings:

  - A unique constraint covering the columns [manageTokenHash]
    on the table Booking will be added.
*/

-- 1. Add new columns first.
ALTER TABLE "Availability"
ADD COLUMN "scheduleId" TEXT;

ALTER TABLE "Booking"
ADD COLUMN "manageTokenExpiresAt" TIMESTAMP(3),
ADD COLUMN "manageTokenHash" TEXT;

ALTER TABLE "EventType"
ADD COLUMN "scheduleId" TEXT;

-- 2. Create the Schedule table.
CREATE TABLE "Schedule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Schedule_pkey" PRIMARY KEY ("id")
);

-- 3. Create one Default schedule for every existing user.
INSERT INTO "Schedule" (
    "id",
    "name",
    "isDefault",
    "userId",
    "createdAt",
    "updatedAt"
)
SELECT
    'default-' || "id",
    'Default',
    true,
    "id",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "User";

-- 4. Assign existing availability to Default schedules.
UPDATE "Availability" AS a
SET "scheduleId" = s."id"
FROM "Schedule" AS s
WHERE s."userId" = a."userId"
AND s."isDefault" = true;

-- 5. Assign existing event types to Default schedules.
UPDATE "EventType" AS e
SET "scheduleId" = s."id"
FROM "Schedule" AS s
WHERE s."userId" = e."userId"
AND s."isDefault" = true;

-- 6. Create indexes.
CREATE INDEX "Schedule_userId_isDefault_idx"
ON "Schedule"("userId", "isDefault");

CREATE UNIQUE INDEX "Schedule_userId_name_key"
ON "Schedule"("userId", "name");

CREATE INDEX "Availability_scheduleId_dayOfWeek_idx"
ON "Availability"("scheduleId", "dayOfWeek");

CREATE UNIQUE INDEX "Booking_manageTokenHash_key"
ON "Booking"("manageTokenHash");

CREATE INDEX "EventType_scheduleId_idx"
ON "EventType"("scheduleId");

-- 7. Add foreign keys.
ALTER TABLE "Schedule"
ADD CONSTRAINT "Schedule_userId_fkey"
FOREIGN KEY ("userId")
REFERENCES "User"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;

ALTER TABLE "EventType"
ADD CONSTRAINT "EventType_scheduleId_fkey"
FOREIGN KEY ("scheduleId")
REFERENCES "Schedule"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

ALTER TABLE "Availability"
ADD CONSTRAINT "Availability_scheduleId_fkey"
FOREIGN KEY ("scheduleId")
REFERENCES "Schedule"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
