/// <reference types="cypress" />
import { routes, selectors, actionText } from "../support/selectors";

/**
 * Actions and modals suite.
 *
 * Highest-value UI suite: pause / unpause / edit-pause-reasons / delete each
 * open a modal, mutate the CR, and update the list. Assertions verify both the
 * UI and the resulting cluster state.
 */
describe("Actions and modals", () => {
  const name = "nhc-e2e-basic";

  const openRowMenu = () => {
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.contains("a", name, { timeout: 60000 }).should("exist");
    cy.get(selectors.rowKebab).first().click();
  };

  beforeEach(() => {
    cy.deleteTestNhc();
    cy.applyFixture("nhc-basic.yaml");
  });

  it("pauses a NodeHealthCheck and writes a pauseRequest", () => {
    openRowMenu();
    cy.contains(actionText.pause).click();
    cy.get(selectors.pauseReasonInput).type("e2e maintenance");
    cy.get(selectors.confirm).click();

    cy.kubectl(
      `get nodehealthcheck ${name} -o jsonpath='{.spec.pauseRequests[0]}'`
    ).then((res) => {
      expect(res.stdout).to.contain("e2e maintenance");
    });
  });

  it("unpauses a paused NodeHealthCheck", () => {
    cy.deleteTestNhc();
    cy.applyFixture("nhc-paused.yaml");
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.contains("a", "nhc-e2e-paused", { timeout: 60000 }).should("exist");
    cy.get(selectors.rowKebab).first().click();
    cy.contains(actionText.unpause).click();
    cy.get(selectors.confirm).click();

    cy.kubectl(
      `get nodehealthcheck nhc-e2e-paused -o jsonpath='{.spec.pauseRequests}'`
    ).then((res) => {
      expect(res.stdout.trim()).to.be.oneOf(["", "[]"]);
    });
  });

  it("edits pause reasons", () => {
    cy.deleteTestNhc();
    cy.applyFixture("nhc-paused.yaml");
    cy.visit(routes.list);
    cy.waitForConsole();
    cy.contains("a", "nhc-e2e-paused", { timeout: 60000 }).should("exist");
    cy.get(selectors.rowKebab).first().click();
    cy.contains(actionText.editPause).click();
    cy.get(selectors.pauseReasonInput).last().type("second reason");
    cy.get(selectors.confirm).click();

    cy.kubectl(
      `get nodehealthcheck nhc-e2e-paused -o jsonpath='{.spec.pauseRequests}'`
    ).then((res) => {
      expect(res.stdout).to.contain("second reason");
    });
  });

  it("navigates to the edit page", () => {
    openRowMenu();
    cy.contains(actionText.edit).click();
    cy.url().should("include", "/edit");
    cy.get(selectors.nameInput, { timeout: 60000 }).should(
      "have.value",
      name
    );
  });

  it("deletes a NodeHealthCheck", () => {
    openRowMenu();
    cy.contains(actionText.delete).click();
    cy.get(selectors.confirm).click();

    cy.contains("a", name).should("not.exist");
    cy.kubectl(
      `get nodehealthcheck ${name} --ignore-not-found -o name`
    ).then((res) => {
      expect(res.stdout.trim()).to.eq("");
    });
  });
});
