/// <reference types="cypress" />

/**
 * Custom Cypress commands for driving the cluster and the console plugin.
 *
 * Cluster mutations are performed with `kubectl`/`oc` via `cy.exec` so that
 * tests can seed and tear down `NodeHealthCheck` resources deterministically
 * rather than depending on UI state left over from a previous spec.
 */

const kubectl = () => Cypress.env("KUBECTL") || "kubectl";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    // The generic parameter must match Cypress's own `Chainable<Subject = any>`
    // declaration, otherwise TypeScript refuses to merge this augmentation and
    // the custom commands won't appear on `cy`.
    interface Chainable<Subject = any> {
      /** Run a kubectl command and return the exec result. */
      kubectl(args: string): Chainable<Cypress.Exec>;
      /** Apply a fixture file (relative to `fixtures/`) to the cluster. */
      applyFixture(fixture: string): Chainable<Cypress.Exec>;
      /** Delete a NodeHealthCheck by name (ignores not-found). */
      deleteNhc(name: string): Chainable<Cypress.Exec>;
      /** Delete NodeHealthChecks owned by the standard UI fixtures. */
      deleteTestNhc(): Chainable<Cypress.Exec>;
      /** Assert the console plugin finished loading (no generic error page). */
      waitForConsole(): void;
      /** Log a high-level test step to the Cypress and terminal output. */
      logStep(message: string): Chainable<void>;
    }
  }
}

Cypress.Commands.add("kubectl", (args: string) => {
  cy.logStep(`${kubectl()} ${args}`);
  return cy.exec(`${kubectl()} ${args}`, { failOnNonZeroExit: false });
});

Cypress.Commands.add("applyFixture", (fixture: string) => {
  const path = `fixtures/${fixture}`;
  cy.logStep(`Applying fixture ${path}`);
  return cy.exec(`${kubectl()} apply -f ${path}`);
});

Cypress.Commands.add("deleteNhc", (name: string) => {
  cy.logStep(`Deleting NodeHealthCheck ${name}`);
  return cy.exec(
    `${kubectl()} delete nodehealthcheck ${name} --ignore-not-found`,
    { failOnNonZeroExit: false }
  );
});

Cypress.Commands.add("deleteTestNhc", () => {
  cy.logStep("Deleting test-owned NodeHealthChecks");
  return cy.exec(
    `${kubectl()} delete nodehealthcheck --selector node-remediation-console-e2e=true --ignore-not-found`,
    { failOnNonZeroExit: false }
  );
});

Cypress.Commands.add("logStep", (message: string) => {
  Cypress.log({
    name: "step",
    displayName: "STEP",
    message,
  });
  return cy.task("log", message);
});

Cypress.Commands.add("waitForConsole", () => {
  cy.logStep("Waiting for the OpenShift console and plugin page to load");
  // Wait for the console application shell and its page title.
  cy.get("main, [role='main']", { timeout: 60000 }).should("be.visible");
  cy.title({ timeout: 60000 }).should("not.be.empty");

  // The console renders an error boundary / 404 when the plugin fails to load.
  cy.contains(/Oh no! Something went wrong|Page Not Found|404/i).should(
    "not.exist"
  );
  cy.logStep("Console and plugin page loaded");
});

export {};
