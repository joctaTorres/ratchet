Feature: Generating and registering the update workflow
  As a Ratchet user
  I want the update workflow emitted as a skill and command across profiles and agents
  So that /rct:update and the ratchet-update-change skill are installable like the other core workflows

  Scenario: The update workflow template exports both surfaces from one shared body
    Given the workflow template module src/core/templates/workflows/update-change.ts
    When it is imported
    Then it exports getUpdateChangeSkillTemplate with skill name ratchet-update-change
    And it exports getRctUpdateCommandTemplate with command name RCT: Update and id update
    And the skill instructions and command content share one body so their instructions cannot drift

  Scenario: The update workflow is registered in the core and all-workflows profiles
    Given the workflow profiles module
    When the core and all-workflows profile lists are inspected
    Then the update workflow is included in CORE_WORKFLOWS and ALL_WORKFLOWS
    And its workflow id maps to the ratchet-update-change skill directory in the profile sync drift map

  Scenario: The update workflow is generated for every supported tool adapter
    Given the skill and command generation registries
    When getSkillTemplates and getCommandTemplates are filtered to the update workflow
    Then the ratchet-update-change skill template is returned
    And the update command template is returned
    And rendering the command through every registered command adapter yields a file containing the update workflow body

  Scenario: Tool detection and init recognize the update workflow
    Given the shared skill names and command ids used by tool detection
    When init or update installs the configured profile
    Then ratchet-update-change is included in the skill names list
    And update is included in the command ids list
    And init writes the update skill and command for each configured agent and can remove them on cleanup
