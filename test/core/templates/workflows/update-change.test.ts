import { describe, it, expect } from 'vitest';
import {
  getUpdateChangeSkillTemplate,
  getRctUpdateCommandTemplate,
} from '../../../../src/core/templates/workflows/update-change.js';
import {
  ISSUE_RECONCILIATION_PRE_AUTHORING,
  ISSUE_RECONCILIATION_POST_AUTHORING,
  CLOSE_CLAIM_RULES,
  STOP_AND_SURFACE_GUARDRAIL,
} from '../../../../src/core/templates/workflows/scope-reconciliation.js';
import { CommandAdapterRegistry } from '../../../../src/core/command-generation/registry.js';
import { generateCommand } from '../../../../src/core/command-generation/generator.js';
import type { CommandContent } from '../../../../src/core/command-generation/types.js';

/** Count non-overlapping occurrences of `needle` in `haystack`. */
function occurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

/** The only two lines that may differ between the skill and command surfaces. */
const SKILL_INPUT_LINE =
  "**Input**: The user's request should include a change name (kebab-case) and/or the revision they want, OR a request for a consistency review of an existing change.";
const COMMAND_INPUT_LINE =
  '**Input**: The argument after `/rct:update` is the change name (kebab-case) and/or the revision to apply, OR a request for a consistency review.';
const SKILL_PROMPT_LINE =
  '- Prompt: "Run `/rct:apply` if existing code must reflect the revised plan, or `/rct:verify` when appropriate — I will not run either automatically."';
const COMMAND_PROMPT_LINE =
  '- Prompt: "Run `/rct:apply` if existing code must reflect the revised plan, or `/rct:verify` when appropriate."';

