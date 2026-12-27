/**
 * Update existing change workflow skill + command templates.
 *
 * `/rct:update` revises an in-flight change's planning artifacts (`plan.md` and
 * `features/**\/*.feature`) under explicit, per-revision human control.
 *
 * **One body, two surfaces.** The skill's `instructions` and the command's
 * `content` are the SAME body, produced by {@link buildUpdateChangeBody} and
 * differing in exactly two lines: the **Input** line and the closing **Prompt**
 * line. Those two deltas are the builder's only parameters, so the skill and
 * command surfaces cannot drift.
 *
 * The originating-issue reconciliation procedure and the close-claim /
 * stop-and-surface guardrails are interpolated verbatim from
 * `./scope-reconciliation.js`, the single author of those rules. The batch
 * guard is a conservative default: a change owned by a batch is refused before
 * anything is read or written, leaving batch manifests and proof-of-work intact.
 */
import type { SkillTemplate, CommandTemplate } from '../types.js';
import {
  ISSUE_RECONCILIATION_PRE_AUTHORING,
  ISSUE_RECONCILIATION_POST_AUTHORING,
  CLOSE_CLAIM_RULES,
  STOP_AND_SURFACE_GUARDRAIL,
} from './scope-reconciliation.js';

/** The two lines that differ between the skill body and the command body. */
interface UpdateChangeBodyDeltas {
  /** The **Input** line: how the invocation carries the change and revision. */
  inputLine: string;
  /** The closing **Prompt** line: how the user is told about the next transition. */
  promptLine: string;
}

/**
 * Build the shared update body, parameterized by the only two lines that differ
 * between the skill and command surfaces. Everything else is identical by
 * construction rather than by discipline.
 */
function buildUpdateChangeBody({ inputLine, promptLine }: UpdateChangeBodyDeltas): string {
  return `Update an existing Ratchet change - revise its planning artifacts under explicit control.

I'll revise a change's \`plan.md\` and/or \`features/**/*.feature\` while keeping the plan and scenarios coherent with each other and with any originating issues.

---

${inputLine}

**Steps**

1. **Select the change**

   If a name is provided, use it. Otherwise:
   - Infer from conversation context if the user mentioned a change
   - Auto-select if only one active change exists
   - If ambiguous, run \`ratchet list --json\` to get available changes. Mark changes with incomplete tasks as "(In Progress)" and ask the user to select one — use a structured-question tool such as AskUserQuestion if your agent has one, otherwise ask in plain prose.

   **IMPORTANT**: Never guess a change; do not auto-select when the choice is ambiguous.

   Always announce: "Using change: <name>" and how to override (e.g., \`/rct:update <other>\`).

2. **Determine the requested revision**

   Accept either a specific requested revision (for example, a named artifact change or an adjustment described by the user) OR, when no specific request is given, run a consistency review of the change's planning artifacts. If the request is unclear, ask the user to clarify before proceeding.

3. **Refuse changes owned by a batch**

   Scan \`.ratchet/batches/*/batch.yaml\` for batch manifests. If any manifest lists the selected change in \`phases[].changes[].name\`:
   - Refuse with a clear explanation that \`<name>\` is a member of a batch and must be revised through the batch's own lifecycle, not this standalone update workflow.
   - STOP immediately. Do not edit any artifact, do not modify any batch manifest, and do not modify any proof-of-work record.

4. **Load the change artifacts and scope**

   \`\`\`bash
   ratchet status --change "<name>" --json
   \`\`\`
   Parse the JSON for \`schemaName\`, \`planningHome\`, \`changeRoot\`, \`artifactPaths\`, and \`actionContext\`. If status reports \`actionContext.mode: "workspace-planning"\`, treat linked repos and folders as read-only context and STOP before editing files.

   \`\`\`bash
   ratchet instructions apply --change "<name>" --json
   \`\`\`
   Read every path listed under \`contextFiles\`; for the ratchet schema these are the \`features/**/*.feature\` files and \`plan.md\`.

5. **Check whether the request changes underlying intent**

   If the requested revision changes the change's underlying intent — not just wording, scope detail, scenarios, or tasks — recommend running a fresh \`/rct:propose\` instead of editing the in-flight change, and do not edit this change.

6. **Identify and enumerate every originating issue**

${ISSUE_RECONCILIATION_PRE_AUTHORING}

   For this update workflow, issue numbers cited in the loaded \`plan.md\` or in any \`features/**/*.feature\` file are also originating issues. Batch members are refused here, so treat every issue reference in the change's own planning artifacts — for example "Issue #120 asks..." under \`## Why\`, or an issue number named in a feature file — as an originating issue even when the user, a batch manifest, or an injected \`done\` criterion does not mention it.

7. **Draft all proposed revisions before writing anything**

   Read the full \`plan.md\` and every \`features/**/*.feature\` file. For a consistency review, compare them against each other and against the request.

   - Draft **ALL** proposed revisions to \`plan.md\` and/or \`features/**/*.feature\` in this pass before writing anything to disk.
   - Reconcile \`plan.md\` and \`features/**/*.feature\` **bidirectionally**: a scenario edit forces the matching plan edit, and a plan edit forces the matching scenario edits. Do not edit one artifact while leaving the other inconsistent.
   - Every task un-tick invalidated by a revision MUST be drafted in this same pass as part of the confirmable \`plan.md\` revision — list each completed task checkbox (\`- [x]\` to \`- [ ]\`) that the revision invalidates under \`## Tasks\` in \`plan.md\` and include it in the drafted \`plan.md\` revision. Never un-tick a completed task outside a confirmed \`plan.md\` revision.
   - Identify dependent revisions that must stay coherent with each other, and group them into a coupled set (for example, a scenario edit and its paired \`plan.md\` edit, including any task un-ticks that belong to the same change). A coupled set is drafted together.
   - If the artifacts are already coherent with each other and with the request, declare that **no revisions are needed** and stop. Do not make cosmetic edits.

8. **Reconcile the drafted revisions against every originating issue**

   Here the authored scope is the revised \`plan.md\` and feature scenarios.

${ISSUE_RECONCILIATION_POST_AUTHORING}

9. **Ask for explicit per-revision confirmation before writing**

   Present each drafted revision (or coupled set), naming its target artifact(s) and the exact change (including any \`- [x]\` to \`- [ ]\` un-ticks in the \`plan.md\` revision). Before writing each revision, ask the user for explicit confirmation. Use a structured-question tool such as AskUserQuestion if your agent has one; otherwise ask in plain prose and wait for an answer. Do not write a revision until it is confirmed.

   - Identify dependent revisions as coupled sets and collect the user's decision for EVERY member of a coupled set before writing ANY member of that set.
   - For a standalone revision: accepted — write only the confirmed change. Rejected revisions: leave the target artifact untouched.
   - For a coupled set: only when every member is accepted, write all confirmed changes in the set. On a partial rejection (any member rejected), write NONE of the coupled set, leave every artifact in the set untouched (including accepted members), explain why nothing was written, and offer to redraft and reconfirm so the artifacts are never left inconsistent.

10. **Task-status rule for invalidated completed tasks**

   Task un-ticks are written only as part of a confirmed \`plan.md\` revision (drafted in step 7 and confirmed in step 9): for each accepted revision that invalidates previously completed work, change the affected completed task checkboxes in \`plan.md\` under \`## Tasks\` from \`- [x]\` to \`- [ ]\` within that confirmed \`plan.md\` revision. If a \`plan.md\` revision is rejected and that leaves a completed task falsely ticked, do not edit \`plan.md\` on your own — tell the user which completed task is still ticked and why it may be stale.

11. **Never touch implementation code and report next steps**

   Only planning artifacts (\`plan.md\` and \`features/**/*.feature\`) may be edited. Never edit implementation code.

   Summarize what was revised (or that no revisions were needed) and point the user to the next transition:
   - Point to \`/rct:apply\` if existing code must be updated to reflect the revised plan.
   - Point to \`/rct:verify\` when the change is ready to be checked against its revised artifacts.

   Do not run \`/rct:apply\` or \`/rct:verify\` automatically; let the user invoke it.
${promptLine}

**Guardrails**
- Batch members are read-only here: refusing a batch change takes priority over any edit.
- Never write an unconfirmed revision; a rejected revision leaves its artifact unchanged.
- Never un-tick a completed task outside a confirmed \`plan.md\` revision.
- Never write only part of a coupled revision set; a partial rejection writes none of it.
- Never edit implementation code while updating planning artifacts.
- Never self-approve dropping issue-originating scope or record an omission as a decision already made.
- Read artifacts from \`contextFiles\`; do not assume repo-local paths.
${CLOSE_CLAIM_RULES}
${STOP_AND_SURFACE_GUARDRAIL}`;
}

