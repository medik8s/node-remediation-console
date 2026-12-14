/// <reference types="cypress" />
import { routes, selectors } from "../support/selectors";

/**
 * YAML view suite.
 *
 * Confirms the create page's YAML view renders the (Monaco) editor.
 *
 * We deliberately do NOT type into the Monaco editor or assert Form<->YAML sync:
 * keystroke entry into Monaco is unreliable (auto-indent/auto-complete reshape
 * the text), which makes such tests flaky. Deterministic cluster writes through
 * the UI are covered by the actions suite (pause / unpause / delete), and
 * resource creation itself is exercised via `kubectl`-applied fixtures.
 */
describe("YAML view", () => {
  it("switches to YAML view and shows an editor", () => {
    cy.logStep("Loading the create page");
    cy.visit(routes.create);
    cy.waitForConsole();
    cy.logStep("Switching to YAML view");
    cy.contains("button, label", /YAML view/i).click({ force: true });
    cy.get(selectors.yamlEditor, { timeout: 60000 }).should("exist");
  });
});
