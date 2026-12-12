-- A kameti and its payments are shared: they stay when the account of whoever created or
-- recorded them is deleted (the link becomes NULL instead of everything being deleted).
ALTER TABLE "kametis" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "kametis" DROP CONSTRAINT "kametis_createdById_fkey";
ALTER TABLE "kametis" ADD CONSTRAINT "kametis_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "kameti_payments" ALTER COLUMN "recordedById" DROP NOT NULL;
ALTER TABLE "kameti_payments" DROP CONSTRAINT "kameti_payments_recordedById_fkey";
ALTER TABLE "kameti_payments" ADD CONSTRAINT "kameti_payments_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
