# rct-update-workflow

## Why

An in-flight change's planning artifacts (`plan.md` and `features/**/*.feature`) drift as implementation reveals gaps or reviewers ask for revisions, but there is no safe, first-class way to revise them: hand-editing can silently drop issue-originating scope, corrupt batch-managed changes, or leave scenarios and tasks incoherent. Issue #120 asks for a `/rct:update` workflow (skill `ratchet-update-change`) that reconciles and revises existing planning artifacts under explicit, per-revision human control.

## What Changes

- **New workflow template module** `src/core/templates/workflows/update-change.ts` exporting `getUpdateChangeSkillTemplate` (skill name `ratchet-update-change`) and `getRctUpdateCommandTemplate` (command `RCT: Update`, id `update`), built from one shared body so the skill and command surfaces cannot drift.
- **Workflow semantics**: select an existing change like apply/verify and announce `Using change: <name>`; accept a specific change or a consistency review; refuse batch members by scanning `.ratchet/batches/*/batch.yaml` without editing or mutating manifests/proof-of-work; draft every revision before writing; reconcile `plan.md` and `features/**/*.feature` bidirectionally; propose nothing when already coherent; require explicit per-revision confirmation with a plain-prose fallback and leave rejected artifacts untouched; un-tick invalidated completed tasks (`[x]` -> `[ ]`); recommend a fresh `/rct:propose` when intent changes; never edit implementation code; point to `/rct:apply` or `/rct:verify` without running either.
- **Shared reconciliation fragments**: embed `ISSUE_RECONCILIATION_PRE_AUTHORING`, `ISSUE_RECONCILIATION_POST_AUTHORING`, `CLOSE_CLAIM_RULES`, and `STOP_AND_SURFACE_GUARDRAIL` from `scope-reconciliation.ts` verbatim, so dropping issue-originating scope invokes the never-self-approve-omission policy and security-relevant de-scopes halt to ask the user.
- **Registration and generation wiring**: add the `update` workflow to `CORE_WORKFLOWS` and `ALL_WORKFLOWS` in `src/core/profiles.ts`, to `src/core/shared/skill-generation.ts`, `src/core/shared/tool-detection.ts` (`SKILL_NAMES`, `COMMAND_IDS`), `src/core/profile-sync-drift.ts` (`WORKFLOW_TO_SKILL_DIR`), and the init/update integration points that install and remove workflow artifacts.
- **Template facade**: re-export the new template getters from `src/core/templates/skill-templates.ts`.
- **Documentation**: update `README.md` and `docs/configuration/generated-artifacts.md` for `/rct:update` and `ratchet-update-change`.
- **Tests**: add workflow tests for semantics/safety, generation/registration across adapters, profiles, and tool detection, plus no-op, rejection, and batch-guard cases.
- **Review hardening**: include task un-ticks inside confirmable `plan.md` revisions (never write an unconfirmed un-tick; tell the user if a rejected plan revision leaves a task falsely ticked); couple dependent plan/feature revisions so all decisions are collected before writing and a partial rejection writes none of the coupled set; treat issue references cited in the loaded `plan.md` and feature files as originating issues; refresh the shared `scope-reconciliation.ts` comments to list `update` as a consumer.
- No **BREAKING** changes: existing workflows, CLI flags, config keys, and manifest schemas are unchanged; `ratchet init`/`update` simply gain a new generated skill and command.

Implements `features/update-change/select-and-guard.feature`, `features/update-change/scope-reconciliation-safety.feature`, `features/update-change/generation-and-registration.feature`, and `features/update-change/docs-and-tests.feature`.

## Design

**One body, two surfaces.** Following the pattern already used by `propose.ts`, `update-change.ts` builds the workflow text once and exposes it through both `getUpdateChangeSkillTemplate` and `getRctUpdateCommandTemplate`, differing only in the surface-specific input line and closing prompt. This satisfies the `delegated-lifecycle` standard: exactly one author of lifecycle instruction text, consumed by both interactive skill invocation and any headless path, with no parallel copy.

**Safety through sequence and gates.** The workflow's ordering is its safety mechanism: select and announce the change, then run the batch guard before touching anything, then read and reconcile both artifacts into a draft, then confirm each revision individually before writing. Batch refusal happens before any write or mutation so batch manifests and proof-of-work records stay intact. A rejected revision leaves its artifact untouched because confirmation precedes writing each draft. When no revision is warranted the workflow reports coherence and stops. Intent-level changes are redirected to `/rct:propose`, and implementation code is out of bounds, keeping the boundary between planning and implementation explicit.

