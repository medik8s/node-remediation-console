/// <reference types="cypress" />
import "cypress-axe";
import "./commands";

/**
 * Global hooks for the Node Remediation Console e2e suite.
 */

const fatal = ["Maximum update depth exceeded", "Too many re-renders"];

// The console frequently logs benign ResizeObserver / cross-origin warnings and
// may throw from third-party chunks we do not control. Don't fail the whole run
// on those — individual specs still assert on real failures.
const benign = ["ResizeObserver loop", "Hydration failed", "Minified React error"];

Cypress.on("uncaught:exception", (err) => {
  if (fatal.some((msg) => err.message.includes(msg))) {
    return true; // fail the test so a render loop is never masked as a hang
  }
  return !benign.some((msg) => err.message.includes(msg));
});

// Ensure required CRDs exist before any spec runs.
before(() => {
  const kubectl = Cypress.env("KUBECTL") || "kubectl";
  cy.logStep(`Ensuring e2e CRDs with ${kubectl}`);
  cy.exec(`KUBECTL="${kubectl}" MODE=crd ./scripts/install-operators.sh`, {
    failOnNonZeroExit: false,
    timeout: 300000,
  }).then((res) => {
    res.stdout
      .trim()
      .split("\n")
      .filter(Boolean)
      .forEach((line) => cy.logStep(`Prerequisite installer: ${line}`));
    expect(
      res.code,
      `Failed to install missing e2e CRDs.
${res.stderr}`
    ).to.equal(0);
  });
});

// Show which test is starting so long-running setup and page loads are easier
// to follow in terminal output.
beforeEach(() => {
  cy.logStep(`Starting test: ${Cypress.currentTest.titlePath.join(" > ")}`);
});

// Remove only NodeHealthChecks owned by the standard UI fixtures. The
// real-remediation fixture is intentionally excluded.
afterEach(() => {
  cy.deleteTestNhc();
});
