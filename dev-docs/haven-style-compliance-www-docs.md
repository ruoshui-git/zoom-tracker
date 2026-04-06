# Haven Style Compliance Across www and docs

## Summary

Yes, partial Haven style compliance is practical now for both www and docs without forking major framework internals.

Recommended approach:

- Align tokens, typography, spacing, and interaction states first.
- Keep Starlight structure intact in docs and override theme variables carefully.
- Defer deep component skinning where Starlight internals would increase maintenance cost.

## Current State

- Root app uses Haven tokens from src/app.css and shared component patterns.
- www uses custom Astro global CSS and can be mapped to Haven with low risk.
- docs uses Starlight defaults and needs an override layer, not a full rewrite.

## What Can Be Aligned Quickly

1. Color token mapping:

- Map surface/background/text/accent values to Haven palette.
- Standardize border/shadow/radius values to Haven scales.

2. Typography:

- Align heading/body/caption sizing and weights with Haven.
- Keep CJK-capable fallback stack aligned to app defaults.

3. Link and button states:

- Apply consistent hover/focus/active semantics with Haven token colors.
- Keep accessibility contrast and focus rings intact.

4. Content block spacing:

- Standardize section/card/list spacing cadence for visual continuity.

## Constraints and Risks

1. Starlight internals in docs:

- Sidebar, code block, and markdown-rendered element styles are theme-driven.
- Aggressive overrides risk regressions during Starlight upgrades.

2. Dark mode behavior:

- If docs dark mode remains enabled, Haven mapping needs a dedicated dark token set.
- Avoid single-palette overrides that reduce readability.

3. Branding drift:

- www currently has visual flavor that may shift if tokens are swapped all at once.
- Roll out in phases and review key marketing pages before full adoption.

## Rollout Plan

### Phase 1 (Low Risk)

- Keep layout unchanged.
- Align www tokens/typography/link/button states to Haven.
- Validate desktop/mobile rendering and contrast.

### Phase 2 (Medium Risk)

- Add docs override stylesheet via Starlight customCSS.
- Start with variable mapping only, then refine markdown element styling.
- Validate code blocks, tables, admonitions, and sidebar active states.

### Phase 3 (Optional)

- Decide whether to harmonize decorative effects/background treatments across all sites.
- Keep design intent but avoid forcing docs to mirror app chrome exactly.

## Acceptance Checklist

- External links and CTA styles are consistent and accessible.
- Headings/body text are visually coherent across app/www/docs.
- Docs markdown readability remains strong in all major page types.
- No framework-level hacks needed to maintain styling.

## Recommendation

Proceed with phased compliance:

- Implement Phase 1 immediately.
- Implement Phase 2 only through supported Starlight override points.
- Keep a small, documented variance budget for docs-specific structures.
