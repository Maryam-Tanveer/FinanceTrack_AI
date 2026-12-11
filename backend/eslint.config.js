import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // LEGACY code and the old test scripts are rewritten in Phase 1; generated code is never linted.
  { ignores: ['src/legacy/**', 'scripts/**', 'src/generated/**', 'dist/**', '.wrangler/**'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.node, ...globals.serviceworker } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      // `_name` marks intentionally unused values; `{ omitted, ...rest }` is how fields are dropped.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': 'error',
      // Prisma ORM only: no raw SQL anywhere.
      'no-restricted-properties': [
        'error',
        ...['$queryRaw', '$executeRaw', '$queryRawUnsafe', '$executeRawUnsafe'].map((property) => ({
          property,
          message: 'Raw SQL is not allowed. Use Prisma Client queries in a model.',
        })),
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/frontend/**'], message: 'backend/ and frontend/ are independent projects.' },
            {
              group: ['#prisma', '**/generated/prisma', '**/generated/prisma/**'],
              message: 'Only models/ and lib/prisma.ts may use Prisma Client.',
            },
          ],
        },
      ],
    },
  },
  // Prisma Client is allowed only in the data-access layer.
  {
    files: ['src/models/**/*.ts', 'src/lib/prisma.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  // The logger is the one place allowed to write to the console.
  { files: ['src/lib/logger.ts'], rules: { 'no-console': 'off' } },
);
