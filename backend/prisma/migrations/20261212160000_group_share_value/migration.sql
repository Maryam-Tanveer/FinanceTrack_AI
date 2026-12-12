-- The value entered for each share (amount, percentage or share count), so edits show the split as made.
ALTER TABLE "group_expense_shares" ADD COLUMN "value" INTEGER;
