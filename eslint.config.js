import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'node_modules', 'coverage'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [...tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Pass `now` in instead of calling new Date() with no arguments.',
        },
      ],
    },
  },
  {
    files: ['src/lib/**/*.ts'],
    ignores: ['src/lib/**/*.test.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'src/lib is pure: pass `now` in.' },
        { property: 'toLocaleString', message: 'Use src/lib/time.ts formatters, not Intl.' },
        { property: 'toLocaleDateString', message: 'Use src/lib/time.ts formatters, not Intl.' },
        { property: 'toLocaleTimeString', message: 'Use src/lib/time.ts formatters, not Intl.' },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'Intl', message: 'Intl output differs between browsers; use src/lib/time.ts.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['react', 'react-*', 'dexie', 'dexie-*', '**/db/**', '**/features/**'],
              allowTypeImports: true,
              message: 'src/lib is pure: type imports only from db; no React or Dexie.',
            },
          ],
        },
      ],
    },
  },
);
