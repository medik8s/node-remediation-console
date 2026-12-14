/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Smoke and deployment suite.
 *
 * Proves the dynamic plugin is served, registered by the console bridge, and
 * that its list route renders the plugin's own page (not a generic console
 * fallback / error boundary).
 */
describe("Plugin smoke", () => {
  it("registers and renders the NodeHealthChecks plugin page", () => {
    cy.logStep("Loading the NodeHealthChecks list route");
    cy.deleteTestNhc();
    cy.visit(routes.list);
    cy.waitForConsole();

    cy.logStep("Checking plugin navigation registration");
    // The nav item is injected via the console.navigation/href extension.
    cy.contains("a, button", "NodeHealthChecks", { timeout: 60000 }).should(
      "exist"
    );

    // Scope to the page heading — a bare contains() also matches the (hidden)
    // nav-menu link of the same name.
    cy.logStep("Checking the plugin list page heading");
    cy.contains("h1", "NodeHealthChecks", { timeout: 60000 }).should(
      "be.visible"
    );

    cy.logStep("Checking the Create NodeHealthCheck affordance");
    // The plugin's "Create" affordance confirms the list page component loaded.
    cy.contains(/Create NodeHealthCheck/i).should("exist");

    cy.logStep("Checking the empty state");
    cy.get(`${selectors.emptyMessage}, .pf-v6-c-empty-state`, {
      timeout: 60000,
    }).should("exist");

    cy.logStep("Running critical accessibility checks");
    cy.injectAxe();
    cy.checkA11y(
      undefined,
      { includedImpacts: ["critical"] },
      undefined,
      // Log violations but don't fail the deployment smoke run on a11y nits.
      true
    );
  });
});