**Shared fragments instead of prose copies.** The reconciliation and guardrail rules are imported from `scope-reconciliation.ts` and interpolated verbatim rather than restated. This keeps the never-self-approve-omission and stop-and-surface policies mechanically verifiable (`toContain(CONSTANT)`) and prevents drift between `propose`, `propose-batch`, `decompose-phase`, and `update`. The fragments stay agent-neutral with a plain-prose fallback for confirmation prompts and tracker-neutral issue access, honoring `multi-agent-support`, `generalizable-defaults`, and `instruction-fed-config`.

**Registration is data-driven.** Adding `update` to the profile lists and the skill/command registries lets every adapter, tool-detection check, profile-sync drift check, and init/update path pick it up through existing loops. The skill directory name `ratchet-update-change` is mapped once in `WORKFLOW_TO_SKILL_DIR`, and the command id `update` flows through `getCommandTemplates`/`getCommandContents` without adapter special-casing.

**Documentation and tests as first-class tasks.** Per the `documentation` and `testing` standards, reference docs and README are updated in the same change, and behavior tests exercise safety properties (batch refusal, rejection leaves artifact untouched, no-op), verbatim fragment containment, and generation/registration across adapters, profiles, and tools.

## Tasks

- [x] 1.1 Create `src/core/templates/workflows/update-change.ts` with one shared body and export `getUpdateChangeSkillTemplate` (name `ratchet-update-change`) and `getRctUpdateCommandTemplate` (name `RCT: Update`, id `update`)
- [x] 1.2 Implement change selection and `Using change: <name>` announcement, consistency-review acceptance, bidirectional plan/feature reconciliation, draft-before-write, no-op behavior, per-revision confirmation with plain-prose fallback and rejection handling, task un-ticking, intent-change redirect, no implementation edits, and next-step pointer
- [x] 1.3 Implement the batch guard that scans `.ratchet/batches/*/batch.yaml` and refuses batch members without editing artifacts or mutating manifests/proof-of-work
- [x] 1.4 Embed `ISSUE_RECONCILIATION_PRE_AUTHORING`, `ISSUE_RECONCILIATION_POST_AUTHORING`, `CLOSE_CLAIM_RULES`, and `STOP_AND_SURFACE_GUARDRAIL` from `scope-reconciliation.ts` verbatim
- [x] 1.5 Include every task un-tick in the drafted `plan.md` revision so it is confirmed with that revision; when a `plan.md` revision is rejected leave `plan.md` untouched and tell the user if a task is left falsely ticked
- [x] 1.6 Identify dependent plan/feature revisions as a coupled set, collect all decisions for the set before writing any member, and on partial rejection write none of the coupled set, leave rejected artifacts untouched, explain why, and offer to redraft and reconfirm
- [x] 1.7 Treat issue references found in the loaded `plan.md` and feature files as originating issues in the update workflow, in addition to the shared pre-authoring criteria
- [x] 2.1 Re-export the update template getters from `src/core/templates/skill-templates.ts`
- [x] 2.2 Add `update` to `CORE_WORKFLOWS`, `ALL_WORKFLOWS`, `WORKFLOW_TO_SKILL_DIR`, `SKILL_NAMES`, `COMMAND_IDS`, and `getSkillTemplates`/`getCommandTemplates` in `skill-generation.ts`
- [x] 2.3 Wire init/update integration points so the update skill and command are installed and removed with the configured profile
- [x] 2.4 Update the stale `scope-reconciliation.ts` comments to name `update` as a consumer of the shared fragments and stop describing only three workflows
- [x] 3.1 Add tests covering update workflow semantics and safety, no-op and rejection behavior, the batch guard refusal, and verbatim scope-reconciliation fragment containment
- [x] 3.2 Add tests for generation and registration across command adapters, profiles, tool detection, profile-sync drift, and init integration
- [x] 3.3 Add tests for un-tick confirmation and rejection safety, coupled-revision partial rejection, and issue references in change artifacts counting as originating
- [x] 4.1 Documentation task (required by the `documentation` standard): update `docs/configuration/generated-artifacts.md` to describe the `ratchet-update-change` skill and `update` command, and update `README.md` to document `/rct:update` and `ratchet-update-change`
- [x] 5.1 Run `pnpm test`, `pnpm run build`, and `pnpm run lint`, and fix any failures
