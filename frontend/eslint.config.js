import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white';
const UTILITY = 'bg|text|border|ring|outline|fill|stroke|from|via|to|divide|shadow|decoration|accent|caret';
/** Raw palette classes (`bg-blue-500`, `text-white`) and literal colors are banned: use semantic tokens. */
const RAW_COLOR = `(\\b(${UTILITY})-(${PALETTE})(-\\d{2,3})?\\b)|(#[0-9a-fA-F]{3,8}\\b)|(\\b(rgb|rgba|hsl|hsla|oklch)\\()`;

export default tseslint.config(
  { ignores: ['dist/**', 'src/routeTree.gen.ts', 'src/lib/api-schema.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-refresh': reactRefresh },
    languageOptions: { globals: globals.browser },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': 'error',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-restricted-syntax': [
        'error',
        {
          selector: `Literal[value=/${RAW_COLOR}/]`,
          message: 'Use semantic color tokens (bg-primary, text-muted-foreground), not raw colors.',
        },
        {
          selector: `TemplateElement[value.raw=/${RAW_COLOR}/]`,
          message: 'Use semantic color tokens (bg-primary, text-muted-foreground), not raw colors.',
        },
        {
          selector: 'ExportDefaultDeclaration',
          message: 'Use named exports.',
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/backend/**'], message: 'backend/ and frontend/ are independent projects.' },
            { group: ['recharts'], message: 'Use the chart components in components/charts/.' },
          ],
        },
      ],
    },
  },
  // Chart wrappers are the only place Recharts is used.
  {
    files: ['src/components/charts/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/backend/**'], message: 'backend/ and frontend/ are independent projects.' },
          ],
        },
      ],
    },
  },
  // shadcn-style primitives export their variant helpers (buttonVariants) next to the component.
  { files: ['src/components/ui/**/*.tsx'], rules: { 'react-refresh/only-export-components': 'off' } },
  // Route files export a `Route` object the router needs, alongside components.
  { files: ['src/routes/**/*.tsx'], rules: { 'react-refresh/only-export-components': 'off' } },
  {
    files: ['tests/**/*.{ts,tsx}', 'scripts/**/*.mjs', '*.config.{js,ts}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
