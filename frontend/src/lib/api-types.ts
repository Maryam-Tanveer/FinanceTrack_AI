import type { components } from './api-schema';

/** Shapes from the backend's OpenAPI spec. */
export type Schemas = components['schemas'];
export type Me = Schemas['Me'];
export type UserSettings = Schemas['UserSettings'];
export type PublicConfig = Schemas['PublicConfig'];
