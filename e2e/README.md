# Node Remediation Console — End-to-End (e2e) Tests

This directory holds the **Kubernetes e2e test suite** for the Node Remediation
Console plugin. The tests run against a [kind](https://kind.sigs.k8s.io/) cluster, 
load this plugin into it, and drive the UI with [Cypress](https://www.cypress.io/) 
(a browser-based test runner that renders the plugin in a real browser
and simulates clicking through its actions to verify the UI behaves correctly)

## Architecture

```
┌────────────────────┐   BRIDGE_PLUGINS=...:9001   ┌────────────────────────┐
│ origin-console     │ ──────────────────────────▶ │ plugin assets (http-   │
│ (bridge, :9000)    │                             │ server on :9001)       │
│  off-cluster mode  │                             └────────────────────────┘
└─────────┬──────────┘
          │ bearer token (minted ServiceAccount)
          ▼
┌────────────────────┐
│ kind cluster       │  NodeHealthCheck CRD (+ SelfNodeRemediationTemplate CRD)
│                    │  sample remediation templates
└────────────────────┘
          ▲
          │ cy.exec("kubectl ...") to seed / assert cluster state
┌─────────┴──────────┐
│ Cypress (:9000)    │
└────────────────────┘
```

Cypress navigates the console at `http://localhost:9000`, while seeding and
verifying cluster state directly with `kubectl` through custom commands
(`cy.applyFixture`, `cy.kubectl`, `cy.patchNhcStatus`, …).

## Test tiers & cases

Specs live in `tests/` and are numbered by tier. Each file maps to a slice of
the plugin surface (`src/components/**`).

### Tier 1 — Smoke / deployment (`01-smoke.cy.ts`)
Proves the dynamic plugin is served and registered.
- Nav item **Compute → NodeHealthChecks** is injected.
- The list route renders the plugin page.
- Empty state renders when there are no CRs.
- No **critical** accessibility violations on the list page.

### Tier 2 — List view (`02-list.cy.ts`)
Seeds `NodeHealthCheck` CRs and asserts the NodeHealthChecks list table.
- A single seeded `NodeHealthCheck` renders as a row.
- Multiple CRs render.
- The spec-derived Remediator column renders.
- Row kebab exposes Edit / Pause|Unpause / Delete.

> Status/phase is **not** asserted in Tiers 2/5. `.status.phase` is owned by the
> NHC controller — absent on a CRD-only kind cluster and racily overwritten on a
> real OCP cluster — so asserting it would be flaky. Real status is covered in
> Tier 7, where a controller actually drives it.

### Tier 3 — Create via form view (`03-create-form.cy.ts`)
Form-interaction coverage.
- Form sections render (name, Selector, Remediation template, health threshold).
- Escalating-remediations toggle is present (`useEscalating`).
- Remediation-template section renders.
- Validation wiring: clearing the required name blocks submission. Exhaustive
  validation rules are unit-tested in
  `src/data/__tests__/validationSchema.test.ts`.

### Tier 4 — YAML view (`04-create-yaml.cy.ts`)
- Switch to YAML view and confirm the editor renders.

### Tier 5 — Details view (`05-details.cy.ts`)
- Details page renders for a seeded CR.
- YAML tab renders an editor.

### Tier 6 — Actions & modals (`06-actions.cy.ts`)
Each action opens a modal and mutates the CR.
- **Pause** writes `spec.pauseRequests`.
- **Unpause** clears pause requests.
- **Edit pause reasons** appends a reason.
- **Edit** navigates to the pre-filled edit page.
- **Delete** removes the CR from the cluster and the list.

### Tier 7 — Real remediation (opt-in) (`07-remediation.cy.ts`)
Requires the NHC + SNR operators running and a node made unhealthy 
(e.g. `medik8s/tools` `make dev-simulate-failure`). Gated behind 
`CYPRESS_RUN_REMEDIATION=true`.
- UI shows a **Remediating** status for an unhealthy node.
- Details page links to the created remediation resource.

## CI

`.github/workflows/kind-e2e.yaml` provides two jobs:

- **`kind-e2e`** — runs on every push / PR. Creates a kind cluster, installs the
  CRDs, builds and serves the plugin, starts the console, and
  runs Tiers 1–6. Screenshots and the plugin log are uploaded on failure.
- **`kind-e2e-remediation`** — opt-in via `workflow_dispatch` input
  `run_remediation`. Installs OLM + the NHC and SNR operators and runs Tier 7.

## Layout

```
e2e/
├── README.md
├── package.json              # self-contained Cypress deps
├── cypress.config.ts
├── tsconfig.json
├── fixtures/                 # NodeHealthCheck + template YAML fixtures
│   ├── nhc-basic.yaml
│   ├── nhc-escalating.yaml
│   ├── nhc-paused.yaml
│   └── snr-templates.yaml
├── support/
│   ├── e2e.ts                # global hooks + cleanup
│   ├── commands.ts           # kubectl/applyFixture/patchNhcStatus commands
│   └── selectors.ts          # data-test selectors mirrored from src/
├── scripts/
│   ├── kind-config.yaml
│   ├── setup-cluster.sh
│   ├── install-operators.sh
│   ├── deploy-plugin.sh
│   ├── start-console.sh      # kind-specific console bridge
│   ├── run-e2e.sh            # one-shot orchestrator
│   └── teardown.sh
└── tests/
    ├── 01-smoke.cy.ts
    ├── 02-list.cy.ts
    ├── 03-create-form.cy.ts
    ├── 04-create-yaml.cy.ts
    ├── 05-details.cy.ts
    ├── 06-actions.cy.ts
    └── 07-remediation.cy.ts    # optional; CYPRESS_RUN_REMEDIATION=true
```

## Notes & caveats

- **Dependencies are isolated.** `e2e/package.json` (with its own
  `e2e/package-lock.json`) keeps Cypress out of the root plugin build. Install
  them once with `npm run e2e:install` from the repo root before the first run.
- **CRD source URLs** in `install-operators.sh` default to `main` of the
  operator repos. Pin `NHC_CRD_URL` / `SNR_TEMPLATE_CRD_URL` to a release for
  reproducible runs.
- **Selectors** in `support/selectors.ts` mirror `data-test` attributes in the
  plugin source. A few generic console-chrome selectors (YAML editor, save
  button) are intentionally loose. For example:
  `yamlEditor: ".yaml-editor, .pf-v6-c-code-editor, .monaco-editor"` — whereas a
  tight, plugin-owned selector looks like `nameInput: '[data-test="NodeHealthCheck-name"]'`.
- **Console image** defaults to `quay.io/openshift/origin-console:latest`.
  Override with `CONSOLE_IMAGE`.

## Running locally

Run the suite against your cluster. Two paths are covered:

- **[Path A — kind](#path-a--kind)** —
  what CI uses. Fast, disposable, CRDs only.
- **[Path B — OpenShift (OCP)](#path-b--openshift-ocp)** — run against a real OCP
  cluster, with the operators already installed.

> ### ⚠️ Read this first — the cleanup is destructive
> The global hook in `support/e2e.ts` runs
> `kubectl/oc delete nodehealthcheck --all` **after every test**. On a shared or
> real cluster this deletes *all* your `NodeHealthCheck` objects.

### Prerequisites

| Tool | Why |
|------|-----|
| Node 22 | build the plugin + run Cypress |
| Docker **or** Podman | runs the console bridge container |
| A cluster CLI | `kubectl` (kind) or `oc` (OCP) |
| Cypress deps | `npm run e2e:install` (first time only) |

Install the Cypress dependencies once:

```bash
npm run e2e:install
```

The suite needs these three things running:

1. the **plugin assets** (served on `:9001`),
2. the **console bridge** (served on `:9000`, loads the plugin),
3. **Cypress** (drives the console, seeds the cluster).

### Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `CYPRESS_BASE_URL` | `http://localhost:9000` | console URL Cypress drives |
| `CYPRESS_KUBECTL` | `kubectl` | CLI used for cluster seeding/asserts (set to `oc` on OCP) |
| `CYPRESS_RUN_REMEDIATION` | `false` | enable Tier 7 |
| `CONSOLE_IMAGE` | `quay.io/openshift/origin-console:latest` | console bridge image |
| `CONSOLE_PORT` | `9000` | console port |
| `PLUGIN_PORT` | `9001` | plugin asset port |
| `DELETE_CLUSTER` | `false` | delete kind cluster on teardown (Path A) |

### Path A — Kind

The fully scripted path, matching CI. A single command does everything:

```bash
# Creates a kind cluster, installs CRDs + sample templates,
# builds & serves the plugin, starts the console, runs Cypress.
./e2e/scripts/run-e2e.sh

# Tear the cluster down afterwards:
DELETE_CLUSTER=true ./e2e/scripts/run-e2e.sh

# Run only specific specs:
SPEC='tests/01-smoke.cy.ts,tests/02-list.cy.ts' ./e2e/scripts/run-e2e.sh
```

#### Or step by step

**Terminal 1 — cluster + plugin + console**

```bash
./e2e/scripts/setup-cluster.sh      # create kind cluster "nrc-e2e"
./e2e/scripts/install-operators.sh  # MODE=crd (default): NHC + SNR template CRDs + fixtures
./e2e/scripts/deploy-plugin.sh      # build plugin, serve on :9001 (backgrounded)
./e2e/scripts/start-console.sh      # console bridge on :9000 (backgrounded)
```

Open <http://localhost:9000> and confirm **Compute → NodeHealthChecks** appears.

**Terminal 2 — Cypress**

```bash
npm run e2e:open          # interactive
# or
npm run e2e:run           # headless, all specs
```

**When done**

```bash
./e2e/scripts/teardown.sh                      # stop console + plugin server
DELETE_CLUSTER=true ./e2e/scripts/teardown.sh  # also delete the kind cluster
```

#### Including Tier 7 on kind

Tier 7 needs the actual NHC + SNR operators via OLM bundles
(`operator-sdk` must be on your `PATH`):

```bash
MODE=operators \
NHC_BUNDLE_IMG=quay.io/medik8s/node-healthcheck-operator-bundle:latest \
SNR_BUNDLE_IMG=quay.io/medik8s/self-node-remediation-operator-bundle:latest \
SPEC=tests/07-remediation.cy.ts \
CYPRESS_RUN_REMEDIATION=true \
./e2e/scripts/run-e2e.sh
```

### Path B — OpenShift (OCP)

On an OCP cluster the operator is already installed and the cluster has the
OpenShift monitoring stack, so you use the **repo's own** `start-console.sh`

**1. Prepare the cluster**

- Install the **Node Health Check Operator** from OperatorHub.
- Optionally install **Self Node Remediation** so the remediation-template
  dropdown (Tier 3) has selectable options.

**2. Terminal 1 — serve the plugin on :9001**

```bash
npm ci
npm run start
```

**3. Terminal 2 — console bridge on :9000**

```bash
npm run start-console
```

Uses podman by default. To force Docker, set the runtime:

```bash
CONTAINER_RUNTIME=docker npm run start-console
```

Open <http://localhost:9000> and confirm the plugin loads under
**Compute → NodeHealthChecks**.

**4. Terminal 3 — Cypress, pointed at `oc`**

```bash
# route the specs' cluster calls through oc, and point Cypress at the console:
export CYPRESS_KUBECTL=oc
export CYPRESS_BASE_URL=http://localhost:9000

npm run e2e:open
# or headless — Tiers 1-6 are all safe on a live cluster; Tier 7 self-skips
# unless CYPRESS_RUN_REMEDIATION=true:
npm run e2e:run
```

**5. Clean up** — stop `npm run start` and `npm run start-console` (Ctrl-C). No
cluster teardown is needed, but remember the per-test cleanup already removed the
`nhc-e2e-*` fixtures (and, per the warning above, any other NHCs).
