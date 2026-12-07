# Agent-ready repository pillars

Implement only the pillars approved in the blueprint. In a brownfield backport, apply each pillar strictly inside the agreed boundary and use baselines or changed-file ratchets outside it.

## 1. Enforced modularity and dependency boundaries

Folder conventions erode under agent edits; build-graph boundaries hold.

- Separate entrypoints/app shells, feature/domain modules, shared UI/design-system packages, and core infrastructure into distinct buildable targets or workspace packages.
- Encode the allowed dependency graph in a checkable manifest or lint rule so accidental cross-layer imports fail fast.
- Check for implicit/undeclared dependencies where the build tool supports it.
- Enable strict compiler or typechecker modes on first-party modules while preserving compatibility for third-party dependencies.
- Expose one canonical project entrypoint (such as `bin/<project>`, a `justfile`, or package scripts) covering `install`, `generate` (if applicable), `format`, `check`, and `verify`, so humans and agents invoke the same commands.

## 2. Mechanical guardrails over prose

Whenever a rule is objective and repeatable, enforce it in a fast script instead of adding paragraphs to `AGENTS.md`.

- **Formatting:** one strict formatter with both `--check`/lint and auto-format modes.
- **File-size cap:** enforce a line limit (commonly 500–600 lines for source files) to prevent sprawling god files that degrade agent context and reviewability.
- **Architectural and design-system lints:** write small, trivia-stripped (comments/strings ignored) or AST-based checks for high-value invariants—for example, requiring shared design-system components/tokens outside the design-system module, or banning raw network/storage calls outside boundary adapters.
- **Brownfield ratchets:** for an existing repo, either scope checks to the target directory/package, check only added/modified files against the base branch, or check against a committed baseline allowlist that can shrink but never grow.

## 3. Fast CI and tiered local verification

Slow CI trains everyone to batch sloppy changes or ignore checks.

- **Fast check (`check --fast` / CI):** structural checks, guidance budget, style/architecture lints, and fast pure-logic unit tests. Aim for under 10–30 seconds on standard runners with an explicit timeout.
- **Full local check (`check`):** adds project-graph generation/validation, strict formatting, and typechecking/compilation.
- **Full verification (`verify`):** runs integration/UI/end-to-end checks locally and writes a timestamped evidence bundle (git HEAD, `git status --short`, tool versions, command output, test artifacts/screenshots) into a gitignored directory such as `.agent-artifacts/verification/`.
- Keep heavy simulator, browser, or multi-device matrices out of the fast CI gate unless the team explicitly wants cloud CI to own them.

## 4. Minimal, earned agent guidance

Always-loaded instructions (`AGENTS.md`, `CLAUDE.md`, `README.md`) compete with task context on every turn.

- Keep root instructions short: repo purpose, non-obvious invariants, canonical commands, and pointers to conditional references or local skills.
- Put specialized workflows (design docs, research notes, release checklists) into on-demand skills or conditional docs rather than the root file.
- **Guidance budget check:** maintain an explicit allowlist of guidance files and per-file byte limits in your fast check. Fail CI when an unapproved guidance file is added or an existing file exceeds its byte limit without evidence.

## 5. Reproducible environment and hygiene

- Pin runtime and tool versions in a checked-in manifest (`mise.toml`, `.tool-versions`, `rust-toolchain.toml`, `pyproject.toml`, `package.json` `packageManager`, etc.).
- Ignore `.agent-artifacts/`, generated IDE/build caches, and local machine state in `.gitignore`.
- If the project ships user-facing UI, define a lightweight visual-proof expectation for UI pull requests (before/after screenshots or short clips) alongside automated checks.
