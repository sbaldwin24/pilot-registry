import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import eslintPluginEslintComments from 'eslint-plugin-eslint-comments';
import eslintPluginImport from 'eslint-plugin-import';
import eslintPluginJsdoc from 'eslint-plugin-jsdoc';
import eslintPluginPromise from 'eslint-plugin-promise';
import eslintPluginRegexp from 'eslint-plugin-regexp';
import eslintPluginSecurity from 'eslint-plugin-security';
import eslintPluginSonarjs from 'eslint-plugin-sonarjs';
import eslintPluginUnicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

export default [
  /** Global ignores */
  {
    ignores: [
      'dist/',
      'build/',
      'coverage/',
      'node_modules/',
      '**/.min.',
      'client/coverage/',
      'scss/node_modules/',
      'webpack/node_modules/',
      'client/jest.config.mjs'
    ]
  },

  /** JavaScript baseline */
  js.configs.recommended,

  /** TypeScript configs */
  ...tseslint.configs.recommended,

  /** Main configuration */
  {
    files: ['client/**/*.{js,mjs,cjs,ts,cts,mts,tsx}'],

    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        project: ['./client/tsconfig.json']
      },
      globals: {
        window: 'readonly',
        document: 'readonly',
        console: 'readonly',
        module: 'readonly',
        require: 'readonly',
        process: 'readonly'
      }
    },

    linterOptions: {
      reportUnusedDisableDirectives: true
    },

    plugins: {
      '@typescript-eslint': tseslint.plugin,
      import: eslintPluginImport,
      unicorn: eslintPluginUnicorn,
      promise: eslintPluginPromise,
      security: eslintPluginSecurity,
      jsdoc: eslintPluginJsdoc,
      regexp: eslintPluginRegexp,
      sonarjs: eslintPluginSonarjs,
      'eslint-comments': eslintPluginEslintComments
    },

    settings: {
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          project: './client/tsconfig.json'
        },
        node: {
          extensions: ['.js', '.jsx', '.ts', '.tsx']
        }
      },
      jsdoc: { mode: 'typescript' }
    },

    rules: {
      /** Turn off core rules in favor of TS-aware versions */
      'no-undef': 'off',
      'no-unused-vars': 'off',
      'no-shadow': 'off',
      'no-use-before-define': 'off',

      /** General code cleanliness and complexity */
      'no-warning-comments': [
        'warn',
        { terms: ['todo', 'fixme'], location: 'start' }
      ],
      'max-params': ['warn', 4],
      'max-depth': ['warn', 3],
      complexity: ['warn', 10],
      'max-lines-per-function': [
        'warn',
        { max: 80, skipBlankLines: true, skipComments: true }
      ],
      'max-nested-callbacks': ['warn', 2],
      'max-statements': ['warn', 25],
      'id-length': 'off',
      'one-var': 'off',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-plusplus': 'off',
      'no-ternary': 'off',
      'no-void': ['error', { allowAsStatement: true }],

      /** TypeScript strictness */
      '@typescript-eslint/consistent-type-definitions': ['warn', 'type'],
      '@typescript-eslint/consistent-type-imports': [
        'warn',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' }
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unsafe-assignment': 'warn',
      '@typescript-eslint/no-unsafe-call': 'warn',
      '@typescript-eslint/no-unsafe-member-access': 'warn',
      '@typescript-eslint/no-unsafe-return': 'warn',
      '@typescript-eslint/explicit-function-return-type': [
        'warn',
        {
          allowExpressions: true,
          allowHigherOrderFunctions: true,
          allowDirectConstAssertionInArrowFunctions: true
        }
      ],
      '@typescript-eslint/array-type': [
        'warn',
        { default: 'array-simple', readonly: 'array-simple' }
      ],
      '@typescript-eslint/no-inferrable-types': [
        'warn',
        { ignoreParameters: true, ignoreProperties: true }
      ],
      '@typescript-eslint/prefer-nullish-coalescing': [
        'warn',
        { ignoreTernaryTests: false }
      ],
      '@typescript-eslint/prefer-optional-chain': 'warn',
      '@typescript-eslint/no-floating-promises': [
        'warn',
        { ignoreVoid: true, ignoreIIFE: false }
      ],

      /** Imports and module hygiene */
      'import/order': [
        'error',
        {
          groups: [
            ['builtin', 'external'],
            ['internal'],
            ['parent', 'sibling', 'index'],
            ['type']
          ],
          'newlines-between': 'always',
          alphabetize: { order: 'asc', caseInsensitive: true }
        }
      ],
      'import/newline-after-import': 'error',
      'import/no-default-export': 'error',
      'import/no-cycle': ['error', { maxDepth: 1 }],
      'import/no-duplicates': 'error',
      'import/no-deprecated': 'warn',
      'import/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: [
            'vite.config.{ts,cts,mts}',
            'eslint.config.*',
            'client/**/*.test.{ts,tsx}',
            'client/**/*.spec.{ts,tsx}',
            'client/**/tests/**',
            '**/*.config.{ts,cts,mts}',
            'scripts/**',
            'webpack/**',
            'e2e/**'
          ]
        }
      ],

      /** Unicorn for modern best practices and perf */
      'unicorn/prefer-node-protocol': 'error',
      'unicorn/prefer-top-level-await': 'error',
      'unicorn/no-array-push-push': 'error',
      'unicorn/no-useless-length-check': 'error',
      'unicorn/no-array-callback-reference': 'off',
      'unicorn/no-null': 'off',
      'unicorn/prevent-abbreviations': [
        'warn',
        { replacements: { props: false, ref: false } }
      ],
      'unicorn/no-new-array': 'off',
      'unicorn/filename-case': [
        'error',
        { cases: { kebabCase: true, pascalCase: true, camelCase: true } }
      ],

      /** Promises and async */
      'promise/prefer-await-to-then': 'warn',
      'promise/no-multiple-resolved': 'error',

      /** Security */
      'security/detect-object-injection': 'off',
      'security/detect-non-literal-fs-filename': 'warn',

      /** RegExp correctness and perf */
      'regexp/no-dupe-disjunctions': 'error',
      'regexp/optimal-quantifier-concatenation': 'error',

      /** SonarJS */
      'sonarjs/cognitive-complexity': ['warn', 15],
      'sonarjs/no-identical-functions': 'error',

      /** JSDoc */
      'jsdoc/require-jsdoc': 'off',

      /** ESLint comments hygiene */
      'eslint-comments/no-unused-disable': 'error'
    }
  },

  /** Test files configuration */
  {
    files: [
      'client/**/*.test.ts',
      'client/**/*.spec.ts',
      'client/**/tests/**/*.ts'
    ],
    languageOptions: {
      globals: {
        jest: 'readonly'
      }
    },
    rules: {
      'import/no-default-export': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-explicit-any': ['warn', { fixToUnknown: true }]
    }
  },

  /** Node.js build and config files */
  {
    files: [
      '*.config.{js,mjs}',
      'build*.{js,mjs}',
      'webpack.config.*',
      'jest.config.*',
      'playwright.config.*'
    ],
    languageOptions: {
      sourceType: 'module',
      globals: {
        __dirname: 'readonly',
        __filename: 'readonly',
        console: 'readonly',
        process: 'readonly',
        module: 'readonly',
        require: 'readonly',
        exports: 'readonly',
        Buffer: 'readonly',
        global: 'readonly'
      }
    },
    rules: {
      'import/no-default-export': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      'unicorn/prefer-node-protocol': 'off',
      '@typescript-eslint/no-unused-vars': 'off'
    }
  },

  /** CommonJS files */
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'script' }
  },

  /** Prettier config to disable conflicting rules */
  eslintConfigPrettier
];
