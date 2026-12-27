Feature: Selecting an in-flight change to update
  As a developer whose change plan has drifted from its feature scenarios
  I want /rct:update to select an existing change and guard changes owned by a batch
  So that I can safely revise planning artifacts without corrupting batch-managed work

  Scenario: Update selects an existing change and announces it
    Given the update workflow body
    When an author reads its change-selection step
    Then it instructs selecting an existing change the same way apply and verify do
    And it requires announcing "Using change: <name>" along with how to override the selection
    And it accepts either a specific requested change name or a request to run a consistency review

  Scenario: Update refuses a change that is a member of a batch
    Given the update workflow body
    When an author reads its batch guard
    Then it instructs scanning .ratchet/batches/*/batch.yaml for batch manifests
    And it requires refusing with a clear explanation when the selected change is a batch member
    And it requires stopping without editing any artifact and without mutating batch manifests or proof-of-work records

  Scenario: Update drafts every revision before writing
    Given the update workflow body
    When an author reads its revision procedure
    Then it requires drafting all proposed revisions to plan.md and features/**/*.feature before writing anything
    And it requires reconciling plan.md and features/**/*.feature bidirectionally so that a scenario edit forces a plan edit and a plan edit forces a scenario edit

  Scenario: Update changes nothing when the change is already coherent
    Given the update workflow body
    When an author reads its no-op rule
    Then it instructs proposing nothing when the requested review finds the planning artifacts already coherent
    And it requires reporting that no revisions are needed rather than making cosmetic edits

  Scenario: Update asks for explicit per-revision confirmation before writing
    Given the update workflow body
    When an author reads its confirmation rule
    Then it requires asking an explicit per-revision confirmation before writing each revision
    And it specifies a structured-question tool with a plain-prose fallback when the agent has none
    And it requires leaving an artifact untouched when its revision is rejected

  Scenario: Update un-ticks tasks invalidated by a revision
    Given the update workflow body
    When a revision invalidates previously completed work
    Then it requires including each completed task checkbox change from [x] to [ ] in the drafted plan.md revision before writing
    And it requires leaving plan.md untouched when that plan.md revision is rejected
    And it requires telling the user when a rejected plan.md revision leaves a task falsely ticked

  Scenario: Dependent revisions are confirmed and written as a coupled set
    Given a planned scenario edit and its paired plan edit
    When an author reads the confirmation and write rules
    Then it requires identifying revisions that depend on each other as a coupled set
    And it requires collecting every decision for a coupled set before writing any member of it
    And on a partial rejection it requires writing none of the coupled set, leaving every artifact in the set untouched, and explaining why
    And it requires offering to redraft and reconfirm rather than leaving plan.md and features incoherent

  Scenario: Update redirects an intent change to a fresh propose
    Given the update workflow body
    When the requested revision changes the change's underlying intent
    Then the workflow recommends running a fresh /rct:propose instead of editing the in-flight change

  Scenario: Update never edits implementation code and points to the next transition
    Given the update workflow body
    When an author reads its boundary and completion rules
    Then it forbids editing implementation code
    And it ends by pointing the user to /rct:apply or /rct:verify without running either itself
