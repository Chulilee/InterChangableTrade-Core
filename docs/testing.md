# Testing & Coverage Guide

This document describes how unit, integration, and end-to-end tests are structured in **InterChangableTrade-Core**, how code coverage is scoped and enforced, and how coverage thresholds are ratcheted over time.

## Running Tests

| Command | Scope | External Services Required |
| --- | --- | --- |
| `npm test` | All Jest `*.spec.ts` files | Only for `*.integration.spec.ts` |
| `npm run test:cov` | Hermetic unit tests (`*.spec.ts`, excluding `*.integration.spec.ts`) with coverage enforcement | None |
| `npm run coverage:summary` | Prints the per-module coverage table from `coverage/coverage-summary.json` | None (run after `test:cov`) |
| `npm test -- --testPathPattern="\.integration\.spec\.ts$" --runInBand` | Integration tests (`auth.integration.spec.ts`) | PostgreSQL, Redis |
| `npm run test:e2e` | End-to-end tests (`test/*.e2e-spec.ts`) | PostgreSQL, Redis |

## Coverage Configuration (`jest.config.js`)

### Scoped `collectCoverageFrom`

Coverage is scoped to production runtime code under `src/` so reported percentages reflect meaningful business logic rather than test files or declarative wiring. The following paths are excluded (each exclusion is also commented inline in `jest.config.js`):

- `**/*.spec.ts`, `**/*.e2e-spec.ts` — test files themselves.
- `**/*.module.ts` — NestJS `@Module` DI wiring declarations.
- `**/dto/**` — Request/response DTOs composed of `class-validator` and Swagger decorators. **Note:** if a DTO gains non-trivial runtime logic (custom transforms or helpers), extract that logic to a service/helper or re-include the file.
- `**/entities/**` — TypeORM entity schemas. **Note:** excluding entities means entity-level logic is not tracked; if an entity gains behavior (getters, computed columns, or domain methods), re-include it explicitly.
- `**/enums/**` — Enum constant definitions with no executable branches.
- `**/index.ts` — Barrel re-export files.
- `**/*.d.ts` — TypeScript ambient declarations.
- `**/*.config.ts`, `**/*.decorator.ts` — Static configuration factories and metadata decorators.
- `main.ts` — Process bootstrap entrypoint.

### Reporters & CI Artifacts

Jest emits four coverage reporters:

- `text` — Detailed per-file table for local development.
- `text-summary` — Compact summary printed directly in CI logs.
- `lcov` — `coverage/lcov.info` for IDE/PR coverage tooling and CI artifact upload.
- `json-summary` — `coverage/coverage-summary.json` consumed by `scripts/coverage-summary.js`.

On every CI run (`.github/workflows/ci.yml`), the `quality` job:

1. Runs `npm run test:cov -- --ci` to enforce `coverageThreshold`.
2. Runs `node scripts/coverage-summary.js` to print a per-module breakdown in the CI log (and append a Markdown table to `$GITHUB_STEP_SUMMARY`).
3. Uploads `coverage/lcov.info` and `coverage/coverage-summary.json` as the `coverage-report` artifact via `actions/upload-artifact@v4`.

## Coverage Thresholds

Thresholds are configured in `jest.config.js` at the current measured baseline so the gate prevents regressions immediately while keeping the build green. Because Jest excludes per-directory threshold groups from `global`, `global` applies to all remaining modules outside the four explicit per-module entries:

| Scope | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| `global` (all other modules) | 45% | 45% | 40% | 45% |
| `./src/modules/stellar/` | 48% | 36% | 35% | 48% |
| `./src/modules/trading-engine/` | 64% | 65% | 60% | 67% |
| `./src/modules/escrow/` | 86% | 89% | 69% | 87% |
| `./src/modules/auth/` | 52% | 32% | 29% | 51% |

*(Financially sensitive modules — `stellar`, `trading-engine`, `escrow`, and `auth` — carry dedicated per-directory floors so a drop in one cannot be masked by gains elsewhere.)*

## Ratchet Process

Coverage floors are **ratchet-only**:

1. Whenever a PR meaningfully increases coverage (by ≥ 2 percentage points) in `global` or any per-module threshold, bump the corresponding floor(s) in `jest.config.js` to lock in the gain and update the table above.
2. Run `npm run test:cov && npm run coverage:summary` locally to confirm all floors pass with the new numbers.
3. Never add assertion-free "coverage padding" tests solely to raise a number — prioritize testing edge cases, error paths, and state transitions.

## Requesting a Temporary Exception

Lowering a threshold is discouraged and should only happen for legitimate refactors (for example, deleting dead code with high branch coverage or introducing a new module whose integration tests run in a separate job):

1. Open the PR with a clear explanation in the description citing the exact metric(s) affected and why coverage temporarily dropped.
2. Link a follow-up tracking issue to restore or exceed the previous threshold.
3. Obtain explicit approval from a maintainer before merging the lowered floor.
