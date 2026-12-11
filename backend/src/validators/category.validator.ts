import { z } from '@hono/zod-openapi';
import { CATEGORY_TYPES } from '../types/domain.types';
import { BooleanQuerySchema, DateTimeSchema } from './common.validator';

const NameSchema = z.string().trim().min(1).max(40).openapi({ example: 'Groceries' });
const IconSchema = z
  .string()
  .regex(/^[a-z0-9-]{1,40}$/, 'Use a Lucide icon name, e.g. "shopping-cart".')
  .openapi({ example: 'shopping-cart' });

export const CategorySchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    type: z.enum(CATEGORY_TYPES),
    icon: z.string(),
    sortOrder: z.int(),
    archivedAt: DateTimeSchema.nullable(),
    createdAt: DateTimeSchema,
    updatedAt: DateTimeSchema,
  })
  .openapi('Category');

export const CategoryListSchema = z.object({ data: z.array(CategorySchema) }).openapi('CategoryList');
export const CategoryResponseSchema = z.object({ data: CategorySchema }).openapi('CategoryResponse');

export const ListCategoriesQuerySchema = z.object({
  type: z.enum(CATEGORY_TYPES).optional(),
  includeArchived: BooleanQuerySchema,
});

export const CreateCategoryBodySchema = z
  .object({ name: NameSchema, type: z.enum(CATEGORY_TYPES), icon: IconSchema.optional() })
  .openapi('CreateCategory');

export const UpdateCategoryBodySchema = z
  .object({
    name: NameSchema.optional(),
    icon: IconSchema.optional(),
    sortOrder: z.int().min(0).max(10_000).optional(),
    archived: z.boolean().optional(),
  })
  .openapi('UpdateCategory');
