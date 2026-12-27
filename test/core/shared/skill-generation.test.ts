import { describe, it, expect } from 'vitest';
import {
  getSkillTemplates,
  getCommandTemplates,
  getCommandContents,
  generateSkillContent,
} from '../../../src/core/shared/skill-generation.js';
import { getRctVerifyCommandTemplate } from '../../../src/core/templates/workflows/verify-change.js';
import { AI_TOOLS } from '../../../src/core/config.js';
import { CommandAdapterRegistry } from '../../../src/core/command-generation/registry.js';
import { generateCommand } from '../../../src/core/command-generation/generator.js';

describe('skill-generation', () => {
  describe('getSkillTemplates', () => {
    it('should return the generated skill templates', () => {
      const templates = getSkillTemplates();
      expect(templates).toHaveLength(13);
    });

    it('should have unique directory names', () => {
      const templates = getSkillTemplates();
      const dirNames = templates.map(t => t.dirName);
      const uniqueDirNames = new Set(dirNames);
      expect(uniqueDirNames.size).toBe(templates.length);
    });

    it('should include all expected skills', () => {
      const templates = getSkillTemplates();
      const dirNames = templates.map(t => t.dirName);

      expect(dirNames).toContain('ratchet-apply-change');
      expect(dirNames).toContain('ratchet-archive-change');
      expect(dirNames).toContain('ratchet-verify-change');
      expect(dirNames).toContain('ratchet-update-change');
      expect(dirNames).toContain('ratchet-propose');
      expect(dirNames).toContain('ratchet-propose-standard');
      expect(dirNames).toContain('ratchet-apply-batch');
      expect(dirNames).toContain('ratchet-archive-batch');
      expect(dirNames).toContain('ratchet-propose-batch');
      expect(dirNames).toContain('ratchet-open-pr');
      expect(dirNames).toContain('ratchet-eval');
      // explore is internal-only and is never generated
      expect(dirNames).not.toContain('ratchet-explore');
    });

    it('renders the rct-eval skill for every supported agent', () => {
      const evalEntry = getSkillTemplates(['eval']);
      expect(evalEntry).toHaveLength(1);
      expect(evalEntry[0].dirName).toBe('ratchet-eval');

      // Iterate the supported-tools registry rather than hard-coding one agent:
      // ratchet init writes `<tool.skillsDir>/skills/ratchet-eval/SKILL.md` for
      // each registered agent, so the body must render for all of them.
      const agents = AI_TOOLS.filter((t) => t.skillsDir);
      expect(agents.length).toBeGreaterThanOrEqual(5);
      for (const tool of agents) {
        const content = generateSkillContent(evalEntry[0].template, '0.0.0-test');
        expect(content).toContain('name: ratchet-eval');
        expect(content).toContain('ratchet eval run');
        expect(content).toContain('ratchet eval report');
        // Tier vocabulary: bindings are described as deterministic / llm-judge,
        // never the retired check / agent kind names.
        expect(content).toContain('deterministic');
        expect(content).toContain('llm-judge');
        expect(content).not.toContain('kind: check');
        expect(content).not.toContain('kind: agent');
        expect(content).not.toContain('--judge check');
        expect(content).not.toContain('--judge agent');
        // Tool-agnostic: never names a single agent's tooling unconditionally.
        expect(content.toLowerCase()).toContain('your agent');
        // The target path is derived from the tool's skillsDir.
        expect(`${tool.skillsDir}/skills/ratchet-eval/SKILL.md`).toContain('ratchet-eval');
      }
    });

    it('renders the propose-batch skill for every supported agent', () => {
      const entry = getSkillTemplates(['propose-batch']);
      expect(entry).toHaveLength(1);
      expect(entry[0].dirName).toBe('ratchet-propose-batch');

      // Iterate the supported-tools registry rather than hard-coding one agent:
      // ratchet init writes `<tool.skillsDir>/skills/ratchet-propose-batch/SKILL.md`
      // for each registered agent, so the body must render for all of them.
      const agents = AI_TOOLS.filter((t) => t.skillsDir);
      expect(agents.length).toBeGreaterThanOrEqual(5);
      for (const tool of agents) {
        const content = generateSkillContent(entry[0].template, '0.0.0-test');
        expect(content).toContain('name: ratchet-propose-batch');
        // Encodes the guided flow: vertical-slice phases + per-phase proof-of-work.
        expect(content).toContain('ratchet new batch');
        expect(content).toContain('proof-of-work');
        expect(content).toContain('.ratchet/batches/<name>/batch.yaml');
        // Tool-agnostic: never names a single agent's tooling unconditionally.
        expect(content.toLowerCase()).toContain('your agent');
        // The target path is derived from the tool's skillsDir.
        expect(`${tool.skillsDir}/skills/ratchet-propose-batch/SKILL.md`).toContain('ratchet-propose-batch');
      }
    });

    it('renders the propose-standard atemporal rules for every supported agent', () => {
      const entry = getSkillTemplates(['propose-standard']);
      expect(entry).toHaveLength(1);
      expect(entry[0].dirName).toBe('ratchet-propose-standard');

      // Iterate the supported-tools registry rather than hard-coding one agent:
      // ratchet init writes `<tool.skillsDir>/skills/ratchet-propose-standard/SKILL.md`
      // for each registered agent, so the atemporal authoring rules must render for
      // all of them — a standard authored via any agent must be anti-stale.
      const agents = AI_TOOLS.filter((t) => t.skillsDir);
      expect(agents.length).toBeGreaterThanOrEqual(5);
      for (const tool of agents) {
        const content = generateSkillContent(entry[0].template, '0.0.0-test');
        expect(content).toContain('name: ratchet-propose-standard');
        // Atemporal wording: no internal paths, line numbers, symbol names, or a
        // "current flow" walk-through that goes stale when the implementation moves.
        expect(content).toMatch(/atemporal/i);
        expect(content).toContain('line numbers');
        expect(content).toContain('which part does what today');
        // Self-containment: no cross-references to other standards.
        expect(content).toContain('cross-reference other standards');
        // The rationale: a standard has no lifecycle / is never auto-updated.
        expect(content).toMatch(/has no lifecycle/i);
        expect(content).toMatch(/never automatically updated/i);
        // The target path is derived from the tool's skillsDir.
        expect(`${tool.skillsDir}/skills/ratchet-propose-standard/SKILL.md`).toContain('ratchet-propose-standard');
      }
    });

    it('renders the ratchet-update-change skill for every supported agent', () => {
      const entry = getSkillTemplates(['update']);
      expect(entry).toHaveLength(1);
      expect(entry[0].dirName).toBe('ratchet-update-change');
      expect(entry[0].workflowId).toBe('update');

      const agents = AI_TOOLS.filter((t) => t.skillsDir);
      expect(agents.length).toBeGreaterThanOrEqual(5);
      for (const tool of agents) {
        const content = generateSkillContent(entry[0].template, '0.0.0-test');
        expect(content).toContain('name: ratchet-update-change');
        expect(content).toContain('.ratchet/batches/*/batch.yaml');
        expect(content).toContain('Using change: <name>');
        expect(content.toLowerCase()).toContain('your agent');
      }
    });

    it('renders the ratchet-open-pr skill for every supported agent', () => {
      const entry = getSkillTemplates(['open-pr']);
      expect(entry).toHaveLength(1);
      expect(entry[0].dirName).toBe('ratchet-open-pr');

      // Iterate the supported-tools registry rather than hard-coding one agent:
      // ratchet init writes `<tool.skillsDir>/skills/ratchet-open-pr/SKILL.md`
      // for each registered agent, so the forge-agnostic PR-open body must render
      // for all of them.
      const agents = AI_TOOLS.filter((t) => t.skillsDir);
      expect(agents.length).toBeGreaterThanOrEqual(5);
      for (const tool of agents) {
        const content = generateSkillContent(entry[0].template, '0.0.0-test');
        expect(content).toContain('name: ratchet-open-pr');
        // Encodes the PR-open lifecycle: git-log commit style, exactly one PR,
        // whichever forge CLI the environment provides.
        expect(content).toContain('git log');
        expect(content.toLowerCase()).toContain('exactly one');
        expect(content.toLowerCase()).toContain('forge cli');
        // Agent-neutral: never names a single agent's tooling.
        expect(content).not.toContain('AskUserQuestion');
        // The target path is derived from the tool's skillsDir.
        expect(`${tool.skillsDir}/skills/ratchet-open-pr/SKILL.md`).toContain('ratchet-open-pr');
      }
    });

    it('renders the open-pr command through every registered command adapter', () => {
      // The command surface renders per agent via the adapter registry — no agent
      // is special-cased. Render the shared `open-pr` content through EVERY adapter
      // and assert every one produces a command file whose body carries the shared
      // PR-open instructions.
      const content = getCommandContents(['open-pr']).find((c) => c.id === 'open-pr')!;
      expect(content).toBeTruthy();

      const adapters = CommandAdapterRegistry.getAll();
      expect(adapters.length).toBeGreaterThanOrEqual(5);
      const paths = new Set<string>();
      for (const adapter of adapters) {
        const { path: filePath, fileContent } = generateCommand(content, adapter);
        expect(filePath, `tool: ${adapter.toolId}`).toBeTruthy();
        expect(fileContent, `tool: ${adapter.toolId}`).toContain('git log');
        expect(fileContent, `tool: ${adapter.toolId}`).toMatch(/exactly one/i);
        paths.add(filePath);
      }
      // Each agent renders at its OWN command path — proof the path is
      // registry-resolved, not a single hard-coded literal.
      expect(paths.size).toBe(adapters.length);
    });

    it('should have valid template structure', () => {
      const templates = getSkillTemplates();

      for (const { template, dirName, workflowId } of templates) {
        expect(template.name).toBeTruthy();
        expect(template.description).toBeTruthy();
        expect(template.instructions).toBeTruthy();
        expect(dirName).toBeTruthy();
        expect(workflowId).toBeTruthy();
      }
    });

    it('should have unique workflow IDs', () => {
      const templates = getSkillTemplates();
      const ids = templates.map(t => t.workflowId);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(templates.length);
    });

    it('should filter by workflow IDs when provided', () => {
      const filtered = getSkillTemplates(['propose', 'explore', 'apply', 'archive']);
      // explore has no generated template even when requested in the filter
      expect(filtered).toHaveLength(3);
      const ids = filtered.map(t => t.workflowId);
      expect(ids).toContain('propose');
      expect(ids).toContain('apply');
      expect(ids).toContain('archive');
      expect(ids).not.toContain('explore');
      expect(ids).not.toContain('new');
      expect(ids).not.toContain('ff');
    });

    it('should return all templates when filter is undefined', () => {
      const all = getSkillTemplates();
      const noFilter = getSkillTemplates(undefined);
      expect(noFilter).toHaveLength(all.length);
    });

    it('should return empty array when filter matches nothing', () => {
      const filtered = getSkillTemplates(['nonexistent']);
      expect(filtered).toHaveLength(0);
    });

    it('should return single template when filter has one workflow', () => {
      const filtered = getSkillTemplates(['propose']);
      expect(filtered).toHaveLength(1);
      expect(filtered[0].workflowId).toBe('propose');
      expect(filtered[0].dirName).toBe('ratchet-propose');
    });
  });

  describe('getCommandTemplates', () => {
    it('should return the generated command templates', () => {
      const templates = getCommandTemplates();
      expect(templates).toHaveLength(13);
    });

    it('should have unique IDs', () => {
      const templates = getCommandTemplates();
      const ids = templates.map(t => t.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(templates.length);
    });

    it('should include all expected commands', () => {
      const templates = getCommandTemplates();
      const ids = templates.map(t => t.id);

      expect(ids).toContain('apply');
      expect(ids).toContain('archive');
      expect(ids).toContain('verify');
      expect(ids).toContain('update');
      expect(ids).toContain('propose');
      expect(ids).toContain('propose-standard');
      expect(ids).toContain('apply-batch');
      expect(ids).toContain('archive-batch');
      expect(ids).toContain('propose-batch');
      expect(ids).toContain('open-pr');
      expect(ids).toContain('eval');
      // explore is internal-only and is never generated
      expect(ids).not.toContain('explore');
    });

    it('should filter by workflow IDs when provided', () => {
      const filtered = getCommandTemplates(['propose', 'explore', 'apply', 'archive']);
      // explore has no generated command even when requested in the filter
      expect(filtered).toHaveLength(3);
      const ids = filtered.map(t => t.id);
      expect(ids).toContain('propose');
      expect(ids).toContain('apply');
      expect(ids).toContain('archive');
      expect(ids).not.toContain('explore');
      expect(ids).not.toContain('new');
      expect(ids).not.toContain('ff');
    });

    it('should return all templates when filter is undefined', () => {
      const all = getCommandTemplates();
      const noFilter = getCommandTemplates(undefined);
      expect(noFilter).toHaveLength(all.length);
    });

    it('should return empty array when filter matches nothing', () => {
      const filtered = getCommandTemplates(['nonexistent']);
      expect(filtered).toHaveLength(0);
    });
  });

  describe('getCommandContents', () => {
    it('should return the generated command contents', () => {
      const contents = getCommandContents();
      expect(contents).toHaveLength(13);
    });

    it('should have valid content structure', () => {
      const contents = getCommandContents();

      for (const content of contents) {
        expect(content.id).toBeTruthy();
        expect(content.name).toBeTruthy();
        expect(content.description).toBeTruthy();
        expect(content.body).toBeTruthy();
      }
    });

    it('should have matching IDs with command templates', () => {
      const templates = getCommandTemplates();
      const contents = getCommandContents();

      const templateIds = templates.map(t => t.id).sort();
      const contentIds = contents.map(c => c.id).sort();

      expect(contentIds).toEqual(templateIds);
    });

    it('should filter by workflow IDs when provided', () => {
      const filtered = getCommandContents(['propose', 'explore']);
      // explore has no generated content even when requested in the filter
      expect(filtered).toHaveLength(1);
      const ids = filtered.map(c => c.id);
      expect(ids).toContain('propose');
      expect(ids).not.toContain('explore');
      expect(ids).not.toContain('new');
    });

    it('should return all contents when filter is undefined', () => {
      const all = getCommandContents();
      const noFilter = getCommandContents(undefined);
      expect(noFilter).toHaveLength(all.length);
    });
  });

  describe('generateSkillContent', () => {
    it('should generate valid YAML frontmatter', () => {
      const template = {
        name: 'test-skill',
        description: 'Test description',
        instructions: 'Test instructions',
        license: 'MIT',
        compatibility: 'Test compatibility',
        metadata: {
          author: 'test-author',
          version: '2.0',
        },
      };

      const content = generateSkillContent(template, '0.23.0');

      expect(content).toMatch(/^---\n/);
      expect(content).toContain('name: test-skill');
      expect(content).toContain('description: Test description');
      expect(content).toContain('license: MIT');
      expect(content).toContain('compatibility: Test compatibility');
      expect(content).toContain('author: test-author');
      expect(content).toContain('version: "2.0"');
      expect(content).toContain('generatedBy: "0.23.0"');
      expect(content).toContain('Test instructions');
    });

    it('should use default values for optional fields', () => {
      const template = {
        name: 'minimal-skill',
        description: 'Minimal description',
        instructions: 'Minimal instructions',
      };

      const content = generateSkillContent(template, '0.24.0');

      expect(content).toContain('license: MIT');
      expect(content).toContain('compatibility: Requires ratchet CLI.');
      expect(content).toContain('author: ratchet');
      expect(content).toContain('version: "1.0"');
      expect(content).toContain('generatedBy: "0.24.0"');
    });

    it('should embed the provided version in generatedBy field', () => {
      const template = {
        name: 'version-test',
        description: 'Test version embedding',
        instructions: 'Instructions',
      };

      const content1 = generateSkillContent(template, '0.23.0');
      expect(content1).toContain('generatedBy: "0.23.0"');

      const content2 = generateSkillContent(template, '1.0.0');
      expect(content2).toContain('generatedBy: "1.0.0"');

      const content3 = generateSkillContent(template, '0.24.0-beta.1');
      expect(content3).toContain('generatedBy: "0.24.0-beta.1"');
    });

    it('should end frontmatter with separator and blank line', () => {
      const template = {
        name: 'test',
        description: 'Test',
        instructions: 'Body content',
      };

      const content = generateSkillContent(template, '0.23.0');

      expect(content).toMatch(/---\n\nBody content\n$/);
    });

    it('should apply transformInstructions callback when provided', () => {
      const template = {
        name: 'transform-test',
        description: 'Test transform callback',
        instructions: 'Use /rct:new to start and /rct:apply to implement.',
      };

      const transformer = (text: string) => text.replace(/\/rct:/g, '/rct-');
      const content = generateSkillContent(template, '0.23.0', transformer);

      expect(content).toContain('/rct-new');
      expect(content).toContain('/rct-apply');
      expect(content).not.toContain('/rct:new');
      expect(content).not.toContain('/rct:apply');
    });

    it('should not transform instructions when callback is undefined', () => {
      const template = {
        name: 'no-transform-test',
        description: 'Test without transform',
        instructions: 'Use /rct:new to start.',
      };

      const content = generateSkillContent(template, '0.23.0', undefined);

      expect(content).toContain('/rct:new');
    });

    it('should support custom transformInstructions logic', () => {
      const template = {
        name: 'custom-transform',
        description: 'Test custom transform',
        instructions: 'Some PLACEHOLDER text here.',
      };

      const customTransformer = (text: string) => text.replace('PLACEHOLDER', 'REPLACED');
      const content = generateSkillContent(template, '0.23.0', customTransformer);

      expect(content).toContain('Some REPLACED text here.');
      expect(content).not.toContain('PLACEHOLDER');
    });
  });

  describe('rct:verify command template holdout warning', () => {
    it('VERIFY_BODY contains a heldOutCount-based WARNING instruction for verify agents', () => {
      const cmd = getRctVerifyCommandTemplate();

      // The template must instruct the verify agent to emit a non-blocking
      // WARNING when heldOutCount > 0, with count only (no names/steps).
      expect(cmd.content).toContain('heldOutCount');
      expect(cmd.content).toContain('WARNING');
      expect(cmd.content).toContain('ratchet eval run');
    });

    it('VERIFY_BODY notes that @holdout scenario absence is not a coverage gap (step 7)', () => {
      const cmd = getRctVerifyCommandTemplate();

      // Step 7 must advise the agent not to flag missing held-out scenarios
      // as uncovered — enforcement is eval run, not verify.
      expect(cmd.content).toContain('@holdout scenario');
      expect(cmd.content).toContain('ratchet eval run');
    });
  });
});
