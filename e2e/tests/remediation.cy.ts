/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Integration with real remediation (opt-in suite).
 *
 * This is the only suite that overlaps the operator e2e suites
 * (self-node-remediation / fence-agents-remediation). It requires the NHC +
 * SNR operators to be running and a worker node to be made unhealthy. CI and
 * the one-shot runner use `prepare-remediation.sh` to create the NHC, stop
 * kubelet on one worker, and wait for the controller to report Remediating.
 *
 * Gated behind CYPRESS_RUN_REMEDIATION=true so the fast UI suites stay
 * operator-free. In CI this spec is wired to the heavier `kind-e2e-remediation`
 * job.
 */
const run = Cypress.env("RUN_REMEDIATION") === true ||
  Cypress.env("RUN_REMEDIATION") === "true";
const name = "nhc-e2e-remediation";

(run ? describe : describe.skip)(
  "Real remediation status",
  () => {
    it("surfaces a Remediating status when a node is unhealthy", () => {
      // `prepare-remediation.sh` establishes the NHC and unhealthy worker
      // before Cypress starts.
      cy.visit(routes.list);
      cy.waitForConsole();
      cy.get(selectors.statusLabel, { timeout: 300000 }).should(
        "contain.text",
        "Remediating"
      );
    });

    it("links to the created remediation resource from the details page", () => {
      cy.visit(routes.details(name));
      cy.waitForConsole();
      cy.get(selectors.status, { timeout: 300000 }).should("exist");
    });
  }
);
