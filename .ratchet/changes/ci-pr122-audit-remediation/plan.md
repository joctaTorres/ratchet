# ci-pr122-audit-remediation

## Why

PR #122's CI fails the dependency-audit gate. `pnpm audit --json` reports 4 high
and 2 critical advisories (with coverage 95.58% and CLI smoke passing):

- `cross-spawn` 7.0.6 — critical GHSA-ghv9-86vm-4v8m (command injection on
  Windows when spawning batch files) and high GHSA-m6qr-m48x-3xhh /
  GHSA-w3gc-668g-rf8f (Windows argument/command injection); patched in 7.1.1+.
  Present as the direct dependency (pinned to 7.0.6) and transitively through
  eslint / typescript-eslint.
- `vite` 7.3.5 — critical GHSA-p4f5-76q4-ffq7 (network-exposed dev server RCE)
  and high GHSA-587h-7wmj-h5pm (Windows existsSync bypass); patched in
  7.3.7 / 7.3.8. Pulled transitively by vitest 3.2.6.
- `zod` 4.4.3 — high GHSA-mrhx-c7xc-m3w5 (memory exhaustion on oversized
  constrained collections); patched in 4.6.6+.

The gate itself is correct and stays untouched; the fix is to genuinely move
each flagged dependency to its patched version.

## What Changes

- `package.json`: bump direct `cross-spawn` from `7.0.6` to `7.1.2`, and the
  `zod` floor from `^4.0.17` to `^4.6.7`.
- `pnpm-workspace.yaml`: add per-major overrides `cross-spawn@7: 7.1.2` and
  `vite@7: 7.3.8` (matching the existing override pattern), and document both
  advisories in the security-remediation comment.
- `pnpm-lock.yaml`: regenerated so every resolved cross-spawn / vite / zod copy
  is at the patched version; no unrelated package changes.
- No change to `.github/workflows/ci.yml`, `src/core/ci/dependency-audit-gate.ts`,
  or the audit threshold.
- Implements `features/ci/pr122-audit-remediation.feature`.

## Design

**Severity classification (security-remediation standard).** The advisories
trip the gate at its `high` threshold (and two are critical), so this is a
severe exposure: every material requirement is remediated in this change, with
no partial fix and no gate bypass.

**Material requirements of the exposure**, each mapped to a task below:

1. R1 — No resolved cross-spawn below 7.1.2 remains anywhere in the tree —
   direct dependency and eslint-chain transitive copies both lifted.
2. R2 — No resolved vite below 7.3.8 remains in the vitest dependency chain.
3. R3 — No resolved zod below 4.6.6 remains as the direct dependency.
4. R4 — The unmodified dependency-audit gate passes at its unchanged `high`
   threshold with zero high/critical findings.
5. R5 — No other major of the flagged packages (cross-spawn, vite, zod) is
   flagged for these advisories; confirm from the audit report.

**Approach.** Minimal compatible upgrades plus the repository's established
per-major `overrides` pattern in `pnpm-workspace.yaml` rather than a major
vitest/eslint upgrade: `vite@7` satisfies vitest 3's declared range
(`^5.0.0 || ^6.0.0 || ^7.0.0-0`), `cross-spawn@7.1.2` stays on major 7, and
`zod` 4.6.7 is a minor bump within the existing caret range.

**Testing (testing standard).** No product behavior changes, so no new unit or
integration test is added; the proof is the existing audit gate plus the full
existing suite, build, lint, coverage and CLI e2e smoke staying green (the
updated packages are exercised by lint tooling, vitest and the runtime).

**Documentation (documentation standard).** No CLI command, flag, config key,
generated artifact, or public API changes, so no `docs/` Reference entry or
`README.md` surface is affected; the only documentation is the security
remediation comment in `pnpm-workspace.yaml`.

**Close-claim.** Honest close wording ("fixes the PR #122 audit failure") is
asserted only after the verification tasks pass.

## Tasks

- [x] 1.1 In `package.json`, set `cross-spawn` to `7.1.2` and `zod` to `^4.6.7` (R1, R3)
- [x] 1.2 In `pnpm-workspace.yaml`, add `cross-spawn@7: 7.1.2` and `vite@7: 7.3.8` overrides and update the security-remediation comment (R1, R2)
- [x] 1.3 Regenerate `pnpm-lock.yaml` with `pnpm install` and confirm `pnpm why cross-spawn`, `pnpm why vite`, `pnpm why zod` resolve only to the patched versions (R1, R2, R3)
- [x] 2.1 Run `pnpm audit --json > audit/audit-report.json` and `node dist/core/ci/dependency-audit-gate.js`; confirm zero high/critical findings and a green gate exit (R4)
- [x] 2.2 Confirm the audit report flags no other major of cross-spawn, vite, or zod for these advisories (R5)
- [x] 2.3 Confirm `.github/workflows/ci.yml` and `src/core/ci/dependency-audit-gate.ts` are unchanged versus main (R4)
- [x] 2.4 Run the full CI sequence locally: `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm lint`, `pnpm vitest run`, `pnpm vitest run --coverage` + coverage gate, CLI e2e smoke + e2e gate (R4)
- [x] 3.1 Documentation (documentation standard): ensure the `pnpm-workspace.yaml` remediation comment names the GHSA ids and patched versions; confirm no `docs/` Reference file or `README.md` describes the pinned versions (none require updating)
