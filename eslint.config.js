import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import security from 'eslint-plugin-security';
import { defineConfig, globalIgnores } from 'eslint/config';

const SECURITY_RULES = {
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'no-script-url': 'error',
  'security/detect-object-injection': 'off',
};

export default defineConfig([
  globalIgnores(['dist', 'coverage', '.wrangler', '.vercel']),
  {
    files: ['src/**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      security.configs.recommended,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      ...SECURITY_RULES,
      'react-refresh/only-export-components': [
        'error',
        { allowExportNames: ['useCart', 'useCatalog'] },
      ],
    },
  },
  {
    files: ['functions/**/*.js', 'shared/**/*.js', 'vite.config.js', 'eslint.config.js'],
    extends: [js.configs.recommended, security.configs.recommended],
    languageOptions: {
      globals: globals.node,
    },
    rules: SECURITY_RULES,
  },
]);
