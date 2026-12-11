import type { GoalWithProgress } from '../services/goal.service';
import { isoOrNull } from './common.presenter';

export const presentGoal = ({ userId: _userId, ...goal }: GoalWithProgress) => ({
  ...goal,
  achievedAt: isoOrNull(goal.achievedAt),
  archivedAt: isoOrNull(goal.archivedAt),
  createdAt: goal.createdAt.toISOString(),
  updatedAt: goal.updatedAt.toISOString(),
});
