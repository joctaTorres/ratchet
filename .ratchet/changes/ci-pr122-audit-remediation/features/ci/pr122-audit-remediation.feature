Feature: PR #122 dependency-audit remediation keeps the CI gate green
  As a maintainer of PR #122
  I want flagged cross-spawn, vite, and zod copies lifted to their patched versions
  So that the CI dependency-audit gate passes without loosening the gate or its threshold

  Background:
    Given the workspace overrides pin "cross-spawn@7" and "vite@7" in pnpm-workspace.yaml
    And the dependency-audit gate fails on vulnerabilities at or above its configured threshold

  Scenario: Every resolved cross-spawn copy is patched
    Given the "cross-spawn@7" override is set to "7.1.2"
    When the pnpm lockfile is regenerated with "pnpm install"
    Then pnpm-lock.yaml resolves every cross-spawn entry to "7.1.2"
    And no cross-spawn entry resolves to "7.0.6" or lower

  Scenario: Every resolved vite copy is patched
    Given the "vite@7" override is set to "7.3.8"
    When the pnpm lockfile is regenerated with "pnpm install"
    Then pnpm-lock.yaml resolves every vite entry to "7.3.8"
    And no vite entry resolves to "7.3.5"

  Scenario: The direct zod dependency is patched
    Given the package.json zod floor is "^4.6.7"
    When the pnpm lockfile is regenerated with "pnpm install"
    Then pnpm-lock.yaml resolves zod to a version at or above "4.6.6"

  Scenario: The dependency audit reports no high or critical advisories
    Given the lockfile resolves cross-spawn, vite, and zod to their patched versions
    When "pnpm audit --json" is run and the report is fed to the dependency-audit gate
    Then the report contains zero high and zero critical vulnerabilities
    And the dependency-audit gate exits zero

  Scenario: The audit gate and its threshold are unchanged
    Given the remediation change is applied
    When the CI workflow and the dependency-audit gate runner are compared with main
    Then the "Dependency-audit gate" step in .github/workflows/ci.yml is unchanged
    And the gate's failure threshold is unchanged
