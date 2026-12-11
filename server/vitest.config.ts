import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Locally, read TEST_DATABASE_URL etc. from .env; test workers inherit the
// environment. In CI the variables are set by the workflow instead.
if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['test/setup/global-setup.ts'],
    // Integration tests share one real test database and wipe it between tests,
    // so test files must not run at the same time.
    fileParallelism: false,
    // Console output for people, JUnit XML as a machine-readable test report.
    reporters: ['default', 'junit'],
    outputFile: { junit: './test-results/junit.xml' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts', 'src/index.ts'],
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
});