describe('update workflow templates', () => {
  const body = getUpdateChangeSkillTemplate().instructions;

  describe('one shared body, two surfaces', () => {
    it('renders the skill and command bodies identically apart from the two known deltas', () => {
      const skillLines = getUpdateChangeSkillTemplate().instructions.split('\n');
      const commandLines = getRctUpdateCommandTemplate().content.split('\n');

      expect(commandLines.length).toBe(skillLines.length);

      const differing = skillLines
        .map((line, i) => ({ line, other: commandLines[i], i }))
        .filter(({ line, other }) => line !== other);

      expect(differing.map(({ line }) => line)).toEqual([SKILL_INPUT_LINE, SKILL_PROMPT_LINE]);
      expect(differing.map(({ other }) => other)).toEqual([COMMAND_INPUT_LINE, COMMAND_PROMPT_LINE]);
    });

    it('exposes the expected skill and command metadata', () => {
      const skill = getUpdateChangeSkillTemplate();
      expect(skill.name).toBe('ratchet-update-change');
      expect(skill.description).toBeTruthy();

      const command = getRctUpdateCommandTemplate();
      expect(command.name).toBe('RCT: Update');
      expect(command.category).toBe('Workflow');
      expect(command.tags).toEqual(['workflow', 'update', 'experimental']);
    });
  });

  describe('change selection and revision request', () => {
    it('selects an existing change the same way apply and verify do', () => {
      expect(body).toContain('ratchet list --json');
      expect(body).toContain('(In Progress)');
      expect(body).toMatch(/Never guess a change/i);
      expect(body).toContain('Using change: <name>');
      expect(body).toMatch(/how to override/i);
      expect(body).toContain('/rct:update <other>');
    });

    it('accepts a specific requested revision or a consistency review', () => {
      expect(body).toMatch(/specific requested revision/i);
      expect(body).toMatch(/consistency review/i);
      expect(body).toMatch(/when no specific request is given/i);
    });
  });

  describe('batch guard', () => {
    it('scans batch manifests and refuses batch members with a clear explanation', () => {
      expect(body).toContain('.ratchet/batches/*/batch.yaml');
      expect(body).toContain('phases[].changes[].name');
      expect(body).toMatch(/Refuse with a clear explanation/i);
      expect(body).toMatch(/member of a batch/i);
    });

    it('stops without editing artifacts or mutating manifests or proof-of-work', () => {
      expect(body).toMatch(/STOP immediately/i);
      expect(body).toMatch(/Do not edit any artifact/i);
      expect(body).toMatch(/do not modify any batch manifest/i);
      expect(body).toMatch(/do not modify any proof-of-work record/i);
    });

    it('runs the batch guard before drafting or writing anything', () => {
      const guardAt = body.indexOf('3. **Refuse changes owned by a batch**');
      const draftAt = body.indexOf('7. **Draft all proposed revisions before writing anything**');
      const confirmAt = body.indexOf('9. **Ask for explicit per-revision confirmation before writing**');

      expect(guardAt).toBeGreaterThan(-1);
      expect(draftAt).toBeGreaterThan(guardAt);
      expect(confirmAt).toBeGreaterThan(draftAt);
    });
  });

  describe('loading the change', () => {
    it('loads status and apply instructions and reads contextFiles', () => {
      expect(body).toContain('ratchet status --change "<name>" --json');
      expect(body).toContain('ratchet instructions apply --change "<name>" --json');
      expect(body).toContain('contextFiles');
      expect(body).toContain('features/**/*.feature');
      expect(body).toContain('plan.md');
    });
  });

  describe('intent redirect', () => {
    it('recommends a fresh /rct:propose when underlying intent changes', () => {
      expect(body).toMatch(/changes the change's underlying intent/i);
      expect(body).toMatch(/recommend running a fresh `\/rct:propose`/i);
      expect(body).toMatch(/instead of editing the in-flight change/i);
    });
  });

  describe('originating-issue reconciliation', () => {
    it('embeds every shared scope-reconciliation fragment verbatim exactly once', () => {
      expect(occurrences(body, ISSUE_RECONCILIATION_PRE_AUTHORING)).toBe(1);
      expect(occurrences(body, ISSUE_RECONCILIATION_POST_AUTHORING)).toBe(1);
      expect(occurrences(body, CLOSE_CLAIM_RULES)).toBe(1);
      expect(occurrences(body, STOP_AND_SURFACE_GUARDRAIL)).toBe(1);
    });

    it('enumerates before drafting and reconciles drafted revisions before confirmation', () => {
      const preAt = body.indexOf(ISSUE_RECONCILIATION_PRE_AUTHORING);
      const draftAt = body.indexOf('7. **Draft all proposed revisions before writing anything**');
      const postAt = body.indexOf(ISSUE_RECONCILIATION_POST_AUTHORING);
      const confirmAt = body.indexOf('9. **Ask for explicit per-revision confirmation before writing**');

      expect(preAt).toBeGreaterThan(-1);
      expect(draftAt).toBeGreaterThan(preAt);
      expect(postAt).toBeGreaterThan(draftAt);
      expect(confirmAt).toBeGreaterThan(postAt);
    });

    it('surfaces uncovered requirements and never self-approves an omission', () => {
      expect(body).toContain('"issue asks X, this proposal does not include');
      expect(body).toMatch(/MUST NOT self-approve an omission by writing it into plan prose/i);
      expect(body).toMatch(/Here the authored scope is the revised `plan.md` and feature scenarios/i);
    });

    it('carries the close-claim and stop-and-surface guardrails', () => {
      expect(body).toMatch(/A close-claim is earned, never assumed/i);
      expect(body).toMatch(/stop-and-surface event/i);
      expect(body).toMatch(/halts this workflow and asks\s+the user/i);
    });
  });

  describe('drafting, reconciliation, and no-op', () => {
    it('drafts every revision before writing anything', () => {
      expect(body).toMatch(/Draft \*\*ALL\*\* proposed revisions/i);
      expect(body).toMatch(/before writing anything to disk/i);
    });

    it('reconciles plan.md and feature scenarios bidirectionally', () => {
      expect(body).toMatch(/Reconcile `plan.md` and `features\/\*\*\/\*\.feature` \*\*bidirectionally\*\*/i);
      expect(body).toMatch(/a scenario edit forces the matching plan edit/i);
      expect(body).toMatch(/a plan edit forces the matching scenario edits/i);
    });

    it('declares no revisions and stops when the change is already coherent', () => {
      expect(body).toMatch(/already coherent/i);
      expect(body).toMatch(/no revisions are needed/i);
      expect(body).toMatch(/stop\. Do not make cosmetic edits/i);
    });
  });

  describe('confirmation and write safety', () => {
    it('asks for explicit per-revision confirmation before writing', () => {
      expect(body).toMatch(/explicit per-revision confirmation/i);
      expect(body).toMatch(/Before writing each revision/i);
      expect(body).toMatch(/Do not write a revision until it is confirmed/i);
    });

    it('allows a structured-question tool with a plain-prose fallback and waits', () => {
      expect(body).toContain('AskUserQuestion');
      expect(body).toMatch(/if your agent has one; otherwise ask in plain prose and wait/i);
    });

    it('leaves the artifact untouched when a revision is rejected', () => {
      expect(body).toMatch(/Rejected revisions: leave the target artifact untouched/i);
      expect(body).toMatch(/a rejected revision leaves its artifact unchanged/i);
    });

    it('un-ticks completed tasks invalidated by a revision', () => {
      expect(body).toMatch(/invalidates previously completed work/i);
      expect(body).toContain('`- [x]` to `- [ ]`');
      expect(body).toContain('completed task checkboxes');
    });
  });

  describe('implementation boundary and next step', () => {
    it('forbids editing implementation code', () => {
      expect(body).toMatch(/Never edit implementation code/i);
      expect(body).toMatch(/Only planning artifacts \(`plan\.md` and `features\/\*\*\/\*\.feature`\) may be edited/i);
    });

    it('points to /rct:apply or /rct:verify without running either automatically', () => {
      expect(body).toMatch(/Point to `\/rct:apply` if existing code must be updated to reflect the revised plan/i);
      expect(body).toMatch(/Point to `\/rct:verify` when the change is ready/i);
      expect(body).toMatch(/Do not run `\/rct:apply` or `\/rct:verify` automatically/i);
    });
  });

  describe('neutrality', () => {
    it('stays agent-neutral and ecosystem-neutral', () => {
      expect(body.toLowerCase()).toContain('your agent');
      expect(body).toContain('AskUserQuestion');
      expect(body).toMatch(/plain prose/i);
      expect(body).not.toMatch(/\bClaude\b/);
    });
  });

  it('renders the update workflow into every registered command adapter', () => {
    const cmd = getRctUpdateCommandTemplate();
    const content: CommandContent = {
      id: 'update',
      name: cmd.name,
      description: cmd.description,
      category: cmd.category,
      tags: cmd.tags,
      body: cmd.content,
    };

    const adapters = CommandAdapterRegistry.getAll();
    expect(adapters.length).toBeGreaterThanOrEqual(5);
    const paths = new Set<string>();
    for (const adapter of adapters) {
      const { path: filePath, fileContent } = generateCommand(content, adapter);
      const label = `tool: ${adapter.toolId}`;
      expect(filePath, label).toBeTruthy();
      paths.add(filePath);
      expect(fileContent, label).toContain('Using change: <name>');
      expect(fileContent, label).toContain('.ratchet/batches/*/batch.yaml');
      expect(fileContent, label).toContain(ISSUE_RECONCILIATION_PRE_AUTHORING);
      expect(fileContent, label).toContain(ISSUE_RECONCILIATION_POST_AUTHORING);
      expect(fileContent, label).toContain(CLOSE_CLAIM_RULES);
      expect(fileContent, label).toContain(STOP_AND_SURFACE_GUARDRAIL);
      expect(fileContent, label).toMatch(/Never edit implementation code/i);
    }
    expect(paths.size).toBe(adapters.length);
  });
});
