/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  roots: ['<rootDir>', '<rootDir>/../libs'],
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  // Scope coverage to production runtime code so percentages reflect real
  // business logic rather than test files, wiring, or declarative schemas.
  collectCoverageFrom: [
    '**/*.(t|j)s',
    // Exclude unit and integration test files themselves from coverage metrics.
    '!**/*.spec.ts',
    '!**/*.e2e-spec.ts',
    // Exclude NestJS module wiring files (pure DI metadata declarations).
    '!**/*.module.ts',
    // Exclude DTOs (primarily class-validator / Swagger decorators).
    // NOTE: If a DTO gains non-trivial logic (custom transforms/helpers),
    // extract that logic to a service/helper or re-include the file.
    '!**/dto/**',
    // Exclude TypeORM entities (primarily column/relation decorators).
    // NOTE: Excluding entities means entity-level logic is not tracked; if an
    // entity gains behavior (getters, computed columns, domain methods),
    // re-include it explicitly.
    '!**/entities/**',
    // Exclude enum definitions (constant declarations with no executable logic).
    '!**/enums/**',
    // Exclude barrel re-export files.
    '!**/index.ts',
    // Exclude TypeScript ambient/declaration files.
    '!**/*.d.ts',
    // Exclude static configuration factories and NestJS metadata decorators.
    '!**/*.config.ts',
    '!**/*.decorator.ts',
    // Exclude application bootstrap entrypoint (process-level wiring).
    '!main.ts',
  ],
  coverageDirectory: '../coverage',
  coverageReporters: ['text', 'text-summary', 'lcov', 'json-summary'],
  // Ratchet-only coverage thresholds set to the measured baseline (see
  // docs/testing.md). Raise these floors whenever coverage increases; never
  // lower them without an explicit documented exception in the PR.
  coverageThreshold: {
    global: {
      statements: 45,
      branches: 45,
      functions: 40,
      lines: 45,
    },
    './src/modules/stellar/': {
      statements: 48,
      branches: 36,
      functions: 35,
      lines: 48,
    },
    './src/modules/trading-engine/': {
      statements: 64,
      branches: 65,
      functions: 60,
      lines: 67,
    },
    './src/modules/escrow/': {
      statements: 86,
      branches: 89,
      functions: 69,
      lines: 87,
    },
    './src/modules/auth/': {
      statements: 52,
      branches: 32,
      functions: 29,
      lines: 51,
    },
  },
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@app/common(|/.*)$': '<rootDir>/../libs/common/src/$1',
    '^src/(.*)$': '<rootDir>/$1',
  },
};
