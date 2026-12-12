-- A group, its expenses and its settlements are shared: they stay when the account of whoever
-- created them is deleted (the creator becomes NULL instead of everything being deleted).
ALTER TABLE "groups" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "groups" DROP CONSTRAINT "groups_createdById_fkey";
ALTER TABLE "groups" ADD CONSTRAINT "groups_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "group_expenses" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "group_expenses" DROP CONSTRAINT "group_expenses_createdById_fkey";
ALTER TABLE "group_expenses" ADD CONSTRAINT "group_expenses_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "group_settlements" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "group_settlements" DROP CONSTRAINT "group_settlements_createdById_fkey";
ALTER TABLE "group_settlements" ADD CONSTRAINT "group_settlements_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
