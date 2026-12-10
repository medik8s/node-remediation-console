/**
 * Centralised selectors for the Node Remediation Console plugin.
 *
 * These mirror the `data-test` attributes and text labels defined in the
 * plugin source (see `src/components/**`). Keeping them in one place means a
 * change to a `data-test` attribute only needs updating here, not in every spec.
 */

// Group~Version~Kind path segment used by console resource routes.
export const NHC_GVK = "remediation.medik8s.io~v1alpha1~NodeHealthCheck";

export const routes = {
  list: `/k8s/cluster/${NHC_GVK}`,
  create: `/k8s/cluster/${NHC_GVK}/~new`,
  details: (name: string) => `/k8s/cluster/${NHC_GVK}/${name}`,
  edit: (name: string) => `/k8s/cluster/${NHC_GVK}/${name}/edit`,
};

// `data-test` attributes present in the plugin source.
export const selectors = {
  // List page
  listTitle: '[data-test="resource-title"]',
  createButton: '[data-test="item-create"]',
  emptyMessage: '[data-test="empty-message"]',
  loadingIndicator: '[data-test="loading-indicator"]',
  loadingBoxLoaded: '[data-test="loading-box__loaded"]',
  // The plugin passes data-test="toggle-menu" to ActionsMenu but it is not
  // applied to the DOM; the real row kebab is the PatternFly MenuToggle.
  rowKebab: '[aria-label="kebab dropdown toggle"]',

  // Status (list + details)
  status: '[data-test="nhc-status"]',
  statusLabel: '[data-test="nhc-status-label"]',
  statusReason: '[data-test="status-reason"]',
  notAvailable: '[data-test="empty-message"]',

  // Create / edit form
  nameInput: '[data-test="NodeHealthCheck-name"]',
  remediatorLabel: '[data-test="remediator-label"]',
  thresholdValue: '[data-test="threshold-value"]',
  nodeSelectorList: '[data-test="node-selector-list"]',
  labelKey: '[data-test="label-key"]',
  unhealthyConditionRow: '[data-test="unhealthy-condition-row"]',
  durationInput: '[data-test="duration-input"]',
  customTypeInput: '[data-test="custom-type-input"]',
  formFooter: '[data-test="form-footer"]',
  saveChanges: '[data-test="save-changes"]',

  // Modals (pause / unpause / delete / edit pause reasons)
  pauseReasonField: '[data-test="pause-reason-field"]',
  pauseReasonInput: '[data-test="pause-reason-input"]',
  confirm: '[data-test="confirm"]',
  cancel: '[data-test="cancel"]',
  successIcon: '[data-test="success-icon"]',

  // Generic console chrome
  yamlEditor: ".monaco-editor, .pf-v6-c-code-editor, .yaml-editor",
  // Precise: the form footer's submit button (type="button", data-test below).
  saveButton: '[data-test="save-changes"]',
};

// Action-menu item text (from src/components/actions/useNodeHealthCheckActions.tsx).
export const actionText = {
  edit: "Edit NodeHealthCheck",
  pause: "Pause NodeHealthCheck",
  unpause: "Unpause NodeHealthCheck",
  editPause: "Edit Pause NodeHealthCheck",
  delete: "Delete NodeHealthCheck",
};

// Status phase labels (from src/components/details/NodeHealthCheckStatus.tsx).
export const phaseLabel = {
  disabled: "Disabled",
  enabled: "Enabled",
  paused: "Paused",
  remediating: "Remediating",
};
