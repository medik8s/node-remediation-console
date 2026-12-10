/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Tier 3 — Create flow (form view).
 *
 * Exercises the form-view create page: that its sections render, the escalating
 * toggle and remediation-template section are present, and that validation is
 * wired (invalid input blocks submission).
 *
 * The authoritative "create round-trips to a CR" assertion lives in Tier 4
 * (YAML view): a full form submit requires valid values for several fields
 * (name, a node selector with >=1 entry, a resolved remediation-template
 * instance, health threshold), and the node selector is a label autocomplete
 * tied to real cluster node labels — too brittle to drive reliably here.
 * Exhaustive rule coverage is in src/data/__tests__/validationSchema.test.ts.
 */
describe("Tier 3 — create via form view", () => {
  const ensureFormView = () => {
    cy.contains("button, label", /Form view/i).then(($btn) => {
      if ($btn.length) cy.wrap($btn).first().click({ force: true });
    });
  };

  beforeEach(() => {
    cy.deleteAllNhc();
    // Ensure remediation-template instances exist for the template section.
    cy.applyFixture("snr-templates.yaml");
    cy.visit(routes.create);
    cy.waitForConsole();
    ensureFormView();
  });

  it("renders the form sections", () => {
    cy.get(selectors.nameInput).should("be.visible");
    cy.contains(/Remediation template/i).should("exist");
    cy.contains(/Selector/i).should("exist");
    cy.get(selectors.thresholdValue).should("exist");
  });

  it("supports the escalating-remediations toggle", () => {
    // useEscalating switches the remediator field between single and multiple.
    cy.contains(/Use escalating remediations/i).should("exist");
  });

  it("shows the remediation-template section", () => {
    cy.contains(/Remediation template/i).should("exist");
  });

  it("blocks submission of invalid input (validation wiring)", () => {
    // Clearing the required name must prevent creation: either the submit
    // control is disabled, or clicking it surfaces a validation error.
    cy.get(selectors.nameInput).clear();
    cy.get(selectors.saveButton)
      .first()
      .then(($btn) => {
        if ($btn.is(":disabled")) {
          cy.wrap($btn).should("be.disabled");
        } else {
          cy.wrap($btn).click();
          cy.contains(/required/i).should("exist");
        }
      });
  });
});
