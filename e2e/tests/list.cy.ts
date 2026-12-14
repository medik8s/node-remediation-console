/// <reference types="cypress" />
import { routes, selectors, actionText } from "../support/selectors";

/**
 * List view suite.
 *
 * Seeds NodeHealthCheck CRs directly in the cluster and asserts the table
 * renders them, the (spec-derived) Remediator column, and the row actions.
 *
 * Status/phase is deliberately NOT asserted here: `.status.phase` is owned by
 * the NHC controller, so it is absent on a CRD-only kind cluster and racily
 * overwritten on a real OCP cluster — asserting it would be flaky. Real status
 * is covered in the remediation suite (with a controller actually driving it).
 */
describe("List view", () => {
  beforeEach(() => {
    cy.deleteTestNhc();
  });

  it("renders a seeded NodeHealthCheck as a table row", () => {
    cy.logStep("Seeding and loading a single NodeHealthCheck");
    cy.applyFixture("nhc-basic.yaml");
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.contains("a", "nhc-e2e-basic", { timeout: 60000 }).should("be.visible");
  });

  it("renders multiple NodeHealthChecks", () => {
    cy.logStep("Seeding multiple NodeHealthChecks");
    cy.applyFixture("nhc-basic.yaml");
    cy.applyFixture("nhc-escalating.yaml");
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.contains("a", "nhc-e2e-basic").should("exist");
    cy.contains("a", "nhc-e2e-escalating").should("exist");
  });

  it("renders the spec-derived Remediator column", () => {
    cy.logStep("Checking the Remediator column");
    cy.applyFixture("nhc-basic.yaml");
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.contains("a", "nhc-e2e-basic", { timeout: 60000 }).should("exist");
    cy.get(selectors.remediatorLabel).should("exist");
  });

  it("exposes row actions via the kebab menu", () => {
    cy.logStep("Opening the row action menu");
    cy.applyFixture("nhc-basic.yaml");
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.get(selectors.rowKebab).first().click();
    cy.contains(actionText.edit).should("be.visible");
    cy.contains(actionText.delete).should("be.visible");
    cy.contains(new RegExp(`${actionText.pause}|${actionText.unpause}`)).should(
      "be.visible"
    );
  });
});
