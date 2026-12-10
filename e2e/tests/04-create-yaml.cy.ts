/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * Tier 4 — YAML view.
 *
 * Confirms the create page's YAML view renders the (Monaco) editor.
 *
 * We deliberately do NOT type into the Monaco editor or assert Form<->YAML sync:
 * keystroke entry into Monaco is unreliable (auto-indent/auto-complete reshape
 * the text), which makes such tests flaky. Deterministic cluster writes through
 * the UI are covered by the actions in Tier 6 (pause / unpause / delete), and
 * resource creation itself is exercised via `kubectl`-applied fixtures.
 */
describe("Tier 4 — YAML view", () => {
  it("switches to YAML view and shows an editor", () => {
    cy.visit(routes.create);
    cy.waitForConsole();
    cy.contains("button, label", /YAML view/i).click({ force: true });
    cy.get(selectors.yamlEditor, { timeout: 60000 }).should("exist");
  });
});
