import type { RouteHandler } from '@hono/zod-openapi';
import { presentReminder } from '../presenters/reminder.presenter';
import type {
  createReminderRoute,
  deleteReminderRoute,
  listRemindersRoute,
  updateReminderRoute,
} from '../routes/reminder.routes';
import { createReminder, deleteReminder, listReminders, updateReminder } from '../services/reminder.service';
import type { AuthedEnv } from '../types/app.types';

export const listRemindersHandler: RouteHandler<typeof listRemindersRoute, AuthedEnv> = async (c) => {
  const reminders = await listReminders(c.get('db'), c.get('user').id, c.req.valid('query'));
  return c.json({ data: reminders.map(presentReminder) }, 200);
};

export const createReminderHandler: RouteHandler<typeof createReminderRoute, AuthedEnv> = async (c) => {
  const reminder = await createReminder(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentReminder(reminder) }, 201);
};

export const updateReminderHandler: RouteHandler<typeof updateReminderRoute, AuthedEnv> = async (c) => {
  const reminder = await updateReminder(
    c.get('db'),
    c.get('user').id,
    c.req.valid('param').id,
    c.req.valid('json'),
  );
  return c.json({ data: presentReminder(reminder) }, 200);
};

export const deleteReminderHandler: RouteHandler<typeof deleteReminderRoute, AuthedEnv> = async (c) => {
  await deleteReminder(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};
