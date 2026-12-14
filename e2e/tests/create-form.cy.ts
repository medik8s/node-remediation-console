/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Create flow (form view) suite.
 *
 * Verifies that the create form renders and that the initial invalid form disables the
 * create action before a cluster request can be made. Exhaustive validation
 * rules are covered in src/data/__tests__/validationSchema.test.ts, while UI
 * mutations of seeded NodeHealthChecks are covered by the actions suite.
 *
 * The assertions are grouped into one test because the headless Electron
 * renderer can stall after repeated navigations between the same create route.
 */
describe("Create via form view", () => {
  it("renders the form and surfaces invalid input validation", () => {
    cy.logStep("Loading the NodeHealthCheck create form");
    cy.deleteTestNhc();
    cy.visit(routes.create);
    cy.waitForConsole();

    cy.logStep("Ensuring Form view is selected");
    cy.contains("button, label", /Form view/i).then(($btn) => {
      if ($btn.length) cy.wrap($btn).first().click({ force: true });
    });

    cy.logStep("Checking create-form sections");
    cy.get(selectors.nameInput).should("be.visible");
    cy.contains(/Remediation template/i).should("exist");
    cy.contains(/Selector/i).should("exist");
    cy.get(selectors.thresholdValue).should("exist");
    cy.contains(/Use escalating remediations/i).should("exist");

    cy.logStep("Entering an invalid name to test Formik validation");
    // Enter an invalid name to verify Formik and the Yup schema are wired to
    // the form field. The invalid value also keeps the create action disabled.
    cy.get(selectors.nameInput)
      .type("Invalid Name")
      .blur()
      .should("have.attr", "aria-invalid", "true");

    cy.logStep("Verifying the create button remains disabled");
    cy.get(selectors.saveButton).first().should("be.disabled");
  });
});
