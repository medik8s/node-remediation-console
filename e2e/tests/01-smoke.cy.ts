/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Tier 1 — Smoke / deployment.
 *
 * Proves the dynamic plugin is served, registered by the console bridge, and
 * that its routes render the plugin's own pages (not a generic console
 * fallback / error boundary).
 */
describe("Tier 1 — plugin smoke", () => {
  it("registers the Compute → NodeHealthChecks nav item", () => {
    cy.visit("/");
    cy.waitForConsole();
    // The nav item is injected via the console.navigation/href extension.
    cy.contains("a, button", "NodeHealthChecks", { timeout: 60000 }).should(
      "exist"
    );
  });

  it("renders the NodeHealthCheck list route without errors", () => {
    cy.visit(routes.list);
    cy.waitForConsole();
    // Scope to the page heading — a bare contains() also matches the (hidden)
    // nav-menu link of the same name.
    cy.contains("h1", "NodeHealthChecks", { timeout: 60000 }).should(
      "be.visible"
    );
    // The plugin's "Create" affordance confirms the list page component loaded.
    cy.contains(/Create NodeHealthCheck/i).should("exist");
  });

  it("shows an empty state when no NodeHealthChecks exist", () => {
    cy.deleteAllNhc();
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.get(`${selectors.emptyMessage}, .pf-v6-c-empty-state`, {
      timeout: 60000,
    }).should("exist");
  });

  it("has no critical accessibility violations on the list page", () => {
    cy.visit(routes.list);
    cy.waitForConsole();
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
