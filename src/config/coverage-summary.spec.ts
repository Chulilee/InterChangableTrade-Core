import * as path from 'path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const jestConfig = require('../../jest.config');
const {
  resolveModuleName,
  aggregateByModule,
  formatMarkdownTable,
  formatConsoleTable,
  // eslint-disable-next-line @typescript-eslint/no-require-imports
} = require('../../scripts/coverage-summary');

describe('Coverage configuration and per-module summary', () => {
  describe('jest.config.js coverage settings', () => {
    it('scopes collectCoverageFrom and excludes non-logic files', () => {
      expect(jestConfig.collectCoverageFrom).toEqual(
        expect.arrayContaining([
          '**/*.(t|j)s',
          '!**/*.spec.ts',
          '!**/*.module.ts',
          '!**/dto/**',
          '!**/entities/**',
          '!**/enums/**',
          '!**/index.ts',
          '!**/*.d.ts',
          '!**/*.config.ts',
          '!**/*.decorator.ts',
        ]),
      );
    });

    it('configures text-summary, lcov, and json-summary reporters', () => {
      expect(jestConfig.coverageReporters).toEqual(
        expect.arrayContaining([
          'text',
          'text-summary',
          'lcov',
          'json-summary',
        ]),
      );
    });

    it('enforces global and per-directory thresholds for financially sensitive modules', () => {
      const thresholds = jestConfig.coverageThreshold;
      expect(thresholds.global).toBeDefined();
      expect(thresholds['./src/modules/stellar/']).toBeDefined();
      expect(thresholds['./src/modules/trading-engine/']).toBeDefined();
      expect(thresholds['./src/modules/escrow/']).toBeDefined();
      expect(thresholds['./src/modules/auth/']).toBeDefined();

      for (const scope of Object.values(thresholds) as Array<
        Record<string, number>
      >) {
        expect(scope.statements).toBeGreaterThan(0);
        expect(scope.branches).toBeGreaterThan(0);
        expect(scope.functions).toBeGreaterThan(0);
        expect(scope.lines).toBeGreaterThan(0);
      }
    });
  });

  describe('scripts/coverage-summary.js', () => {
    const fakeCwd = path.resolve('/repo');

    it('maps file paths to logical module buckets', () => {
      expect(
        resolveModuleName(
          path.join(fakeCwd, 'src/modules/escrow/escrow.service.ts'),
          fakeCwd,
        ),
      ).toBe('modules/escrow');
      expect(
        resolveModuleName(
          path.join(fakeCwd, 'src/config/configuration.ts'),
          fakeCwd,
        ),
      ).toBe('config');
      expect(
        resolveModuleName(
          path.join(fakeCwd, 'libs/common/src/helper.ts'),
          fakeCwd,
        ),
      ).toBe('libs/common');
      expect(
        resolveModuleName(path.join(fakeCwd, 'src/app.service.ts'), fakeCwd),
      ).toBe('root');
    });

    it('aggregates file metrics per module and formats console and markdown tables', () => {
      const summary = {
        total: {
          lines: { total: 20, covered: 15, skipped: 0, pct: 75 },
          statements: { total: 20, covered: 15, skipped: 0, pct: 75 },
          functions: { total: 4, covered: 3, skipped: 0, pct: 75 },
          branches: { total: 10, covered: 8, skipped: 0, pct: 80 },
        },
        [path.join(fakeCwd, 'src/modules/escrow/a.ts')]: {
          lines: { total: 10, covered: 10, skipped: 0, pct: 100 },
          statements: { total: 10, covered: 10, skipped: 0, pct: 100 },
          functions: { total: 2, covered: 2, skipped: 0, pct: 100 },
          branches: { total: 5, covered: 5, skipped: 0, pct: 100 },
        },
        [path.join(fakeCwd, 'src/modules/auth/b.ts')]: {
          lines: { total: 10, covered: 5, skipped: 0, pct: 50 },
          statements: { total: 10, covered: 5, skipped: 0, pct: 50 },
          functions: { total: 2, covered: 1, skipped: 0, pct: 50 },
          branches: { total: 5, covered: 3, skipped: 0, pct: 60 },
        },
      };

      const aggregated = aggregateByModule(summary, fakeCwd);
      expect(aggregated.rows).toEqual([
        {
          name: 'modules/auth',
          files: 1,
          statements: 50,
          branches: 60,
          functions: 50,
          lines: 50,
        },
        {
          name: 'modules/escrow',
          files: 1,
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
      ]);
      expect(aggregated.total.files).toBe(2);
      expect(aggregated.total.lines).toBe(75);

      const md = formatMarkdownTable(aggregated);
      expect(md).toContain('### Per-Module Test Coverage Summary');
      expect(md).toContain('| `modules/escrow` | 1 | 100.00% |');
      expect(md).toContain('| **TOTAL** | **2** | **75.00%** |');

      const consoleOut = formatConsoleTable(aggregated);
      expect(consoleOut).toContain('modules/auth');
      expect(consoleOut).toContain('modules/escrow');
      expect(consoleOut).toContain('TOTAL');
    });
  });
});
