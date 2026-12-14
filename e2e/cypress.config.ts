import { defineConfig } from "cypress";

/**
 * Cypress configuration for the Node Remediation Console plugin e2e suite.
 *
 * `baseUrl` points at the local OpenShift/OKD console bridge that is started by
 * `scripts/start-console.sh` and wired to a kind cluster. Override any of these
 * values with CYPRESS_* environment variables in CI, e.g. `CYPRESS_BASE_URL`.
 */
export default defineConfig({
  // Keep artifacts small and CI-friendly.
  video: false,
  screenshotOnRunFailure: true,
  numTestsKeptInMemory: 0,
  experimentalMemoryManagement: true,
  defaultCommandTimeout: 30000,
  requestTimeout: 30000,
  responseTimeout: 30000,
  retries: {
    runMode: 2,
    openMode: 0,
  },
  e2e: {
    baseUrl: "http://localhost:9000",
    specPattern: "tests/**/*.cy.{ts,tsx}",
    supportFile: "support/e2e.ts",
    fixturesFolder: "fixtures",
    experimentalRunAllSpecs: true,
    setupNodeEvents(on, config) {
      // Print high-level test progress to stdout in headless runs.
      on("task", {
        log(message: string) {
          console.log(`    [step] ${message}`);
          return null;
        },
      });

      // Surface env defaults so specs can read them via Cypress.env(...).
      config.env.KUBECTL = config.env.KUBECTL || "kubectl";
      config.env.NHC_GVK =
        "remediation.medik8s.io~v1alpha1~NodeHealthCheck";
      // actually installed in the cluster.
      config.env.RUN_REMEDIATION =
        config.env.RUN_REMEDIATION ?? false;
      return config;
    },
  },
});
