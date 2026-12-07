# Guidance ablation

Standing instructions (`AGENTS.md`, `CLAUDE.md`, local skills) have a real context cost and can even hurt performance when they over-constrain or distract an agent. Use a small blinded ablation when establishing or expanding a repo's guidance budget so every kept file earns its bytes.

## When to run an ablation

- **Skip** for a tiny repo with a few lines of obvious commands and conventions—just enforce a byte limit.
- **Run** before locking in multi-file guidance, adding new standing rules, or deciding whether a verbose guide actually beats a minimal `AGENTS.md` plus mechanical checks.

## Minimal A / B / C design

Keep the experiment small, reproducible, and pinned to one base commit:

- **Condition A (full):** all current tracked guidance files unchanged.
- **Condition B (candidate):** trimmed guidance or a specific rule moved out of prose into a mechanical check.
- **Condition C (baseline):** minimal root `AGENTS.md` only (or no extra guidance beyond project commands).

Use **1–2 realistic frozen tasks** drawn from the repo's actual work (for example, adding a small feature across module boundaries or fixing a real bug). Run **3 replicates per condition** on clean ephemeral checkouts with user-global configs and web search disabled so only repo state varies.

## Blinded scoring

1. **Automated probes first:** run the repo's build, tests, module-graph check, and style/architecture checks on each run's diff.
2. **Blinded rubric judge:** strip condition labels, file paths that leak the condition, and run metadata; have a pinned judge model score the anonymized diffs and probe outputs against a concrete rubric.
3. **Decision rule:** require a meaningful gain (for example, at least a 2-point median improvement on the rubric, with no regression on automated probes) for extra guidance to earn its bytes.

## Acting on the result

- **No clear gain over C:** cut the extra prose. Keep the root doc minimal.
- **Gain comes from a checkable rule:** move that rule into `tools/checks/` and shrink the prose to a one-line pointer or remove it entirely.
- **Clear gain from non-automatable guidance:** keep the file, record its byte size in the guidance-budget check, and require fresh evidence before expanding the limit.

Pair with `bounds-measure` before trusting or reporting noisy deltas.
