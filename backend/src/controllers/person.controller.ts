import type { RouteHandler } from '@hono/zod-openapi';
import { presentPerson } from '../presenters/person.presenter';
import type {
  createPersonRoute,
  deletePersonRoute,
  getPersonRoute,
  listPersonsRoute,
  updatePersonRoute,
} from '../routes/person.routes';
import { createPerson, deletePerson, getPerson, listPersons, updatePerson } from '../services/person.service';
import type { AuthedEnv } from '../types/app.types';

export const listPersonsHandler: RouteHandler<typeof listPersonsRoute, AuthedEnv> = async (c) => {
  const { includeArchived } = c.req.valid('query');
  const { persons, totals } = await listPersons(c.get('db'), c.get('user').id, { includeArchived });
  return c.json({ data: persons.map(presentPerson), totals }, 200);
};

export const createPersonHandler: RouteHandler<typeof createPersonRoute, AuthedEnv> = async (c) => {
  const person = await createPerson(c.get('db'), c.get('user').id, c.req.valid('json'));
  return c.json({ data: presentPerson(person) }, 201);
};

export const getPersonHandler: RouteHandler<typeof getPersonRoute, AuthedEnv> = async (c) => {
  const person = await getPerson(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.json({ data: presentPerson(person) }, 200);
};

export const updatePersonHandler: RouteHandler<typeof updatePersonRoute, AuthedEnv> = async (c) => {
  const person = await updatePerson(
    c.get('db'),
    c.get('user').id,
    c.req.valid('param').id,
    c.req.valid('json'),
  );
  return c.json({ data: presentPerson(person) }, 200);
};

export const deletePersonHandler: RouteHandler<typeof deletePersonRoute, AuthedEnv> = async (c) => {
  await deletePerson(c.get('db'), c.get('user').id, c.req.valid('param').id);
  return c.body(null, 204);
};
