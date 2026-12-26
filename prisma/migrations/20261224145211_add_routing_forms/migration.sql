-- CreateTable
CREATE TABLE "RoutingForm" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "slug" TEXT NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "fields" JSONB NOT NULL,
    "rules" JSONB NOT NULL,
    "userId" TEXT NOT NULL,
    "fallbackEventTypeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RoutingForm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutingSubmission" (
    "id" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "visitorName" TEXT,
    "visitorEmail" TEXT,
    "formId" TEXT NOT NULL,
    "destinationEventTypeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoutingSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoutingForm_userId_isPublished_idx" ON "RoutingForm"("userId", "isPublished");

-- CreateIndex
CREATE UNIQUE INDEX "RoutingForm_userId_slug_key" ON "RoutingForm"("userId", "slug");

-- CreateIndex
CREATE INDEX "RoutingSubmission_formId_createdAt_idx" ON "RoutingSubmission"("formId", "createdAt");

-- CreateIndex
CREATE INDEX "RoutingSubmission_destinationEventTypeId_idx" ON "RoutingSubmission"("destinationEventTypeId");

-- AddForeignKey
ALTER TABLE "RoutingForm" ADD CONSTRAINT "RoutingForm_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutingForm" ADD CONSTRAINT "RoutingForm_fallbackEventTypeId_fkey" FOREIGN KEY ("fallbackEventTypeId") REFERENCES "EventType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutingSubmission" ADD CONSTRAINT "RoutingSubmission_formId_fkey" FOREIGN KEY ("formId") REFERENCES "RoutingForm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutingSubmission" ADD CONSTRAINT "RoutingSubmission_destinationEventTypeId_fkey" FOREIGN KEY ("destinationEventTypeId") REFERENCES "EventType"("id") ON DELETE SET NULL ON UPDATE CASCADE;
