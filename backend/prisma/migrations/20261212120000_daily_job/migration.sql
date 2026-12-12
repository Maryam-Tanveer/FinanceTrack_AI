ALTER TABLE "recurring_bills" ADD COLUMN "reminderSentAt" TIMESTAMPTZ(3);
ALTER TABLE "user_settings" ADD COLUMN "lastDigestAt" TIMESTAMPTZ(3);
