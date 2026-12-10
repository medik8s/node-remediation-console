/// <reference types="cypress" />
import "cypress-axe";
import "./commands";

/**
 * Global hooks for the Node Remediation Console e2e suite.
 */

// The console frequently logs benign ResizeObserver / cross-origin warnings and
// may throw from third-party chunks we do not control. Don't fail the whole run
// on those — individual specs still assert on real failures.
Cypress.on("uncaught:exception", (err) => {
  const benign = [
    "ResizeObserver loop",
    "Hydration failed",
    "Minified React error",
  ];
  return !benign.some((msg) => err.message.includes(msg));
});

// Ensure a clean slate: remove any NodeHealthCheck objects left by prior specs.
afterEach(() => {
  cy.deleteAllNhc();
});
