# Mimo Design System Guide

**Zoom Tracker App**  
**Version:** 1.0  
**Created:** 2026-03-28  
**Authored by:** Mimo  
**Status:** Proposed

---

## Overview

The Mimo Design System establishes a consistent, professional, and readable visual style for the Zoom Tracker application. It features an **orange primary color theme** and **larger fonts** for improved readability.

### Key Differentiators from Other Proposals

1. **Orange Theme**: Warm, friendly primary color instead of blue
2. **Larger Fonts**: Base font size of 18px (vs 16px in Qwen, 14px in Trinity)
3. **Softer Border Radius**: 10px standard (vs 6-8px in other proposals)
4. **Warm Neutral Palette**: Uses stone colors for a warmer feel

---

## Design Principles

### 1. 🎯 Large Fonts First
All text must be clear and readable. Minimum font size is 14px (0.875rem). Base body text is 18px (1.125rem).

### 2. 🍊 Warm Orange
Primary color uses warm orange (#ea580c) for a friendly, approachable feel.

### 3. ✨ Clean & Professional
No flashy animations. Only subtle transitions (0.15s) for state changes.

### 4. 📏 Strong Consistency
All components use the same design tokens. No hardcoded values.

---

## Design Tokens

All design tokens are defined as CSS custom properties. **Components must use these tokens, not hardcoded values.**

```css
:root {
  /* Colors - Brand (Orange Theme) */
  --color-primary: #ea580c;
  --color-primary-hover: #c2410c;
  --color-primary-light: #fff7ed;
  
  /* Colors - Semantic */
  --color-success: #059669;
  --color-success-bg: #dcfce7;
  --color-success-border: #86efac;
  --color-warning: #d97706;
  --color-warning-bg: #fef3c7;
  --color-warning-border: #fcd34d;
  --color-danger: #dc2626;
  --color-danger-bg: #fee2e2;
  --color-danger-border: #fca5a5;
  --color-info: #0284c7;
  --color-info-bg: #e0f2fe;
  --color-info-border: #7dd3fc;
  
  /* Colors - Neutral (Warm stone palette) */
  --color-text-primary: #1c1917;
  --color-text-secondary: #44403c;
  --color-text-muted: #78716c;
  --color-border: #e7e5e4;
  --color-border-light: #f5f5f4;
  --color-bg-white: #ffffff;
  --color-bg-off-white: #fafaf9;
  --color-bg-light: #f5f5f4;
  
  /* Typography - LARGER than other proposals */
  --font-size-xs: 0.875rem;   /* 14px */
  --font-size-sm: 1rem;       /* 16px */
  --font-size-base: 1.125rem; /* 18px */
  --font-size-lg: 1.25rem;    /* 20px */
  --font-size-xl: 1.5rem;     /* 24px */
  --font-size-2xl: 2rem;      /* 32px */
  --font-size-3xl: 2.75rem;   /* 44px */
  
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;
  
  /* Spacing */
  --space-1: 0.25rem;  /* 4px */
  --space-2: 0.5rem;   /* 8px */
  --space-3: 0.75rem;  /* 12px */
  --space-4: 1rem;     /* 16px */
  --space-5: 1.25rem;  /* 20px */
  --space-6: 1.5rem;   /* 24px */
  --space-8: 2rem;     /* 32px */
  --space-10: 2.5rem;  /* 40px */
  --space-12: 3rem;    /* 48px */
  
  /* Border Radius - Softer than 8px */
  --radius-sm: 6px;
  --radius-md: 10px;    /* Standard */
  --radius-lg: 14px;
  --radius-xl: 18px;
  --radius-full: 9999px;
  
  /* Shadows */
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
}
```

---

## Colors

### Brand Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-primary` | `#ea580c` | Primary buttons, links, active states |
| `--color-primary-hover` | `#c2410c` | Hover state |
| `--color-primary-light` | `#fff7ed` | Light backgrounds, selection |

### Semantic Colors

| Category | Token | Value | Usage |
|----------|-------|-------|-------|
| Success | `--color-success` | `#059669` | Success states, "present" |
| Warning | `--color-warning` | `#d97706` | Warnings, "late" |
| Danger | `--color-danger` | `#dc2626` | Errors, "left early", delete |
| Info | `--color-info` | `#0284c7` | Info alerts, "returned" |

### Neutral Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-text-primary` | `#1c1917` | Headings, primary text |
| `--color-text-secondary` | `#44403c` | Body text |
| `--color-text-muted` | `#78716c` | Captions, disabled text |
| `--color-border` | `#e7e5e4` | Standard borders |
| `--color-bg-white` | `#ffffff` | Card backgrounds |
| `--color-bg-off-white` | `#fafaf9` | Section backgrounds |

---

## Typography

### Font Family

```css
font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 
             'Helvetica Neue', Arial, 'Noto Sans SC', sans-serif;
```

### Font Sizes (LARGER than other proposals)

| Token | Size | Pixels | Usage |
|-------|------|--------|-------|
| `--font-size-3xl` | 2.75rem | 44px | Page main titles (H1) |
| `--font-size-2xl` | 2rem | 32px | Section titles (H2) |
| `--font-size-xl` | 1.5rem | 24px | Subsection titles (H3) |
| `--font-size-lg` | 1.25rem | 20px | Important content |
| `--font-size-base` | 1.125rem | 18px | **Standard body text** |
| `--font-size-sm` | 1rem | 16px | Secondary text, buttons |
| `--font-size-xs` | 0.875rem | 14px | **Minimum size** - captions, badges |

### Font Weights

| Token | Weight | Usage |
|-------|--------|-------|
| `--font-weight-normal` | 400 | Body text |
| `--font-weight-medium` | 500 | Buttons, labels |
| `--font-weight-semibold` | 600 | Headings |
| `--font-weight-bold` | 700 | Page titles |

---

## Spacing

### Spacing Scale

| Token | Value | Pixels | Usage |
|-------|-------|--------|-------|
| `--space-1` | 0.25rem | 4px | Tight spacing |
| `--space-2` | 0.5rem | 8px | Component internal |
| `--space-3` | 0.75rem | 12px | Form field spacing |
| `--space-4` | 1rem | 16px | Standard padding |
| `--space-5` | 1.25rem | 20px | Card padding |
| `--space-6` | 1.5rem | 24px | Section spacing |
| `--space-8` | 2rem | 32px | Large gaps |
| `--space-12` | 3rem | 48px | Major sections |

---

## Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `--radius-sm` | 6px | Small inputs |
| `--radius-md` | 10px | **Standard** - buttons, inputs |
| `--radius-lg` | 14px | Cards, panels |
| `--radius-xl` | 18px | Large containers |
| `--radius-full` | 9999px | Pills, chips, badges |

---

## Components

### Buttons

#### Base Styles

```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  font-size: var(--font-size-base);  /* 18px */
  font-weight: var(--font-weight-medium);
  font-family: inherit;
  line-height: 1.5;
  border: 1px solid transparent;
  border-radius: var(--radius-md);  /* 10px */
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
```

#### Variants

```css
/* Primary - Orange */
.btn-primary {
  background: var(--color-primary);
  color: #ffffff;
  border-color: var(--color-primary);
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

/* Secondary */
.btn-secondary {
  background: var(--color-bg-white);
  color: var(--color-text-primary);
  border-color: var(--color-border);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-bg-light);
  border-color: var(--color-text-muted);
}

/* Danger */
.btn-danger {
  background: var(--color-danger);
  color: #ffffff;
  border-color: var(--color-danger);
}

/* Ghost */
.btn-ghost {
  background: transparent;
  color: var(--color-text-secondary);
  border-color: transparent;
}

.btn-ghost:hover:not(:disabled) {
  background: var(--color-bg-light);
}
```

#### Sizes

```css
.btn-small {
  padding: var(--space-1) var(--space-3);
  font-size: var(--font-size-sm);  /* 16px */
}

.btn-large {
  padding: var(--space-3) var(--space-6);
  font-size: var(--font-size-lg);  /* 20px */
}
```

---

### Form Elements

#### Input Fields

```css
.form-input,
.form-select,
.form-textarea {
  padding: var(--space-3) var(--space-4);
  font-size: var(--font-size-base);  /* 18px */
  font-family: inherit;
  color: var(--color-text-primary);
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);  /* 10px */
  transition: all 0.15s ease;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-light);
}
```

#### Form Labels

```css
.form-label {
  font-size: var(--font-size-base);  /* 18px */
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
}
```

---

### Status Chips

```css
.status-chip {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-3);
  font-size: var(--font-size-sm);  /* 16px */
  font-weight: var(--font-weight-medium);
  border-radius: var(--radius-full);
  border: 1px solid;
  white-space: nowrap;
}
```

---

### Tables

```css
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-base);  /* 18px */
}

.data-table th,
.data-table td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.data-table th {
  background: var(--color-bg-off-white);
  font-weight: var(--font-weight-semibold);
}
```

---

### Cards

```css
.card {
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);  /* 14px */
  overflow: hidden;
}

.card-header {
  padding: var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--color-border);
}

.card-header h3 {
  font-size: var(--font-size-lg);  /* 20px */
}

.card-content {
  padding: var(--space-5);
}
```

---

### Toast Notifications

```css
.toast {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-white);
  border-radius: var(--radius-md);  /* 10px */
  box-shadow: var(--shadow-md);
  border-left: 4px solid;
}

.toast-message {
  font-size: var(--font-size-base);  /* 18px */
}
```

---

## Migration Guide

### From Current Inconsistent Styles

**Replace hardcoded colors:**
- `#0b5cab` → `var(--color-primary)` (but note: primary is now orange `#ea580c`)
- `#059669` → `var(--color-success)`
- `#dc2626` → `var(--color-danger)`
- `#f59e0b` → `var(--color-warning)`

**Replace hardcoded spacing:**
- `8px` → `var(--space-2)`
- `16px` → `var(--space-4)`
- `24px` → `var(--space-6)`

**Replace hardcoded border-radius:**
- `6px` → `var(--radius-sm)`
- `8px` → `var(--radius-md)` (but note: md is now 10px)
- `12px` → `var(--radius-lg)` (but note: lg is now 14px)

**Update font sizes:**
- `0.875rem` → `var(--font-size-sm)` (but note: sm is now 1rem)
- `1rem` → `var(--font-size-base)` (but note: base is now 1.125rem)

---

## Implementation Checklist

When converting components to Mimo Design System:

- [ ] Replace all hardcoded hex colors with CSS custom properties
- [ ] Replace all hardcoded pixel/rem values with spacing tokens
- [ ] Update font sizes to use the typography scale
- [ ] Update border-radius to use the radius scale
- [ ] Ensure buttons use `.btn` base class
- [ ] Ensure form inputs use `.form-input` class
- [ ] Test with Chinese and English text
- [ ] Verify disabled states are styled correctly
- [ ] Verify hover/focus states work properly

---

## Demo

View the complete component showcase at:
- **URL**: `/client/design-system/mimo`
- **File**: `src/designDemo/pages/MimoDesignDemo.svelte`

---

**Questions?** Refer to the demo page for visual examples of all components.