---
name: bounds-init
description: "Set up a new repository—or backport a bounded subsystem of an existing one—for high-trust agent development: researched stack tooling, enforced modularity, mechanical guardrails, fast CI, tiered verification, and minimal, ablation-tested agent guidance. Pairs with bounds-grill, bounds-research, bounds-architect, bounds-agent-docs, and bounds-create-verification."
license: MIT
---

# Bounds init

Bootstrap a new project—or backport a bounded slice of an existing repository—so coding agents move fast without drifting. Prefer mechanical checks over prose, fast feedback over slow pipelines, and verified tool choices over memory.

## 1. Inspect and scope

Inspect the repository (or the user-named directory, package, or subsystem) before proposing changes: language, build system, package manager, existing linters, CI, tests, and standing agent docs.

Choose the mode from what exists:
- **Greenfield:** establish the full foundation before feature code accumulates.
- **Brownfield backport:** scope guardrails to the named subsystem, package, or newly touched files. Baseline or ratchet legacy debt rather than rewriting unrelated code.

## 2. Align before scaffolding

Surface product and engineering tradeoffs before writing configuration. If `bounds-grill` is available, use it (or run short numbered rounds with recommended answers) to settle:
- Target platforms, runtimes, and strictness tolerance.
- Module boundaries worth enforcing now vs. deferring.
- Fast CI budget (typically seconds) vs. local end-to-end verification.
- Brownfield boundary and ratchet policy, when backporting.
- Whether standing guidance warrants a blinded ablation harness.

Stop and confirm the blueprint with the user before adding tools, CI jobs, or structural changes.

## 3. Research stack tooling

Read [research matrix](references/research-matrix.md). Use `bounds-research` when available (otherwise check official docs and installed versions directly) to pick maintained tools for modularity and dependency-boundary enforcement, formatting, linting, strict compiler modes, and toolchain pinning. Verify exact commands and versions; never guess flags from memory.

## 4. Build the pillars

Read [pillars](references/pillars.md) and implement only the approved items:
- **Enforced modularity:** buildable targets or packages with a mechanically checked dependency graph and strict compiler/typechecker mode on first-party code. Use `bounds-architect` when module or state shape is nontrivial.
- **Mechanical guardrails:** formatter, file-size cap, and targeted architectural or design-system lints in place of repeated prose rules.
- **Fast CI and tiered verification:** one canonical project command separating a fast CI check (seconds) from full local verification that writes durable evidence to a gitignored scratch directory.
- **Minimal guidance:** concise always-loaded docs via `bounds-agent-docs`, guarded by an allowlist and byte budget so instructions cannot bloat silently.
- **Reproducible environment:** pinned toolchains and clean ignore rules.

When guidance grows or before locking in standing instructions, read [guidance ablation](references/guidance-ablation.md) to verify prose earns its context cost on frozen tasks; pair with `bounds-measure` when vetting scores.

## 5. Verify and hand off

Run every new command, check, and CI fast-path end to end; report commands, timings, and remaining gaps. Point to `bounds-create-verification` once a runnable surface exists, and `bounds-retro` to turn repeated corrections into new guardrails. If a sibling skill is absent, say so and perform the step directly.
