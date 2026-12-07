# Stack research matrix

Never pick tooling from memory alone. Verify current stable releases, maintenance health, and compatibility with the project's runtime from primary sources (official docs, release notes, installed versions).

## What to research for any stack

For each slot, compare 2–3 viable options and recommend one with concrete tradeoffs (setup cost, check speed, IDE/agent ergonomics, CI footprint):

1. **Toolchain pinner:** reproducible compiler, runtime, and CLI versions across machines.
2. **Modularity / project graph:** how modules are declared and how illegal imports or implicit dependencies are rejected.
3. **Strictness mode:** compiler flags or static typechecker settings for first-party code.
4. **Formatter & linter:** fast, deterministic formatting plus custom/architectural lint rules.
5. **Fast unit test runner & end-to-end verification driver:** sub-second or few-second pure-logic tests plus a scriptable user-surface driver.

## Starting points by ecosystem (verify before adopting)

| Ecosystem | Toolchain | Modularity & graph | Formatter & lint | Strictness |
| --- | --- | --- | --- | --- |
| **Apple / Swift** | `mise` + Xcode version pin | Tuist (`tuist inspect dependencies --only implicit`, generated-project checks) or SwiftPM targets | `swift-format` + custom Python/SwiftSyntax checks | Swift 6 language mode on first-party targets |
| **TypeScript / JS** | `mise` / `corepack` + `pnpm` | Workspace packages + `dependency-cruiser`, `eslint-plugin-boundaries`, or Turborepo/Nx tags | Biome or Oxlint + Prettier | `tsconfig` `strict`, `noUncheckedIndexedAccess`, `isolatedDeclarations` |
| **Python** | `mise` + `uv` | Workspace packages + `tach` or `import-linter` | `ruff` (format + lint) + custom AST checks | `pyright` or `mypy --strict` |
| **Rust** | `rust-toolchain.toml` | Cargo workspace crates + `cargo-deny` / feature boundaries | `rustfmt` + `clippy` (`-D warnings` in CI) | Workspace lints in `Cargo.toml` |
| **Go** | `go.mod` toolchain directive | `internal/` packages + Go workspaces + `depguard` | `gofmt` + `golangci-lint` | `go vet`, `-race` in tests |
| **JVM / Android** | Gradle wrapper + JVM toolchain | Gradle subprojects + Dependency Analysis plugin / Konsist / ArchUnit | `ktfmt` / Spotless + `detekt` / `ktlint` | Strict Kotlin compiler flags, explicit API mode for libraries |

## Selection rules

- **Prefer native or single-binary fast tools** when they cover 90% of the need; avoid heavy plugin stacks that take longer to boot than to run.
- **Avoid premature monorepo machinery** on a small single-app repo; start with the lightest real boundary mechanism the ecosystem offers.
- **Check brownfield friction:** in an existing repo, prefer tools that support directory scoping, `--changed-since`, or baselines so adoption does not require a repo-wide formatting diff.
- **Record versions and sources:** cite the verified tool versions and official documentation links in the blueprint presented to the user.
