/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Details view suite.
 *
 * Seeds a CR and asserts the details page and its YAML tab render.
 *
 * Status/phase is not asserted here (controller-owned — see the note in the
 * list view suite); real status is covered in the remediation suite.
 */
describe("Details view", () => {
  const name = "nhc-e2e-basic";

  beforeEach(() => {
    cy.deleteTestNhc();
    cy.applyFixture("nhc-basic.yaml");
  });

  it("renders the details page for a NodeHealthCheck", () => {
    cy.logStep("Loading the NodeHealthCheck details page");
    cy.visit(routes.details(name));
    cy.waitForConsole();
    cy.contains(name).should("be.visible");
  });

  it("exposes the YAML tab", () => {
    cy.logStep("Loading the details page before opening the YAML tab");
    cy.visit(routes.details(name));
    cy.waitForConsole();
    cy.logStep("Opening the details YAML tab");
    cy.contains("a, button", /YAML/i).click({ force: true });
    cy.get(selectors.yamlEditor, { timeout: 60000 }).should("exist");
  });
});
