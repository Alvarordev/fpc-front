import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'
import local from './eslint-rules/index.js'

export default defineConfig([
  globalIgnores(['dist', 'src/api/schema.d.ts']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    plugins: { local },
    languageOptions: {
      globals: globals.browser,
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
    rules: {
      'local/no-comments': 'error',
      'local/select-requires-items': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.property.name=/^(slice|substring|substr|split)$/][callee.object.callee.property.name='toISOString']",
          message:
            'toISOString() da la fecha y hora UTC (en Lima, desde las 19:00 ya es mañana). Usá toLocalDateKey, dateKeyOf o toLocalDateTimeInput de @/lib/local-date.',
        },
        {
          selector: "CallExpression[callee.property.name='toLocaleDateString'][arguments.0.value='en-CA']",
          message: 'Para una fecha YYYY-MM-DD usá toLocalDateKey o dateKeyOf de @/lib/local-date.',
        },
        {
          selector: "MemberExpression[property.name='getTimezoneOffset']",
          message: 'No ajustes zonas horarias a mano. Usá los helpers de @/lib/local-date.',
        },
        {
          selector: "MemberExpression[object.callee.property.name='split'][object.arguments.0.value='T'][property.value=0]",
          message: 'split("T")[0] sobre un instante da el día UTC. Usá dateKeyOf de @/lib/local-date.',
        },
        {
          selector: "CallExpression[callee.property.name='slice'][arguments.0.value=11][arguments.1.value=16]",
          message: 'slice(11, 16) sobre un ISO da la hora UTC. Usá formatLocalTime de @/lib/local-date.',
        },
        {
          selector: "CallExpression[callee.property.name='localeCompare'][callee.object.property.name=/(At|Date|date|On)$/]",
          message: 'Para ordenar fechas usá compareDateValues de @/lib/local-date: localeCompare falla al mezclar YYYY-MM-DD con instantes.',
        },
      ],
    },
  },
  {
    files: ['src/legacy/**/*.{ts,tsx}'],
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'local/select-requires-items': 'off',
      'no-restricted-syntax': 'off',
    },
  },
])