/** The skill surface's **Input** line: a skill is invoked by a user request. */
const SKILL_INPUT_LINE =
  "**Input**: The user's request should include a change name (kebab-case) and/or the revision they want, OR a request for a consistency review of an existing change.";

/** The command surface's **Input** line: a command is invoked with an argument. */
const COMMAND_INPUT_LINE =
  '**Input**: The argument after `/rct:update` is the change name (kebab-case) and/or the revision to apply, OR a request for a consistency review.';

/** The skill surface's closing **Prompt** line. */
const SKILL_PROMPT_LINE =
  '- Prompt: "Run `/rct:apply` if existing code must reflect the revised plan, or `/rct:verify` when appropriate — I will not run either automatically."';

/** The command surface's closing **Prompt** line. */
const COMMAND_PROMPT_LINE =
  '- Prompt: "Run `/rct:apply` if existing code must reflect the revised plan, or `/rct:verify` when appropriate."';

export function getUpdateChangeSkillTemplate(): SkillTemplate {
  return {
    name: 'ratchet-update-change',
    description: 'Update an existing Ratchet change by revising plan.md and feature scenarios under per-revision confirmation. Use when a change plan has drifted from its scenarios or a reviewer asks for revisions.',
    instructions: buildUpdateChangeBody({
      inputLine: SKILL_INPUT_LINE,
      promptLine: SKILL_PROMPT_LINE,
    }),
    license: 'MIT',
    compatibility: 'Requires ratchet CLI.',
    metadata: { author: 'ratchet', version: '1.0' },
  };
}

export function getRctUpdateCommandTemplate(): CommandTemplate {
  return {
    name: 'RCT: Update',
    description: 'Revise an existing change - update plan.md and feature scenarios with per-revision confirmation',
    category: 'Workflow',
    tags: ['workflow', 'update', 'experimental'],
    content: buildUpdateChangeBody({
      inputLine: COMMAND_INPUT_LINE,
      promptLine: COMMAND_PROMPT_LINE,
    }),
  };
}
