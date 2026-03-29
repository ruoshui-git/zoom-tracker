# Codex Atlas Design Guide

**Product:** Zoom Tracker  
**Authored by:** Codex  
**Status:** Draft proposal for comparison  
**Demo route:** `/client/design-system/codex`

## Positioning

Codex Atlas is a calm operations-first design system for Zoom Tracker.

It is meant to feel:
- readable during long meeting duty
- visually unified across Main and Meeting surfaces
- professional without looking sterile
- Chinese-first, but comfortable in bilingual layouts

This proposal intentionally avoids flashy animation, novelty gradients, and heavy visual decoration. The goal is not to impress like a marketing site. The goal is to make the app look like one product built by one team.

## Core Decisions

1. Use one brand accent.
Blue owns primary actions, active states, selected controls, and focus rings.

2. Use semantic colors only for state.
Green, amber, red, and info blue should communicate attendance or system status, not arbitrary button preferences.

3. Prefer light surfaces with dark text.
Do not rely on `color-scheme: light dark`. Zoom Tracker should have an explicit light theme baseline unless the product deliberately adopts a full dark theme later.

4. Increase the default type size.
Body text should target `17px`. Dense UI text may drop to `15px`, but avoid going smaller for core content.

5. Standardize shape language.
Normal controls use `12px` radius. Panels and major containers use `16px`. Chips and pills use fully rounded shapes.

6. Limit emphasis.
In any toolbar, card footer, or form section, there should usually be only one filled primary button.

## Tokens

Use shared CSS variables instead of hardcoded values.

```css
:root {
  --atlas-bg: #f6f8fc;
  --atlas-surface: #ffffff;
  --atlas-surface-soft: #f8fbff;
  --atlas-border: #e2e8f0;
  --atlas-border-strong: #cbd5e1;

  --atlas-text-strong: #0f172a;
  --atlas-text: #475569;
  --atlas-text-soft: #64748b;

  --atlas-primary: #1859d1;
  --atlas-primary-strong: #1246a7;
  --atlas-primary-soft: #eff4ff;

  --atlas-success: #18794e;
  --atlas-success-soft: #ecfdf3;
  --atlas-warning: #b86b00;
  --atlas-warning-soft: #fff6e5;
  --atlas-danger: #c23d3d;
  --atlas-danger-soft: #fff0f0;
  --atlas-info: #1d78b5;
  --atlas-info-soft: #edf7ff;

  --atlas-radius-sm: 10px;
  --atlas-radius-md: 12px;
  --atlas-radius-lg: 16px;

  --atlas-shadow: 0 10px 24px rgba(15, 23, 42, 0.06);
}
```

## Typography

Recommended scale:

- `H1`: `36px / 2.25rem / 700`
- `H2`: `26px / 1.625rem / 700`
- `H3`: `18px / 1.125rem / 700`
- `Body`: `17px / 1.0625rem / 500`
- `Dense body`: `15px / 0.9375rem / 500`
- `Meta / caption`: `13px / 0.8125rem / 600`

Rules:
- Table headers may use the meta size.
- Form labels should not be smaller than dense body.
- Primary information should be communicated by size and weight before color.

## Buttons

Allowed button hierarchy:

```text
Primary: filled blue
Secondary: white background, neutral border
Quiet: text or barely raised
Danger: outlined red by default, soft-red on hover
```

Rules:
- Do not create multiple unrelated filled colors for buttons.
- Do not mix pill buttons and squared buttons in the same area unless they serve clearly different roles.
- Default button radius is `12px`.
- Small table-row buttons may use the same radius, just smaller padding.

## Inputs

Rules:
- Inputs, selects, and textareas always use light surfaces and dark text.
- Focus state always uses the same blue border + soft blue ring.
- Do not use white text inside standard form fields.
- Labels must sit above fields for consistency in complex bilingual layouts.
- Validation should use border and helper text; do not rely on color alone.

## Cards, Panels, and Tables

Rules:
- Large containers: `16px` radius, white background, light border, soft shadow.
- Section headers should rely on spacing and type hierarchy, not giant colored banners.
- Tables should use a subtle header background and hover state.
- Table rows should not introduce bespoke button styles; row actions must still use the shared button system.

## Chips and Status

Rules:
- Status chips are fully rounded.
- Use soft background + strong text rather than saturated solid fills.
- Semantic colors are reserved for actual meaning:
  - green: success/present
  - amber: warning/late
  - red: destructive/error/left early
  - blue: informational/returned
  - gray: neutral/unmatched

## Global Base Layer

Before broad migration, fix the app-wide base CSS:

1. Remove Vite starter defaults from [`src/app.css`](C:/Users/Developer/code/zoom-tracker/src/app.css).
2. Remove `color-scheme: light dark`.
3. Remove the global dark button skin.
4. Remove the centered `#app` layout assumptions that do not fit the product shell.
5. Establish one explicit app font stack, one body background, and one text color baseline.

## Shared Components To Convert First

Convert these before page-by-page cleanup:

1. [`src/components/common/DataTable.svelte`](C:/Users/Developer/code/zoom-tracker/src/components/common/DataTable.svelte)
2. [`src/components/common/SlideOverPanel.svelte`](C:/Users/Developer/code/zoom-tracker/src/components/common/SlideOverPanel.svelte)
3. [`src/components/common/ConfirmDialog.svelte`](C:/Users/Developer/code/zoom-tracker/src/components/common/ConfirmDialog.svelte)
4. [`src/components/common/Toast.svelte`](C:/Users/Developer/code/zoom-tracker/src/components/common/Toast.svelte)
5. [`src/components/mainClient/ClientSecondaryPage.svelte`](C:/Users/Developer/code/zoom-tracker/src/components/mainClient/ClientSecondaryPage.svelte)

Why:
- These components currently carry their own local style decisions.
- If they stay inconsistent, page-level migration will drift again.

## Agent Rules

Future agents should follow these rules when converting screens:

1. No hardcoded hex colors in component styles unless adding a new token.
2. No new button variants without a documented reason.
3. No control-specific radius choices outside the token scale.
4. No font size below dense body for core tables, filters, or form fields.
5. No mixing dark and light field treatments in the same feature.
6. Reuse shared utility classes or tokens before inventing local patterns.
7. If a component must deviate, document the reason in code comments or the guide.

## Recommended Rollout

1. Create a shared token file and shared control classes.
2. Migrate common components.
3. Migrate Main client list/detail surfaces.
4. Migrate Meeting tabs.
5. Do a visual audit for leftovers: old radii, filled green buttons, white-on-white inputs, inconsistent label sizes.

## Comparison Goal

This proposal should be judged on:
- readability at a glance
- consistency across many admin surfaces
- suitability for Chinese-heavy text
- ease of enforcing with multiple coding agents

If selected, the next step should be extracting the Atlas tokens and shared classes into repo-level reusable styles instead of leaving them demo-local.
