import type { BillWithStatus } from '../services/bill.service';

export const presentBill = ({
  userId: _userId,
  nextDueAt: _nextDueAt,
  reminderSentAt: _reminderSentAt,
  ...bill
}: BillWithStatus) => ({
  ...bill,
  createdAt: bill.createdAt.toISOString(),
  updatedAt: bill.updatedAt.toISOString(),
});
