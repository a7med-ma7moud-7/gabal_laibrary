-- AlterEnum: Expand StockMovementType for Phase 05 Inventory & Future Integrations
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'STOCK_IN';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'STOCK_OUT';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'ADJUSTMENT_IN';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'ADJUSTMENT_OUT';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'DAMAGED';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'LOST';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'PURCHASE_RECEIVED';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'SALE';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'SALE_RETURN';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'PURCHASE_RETURN';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'REVERSAL';

-- CreateEnum
CREATE TYPE "StockAdjustmentType" AS ENUM ('INCREASE', 'DECREASE');

-- CreateEnum
CREATE TYPE "StockAdjustmentStatus" AS ENUM ('DRAFT', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StockReason" AS ENUM ('INITIAL_COUNT', 'PHYSICAL_COUNT', 'DAMAGED', 'LOST', 'FOUND', 'DATA_CORRECTION', 'OTHER');

-- AlterTable: StockMovement (non-destructive evolution)
ALTER TABLE "StockMovement"
  ADD COLUMN "previousQuantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "newQuantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "reason" "StockReason",
  ADD COLUMN "referenceType" TEXT,
  ADD COLUMN "referenceId" TEXT,
  ADD COLUMN "idempotencyKey" TEXT;

-- Backfill existing Phase 04 OPENING_STOCK records safely
UPDATE "StockMovement"
SET
  "previousQuantity" = 0,
  "newQuantity" = "quantity",
  "reason" = 'INITIAL_COUNT',
  "referenceType" = 'OPENING_STOCK'
WHERE "type" = 'OPENING_STOCK' AND "newQuantity" = 0;

-- CreateTable: StockAdjustment
CREATE TABLE "StockAdjustment" (
    "id" TEXT NOT NULL,
    "adjustmentNumber" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "adjustmentType" "StockAdjustmentType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" "StockReason" NOT NULL,
    "notes" TEXT,
    "status" "StockAdjustmentStatus" NOT NULL DEFAULT 'COMPLETED',
    "previousQuantity" INTEGER NOT NULL,
    "newQuantity" INTEGER NOT NULL,
    "movementId" TEXT,
    "reversedByAdjustmentId" TEXT,
    "idempotencyKey" TEXT,
    "createdById" TEXT,
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_idempotencyKey_key" ON "StockMovement"("idempotencyKey");
CREATE INDEX "StockMovement_referenceType_referenceId_idx" ON "StockMovement"("referenceType", "referenceId");

CREATE UNIQUE INDEX "StockAdjustment_adjustmentNumber_key" ON "StockAdjustment"("adjustmentNumber");
CREATE UNIQUE INDEX "StockAdjustment_movementId_key" ON "StockAdjustment"("movementId");
CREATE UNIQUE INDEX "StockAdjustment_idempotencyKey_key" ON "StockAdjustment"("idempotencyKey");
CREATE INDEX "StockAdjustment_productId_idx" ON "StockAdjustment"("productId");
CREATE INDEX "StockAdjustment_adjustmentType_idx" ON "StockAdjustment"("adjustmentType");
CREATE INDEX "StockAdjustment_status_idx" ON "StockAdjustment"("status");
CREATE INDEX "StockAdjustment_createdAt_idx" ON "StockAdjustment"("createdAt");

-- AddForeignKey
ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
