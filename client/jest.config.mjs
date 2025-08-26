export default {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',

  /** Test file patterns */
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.{ts,tsx}',
    '<rootDir>/src/**/*.{test,spec}.{ts,tsx}'
  ],

  /** Setup files */
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],

  /** Module name mapping for path aliases */
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@builders/(.*)$': '<rootDir>/src/builders/$1',
    '^@components/(.*)$': '<rootDir>/src/components/$1',
    '^@patterns/(.*)$': '<rootDir>/src/patterns/$1',
    '^@strategies/(.*)$': '<rootDir>/src/strategies/$1',
    '^@utils/(.*)$': '<rootDir>/src/utils/$1'
  },

  /** TypeScript configuration for Jest */
  extensionsToTreatAsEsm: ['.ts'],

  /** Transform configuration */
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          verbatimModuleSyntax: false,
          esModuleInterop: true
        }
      }
    ]
  },

  /** Coverage configuration */
  collectCoverage: false, // Disabled by default for faster testing
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/test/**',
    '!src/**/__tests__/**',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/*.spec.{ts,tsx}'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],

  /** Coverage thresholds */
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80
    }
  },

  /** Module file extensions */
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],

  /** Test timeout */
  testTimeout: 10000,

  /** Mock configuration */
  clearMocks: true,
  restoreMocks: true,

  /** Verbose output */
  verbose: true,

  /** Error handling */
  errorOnDeprecated: true,

  /** Performance monitoring */
  maxWorkers: '50%'
};
