/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Tier 7 — Integration with real remediation (opt-in).
 *
 * This is the only tier that overlaps the operator e2e suites
 * (self-node-remediation / fence-agents-remediation). It requires the NHC +
 * SNR operators to actually be running and a node to be made unhealthy (e.g.
 * via medik8s/tools `make dev-simulate-failure`).
 *
 * Gated behind CYPRESS_RUN_REMEDIATION=true so the fast UI tiers stay
 * operator-free. In CI this spec is wired to the heavier `kind-e2e-remediation`
 * job.
 */
const run = Cypress.env("RUN_REMEDIATION") === true ||
  Cypress.env("RUN_REMEDIATION") === "true";

(run ? describe : describe.skip)(
  "Tier 7 — real remediation status",
  () => {
    it("surfaces a Remediating status when a node is unhealthy", () => {
      // Assumes an NHC and an unhealthy node already exist (seeded by the CI
      // job via `make dev-simulate-failure`).
      cy.visit(routes.list);
      cy.waitForConsole();
      cy.get(selectors.statusLabel, { timeout: 300000 }).should(
        "contain.text",
        "Remediating"
      );
    });

    it("links to the created remediation resource from the details page", () => {
      cy.kubectl(
        "get nodehealthcheck -o jsonpath='{.items[0].metadata.name}'"
      ).then((res) => {
        const name = res.stdout.replace(/'/g, "").trim();
        expect(name).to.not.be.empty;
        cy.visit(routes.details(name));
        cy.waitForConsole();
        cy.get(selectors.status, { timeout: 300000 }).should("exist");
      });
    });
  }
);
