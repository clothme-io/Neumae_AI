import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['src/modules/**/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react/*',
            'next',
            'next/*',
            '@neumae/ui',
            '@neumae/api-client',
            '**/infrastructure/**',
            '**/composition/**',
            '**/features/**',
            '**/application/**',
          ],
        },
      ],
    },
  },
  globalIgnores(['.next/**', 'next-env.d.ts']),
]);
