Feature: Documenting and testing the update workflow
  As a Ratchet contributor
  I want the update workflow covered by behavior tests and reference documentation
  So that its safety guarantees and generated surfaces remain trustworthy

  Scenario: Tests cover the update workflow semantics and safety
    Given the update workflow test suite
    When the project test command runs
    Then tests assert the selection and announcement behavior, the batch guard refusal, drafting before writing, bidirectional reconciliation, no-op behavior, per-revision confirmation with rejection, and task un-ticks
    And tests assert that un-ticks are drafted and confirmed with the plan.md revision, that a partial rejection writes none of a coupled revision set, and that issue references in change artifacts count as originating
    And tests assert the verbatim embedded scope-reconciliation fragments
    And tests assert generation and registration across adapters, profiles, and tool detection

  Scenario: Reference documentation describes the update workflow
    Given the repository Reference docs and README
    When a user looks up generated artifacts and workflow commands
    Then docs/configuration/generated-artifacts.md describes the update skill and command
    And README.md documents /rct:update and the ratchet-update-change skill

  Scenario: The project checks pass with the update workflow
    Given the repository implementation and tests
    When pnpm test, pnpm run build, and pnpm run lint are run
    Then every command reports success
