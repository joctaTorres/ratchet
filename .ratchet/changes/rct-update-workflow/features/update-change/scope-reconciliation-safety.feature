Feature: Scope reconciliation and safety in the update workflow
  As a maintainer who protects issue-originating scope
  I want the update workflow to embed the shared reconciliation and guardrail rules verbatim
  So that revising an in-flight change can never silently drop issue-originating scope

  Background:
    Given the update workflow body
    And the shared scope-reconciliation fragments module exports ISSUE_RECONCILIATION_PRE_AUTHORING, ISSUE_RECONCILIATION_POST_AUTHORING, CLOSE_CLAIM_RULES, and STOP_AND_SURFACE_GUARDRAIL

  Scenario: Update reconciles proposed revisions against originating issues
    Given the update workflow body interpolates the shared reconciliation fragments
    When an author reads its revision procedure
    Then the body contains ISSUE_RECONCILIATION_PRE_AUTHORING verbatim
    And the body contains ISSUE_RECONCILIATION_POST_AUTHORING verbatim
    And dropping issue-originating scope invokes the never-self-approve-omission policy

  Scenario: Update carries the close-claim and stop-and-surface guardrails
    Given the update workflow body interpolates the shared guardrail fragments
    When an author reads its guardrails
    Then the body contains CLOSE_CLAIM_RULES verbatim
    And the body contains STOP_AND_SURFACE_GUARDRAIL verbatim
    And a security-relevant de-scope halts the workflow to ask the user

  Scenario: Issue references in the change artifacts are originating issues
    Given an in-flight change whose plan.md or feature files cite an issue number
    When the update workflow enumerates originating issues
    Then it treats every issue referenced in the loaded plan.md and feature files as an originating issue
    And dropping that issue-originating scope invokes the never-self-approve-omission policy

  Scenario: Update never self-approves an omission
    Given a proposed revision removes a requirement that an originating issue asks for
    When the update workflow reconciles the revision against the originating issue
    Then it surfaces the uncovered requirement to the user as an explicit decision point
    And it does not write the omission into plan prose as an approved deferral
