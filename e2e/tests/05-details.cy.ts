/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Tier 5 — Details view.
 *
 * Seeds a CR and asserts the details page and its YAML tab render.
 *
 * Status/phase is not asserted here (controller-owned — see the note in Tier 2);
 * real status is covered in Tier 7.
 */
describe("Tier 5 — details view", () => {
  const name = "nhc-e2e-basic";

  beforeEach(() => {
    cy.deleteAllNhc();
    cy.applyFixture("nhc-basic.yaml");
  });

  it("renders the details page for a NodeHealthCheck", () => {
    cy.visit(routes.details(name));
    cy.waitForConsole();
    cy.contains(name).should("be.visible");
  });

  it("exposes the YAML tab", () => {
    cy.visit(routes.details(name));
    cy.waitForConsole();
    cy.contains("a, button", /YAML/i).click({ force: true });
    cy.get(selectors.yamlEditor, { timeout: 60000 }).should("exist");
  });
});
