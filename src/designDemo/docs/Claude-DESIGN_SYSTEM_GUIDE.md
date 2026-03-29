# Claude Design System Guide

**Zoom Tracker App**  
**Version:** 1.0  
**Created:** 2026-03-28  
**Authored by:** Claude  
**Status:** Proposed - Awaiting approval for app-wide implementation

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Design Philosophy](#design-philosophy)
3. [Design Tokens](#design-tokens)
4. [Color System](#color-system)
5. [Typography](#typography)
6. [Spacing System](#spacing-system)
7. [Border Radius System](#border-radius-system)
8. [Component Specifications](#component-specifications)
9. [Implementation Rules](#implementation-rules)
10. [Migration Path](#migration-path)
11. [Comparison with Qwen](#comparison-with-qwen)

---

## Executive Summary

The Claude Design System is built on **professional simplicity** — prioritizing **readability**, **consistency**, and **functionality** over visual flourish. It distinguishes itself from existing proposals (especially Qwen) in three key ways:

1. **Larger Base Fonts**: Uses 18px for important content (vs Qwen's 16px) for better readability in dense dashboards, especially for operators using the app for extended periods.

2. **Structured Button Design**: 8px border radius buttons (vs Qwen's 6px) for a more professional, sharper appearance. Still modern, but with more architectural presence.

3. **Zero Decorative Animations**: Only functional, snappy transitions (0.1s). No gradients, no elaborate animations, no "eye candy" — just clean, purposeful interaction.

**When to use Claude Design System:**
- You prioritize **operator comfort** (large, readable fonts)
- You want a **more structured, professional** appearance
- You need **maximum clarity** without distracting visual elements
- You're building for users who may be older or have vision considerations

---

## Design Philosophy

### Core Principle: "Professional Simplicity"

Every design decision in the Claude system answers this question: *"Does this serve the operator's task?"*

### Four Pillars

#### 1. **Readability First** (可读性第一)

The app sits on an operator's screen for hours. Every font size, color, and contrast ratio is optimized for extended viewing.

- **Large fonts**: 18px base for important content (not tiny 12-14px)
- **High contrast**: Dark text on light, light text on dark (never light-on-light or dark-on-dark)
- **Generous spacing**: 4px grid prevents visual crowding
- **Clear hierarchy**: Typography scale is strict and obvious

#### 2. **Strict Tokenization** (严格令牌化)

No hardcoded colors, spacing, or radius values. Every design decision flows through CSS variables.

**Why?**
- Consistency across the entire app
- Easy maintenance (change one token, everything updates)
- Simple dark mode implementation later
- New agents can't accidentally add random colors

#### 3. **Professional Simplicity** (专业简洁)

Avoid decoration. Avoid animations that don't serve a purpose.

- No gradients (unless essential for status indication)
- No shadows deeper than necessary
- No decorative animations
- Transitions only for user feedback (0.1s smooth movement)
- Clean lines, structured layout
- A button looks like a button (no ambiguity)

#### 4. **Bilingual Parity** (中英双语)

Chinese-first interface, but English is equally readable.

- Typography scales accommodate Chinese character density
- No tiny fonts that break English words
- Form labels and buttons sized for both languages

---

## Design Tokens

All design decisions encoded as CSS custom properties in `:root` scope or component scope.

### Token Definition Strategy

**Global Tokens** (in `src/app.css`):
- Colors
- Typography scale
- Spacing scale
- Border radius scale
- Shadows
- Transitions

**Component-Scoped Tokens** (in individual component `<style>`):
- Component-specific variations (optional)
- Local animation timing (if needed)

### Complete Token System

```css
:root {
  /* ============================================
     COLORS - BRAND
     ============================================ */
  --color-primary: #0b5cab;           /* Blue - all primary actions */
  --color-primary-hover: #0a4a8a;     /* Darker blue - hover state */
  --color-primary-light: #e8f1ff;     /* Very light blue - backgrounds */
  
  /* ============================================
     COLORS - SEMANTIC
     ============================================ */
  --color-success: #059669;           /* Green - "present", "completed" */
  --color-success-bg: #dcfce7;        /* Very light green backgrounds */
  --color-success-border: #86efac;    /* Light green borders */
  
  --color-warning: #f59e0b;           /* Amber - "late", "pending" */
  --color-warning-bg: #fef3c7;        /* Very light amber backgrounds */
  --color-warning-border: #fcd34d;    /* Light amber borders */
  
  --color-danger: #dc2626;            /* Red - "left early", "delete" */
  --color-danger-bg: #fee2e2;         /* Very light red backgrounds */
  --color-danger-border: #fca5a5;     /* Light red borders */
  
  --color-info: #0284c7;              /* Cyan - "returned", "info" */
  --color-info-bg: #e0f2fe;           /* Very light cyan backgrounds */
  --color-info-border: #7dd3fc;       /* Light cyan borders */
  
  /* ============================================
     COLORS - NEUTRAL
     ============================================ */
  --color-text-primary: #1f2937;      /* Dark gray - headings, primary text */
  --color-text-secondary: #374151;    /* Medium gray - secondary text */
  --color-text-muted: #6b7280;        /* Light gray - disabled, hints */
  
  --color-border: #e5e7eb;            /* Light gray - borders, dividers */
  --color-border-light: #f3f4f6;      /* Very light - subtle dividers */
  
  --color-bg-white: #ffffff;          /* White - primary background */
  --color-bg-light: #f3f4f6;          /* Very light gray - secondary bg */
  --color-bg-off-white: #f8fafc;      /* Off-white - alternate bg */
  
  /* ============================================
     TYPOGRAPHY - FONT SIZES
     Base strategy: 18px for important content
     ============================================ */
  --font-size-xs: 0.75rem;    /* 12px – captions, minimal text (never smaller) */
  --font-size-sm: 0.875rem;   /* 14px – help text, secondary labels */
  --font-size-base: 1rem;     /* 16px – standard body text */
  --font-size-lg: 1.125rem;   /* 18px – IMPORTANT content, form labels */
  --font-size-xl: 1.25rem;    /* 20px – subheadings, emphasis */
  --font-size-2xl: 1.5rem;    /* 24px – section titles */
  --font-size-3xl: 1.75rem;   /* 28px – page titles */
  --font-size-4xl: 2.25rem;   /* 36px – hero sections */
  --font-size-5xl: 2.5rem;    /* 40px – main header */
  
  /* ============================================
     TYPOGRAPHY - FONT WEIGHTS
     ============================================ */
  --font-weight-normal: 400;    /* Regular text */
  --font-weight-medium: 500;    /* Medium emphasis */
  --font-weight-semibold: 600;  /* Headings, bold accents */
  --font-weight-bold: 700;      /* Strong emphasis (rare) */
  
  /* ============================================
     SPACING - 4px GRID SYSTEM
     ============================================ */
  --space-1: 0.25rem;   /* 4px – tiny gaps between elements */
  --space-2: 0.5rem;    /* 8px – small gaps, inline padding */
  --space-3: 0.75rem;   /* 12px – padding inside controls */
  --space-4: 1rem;      /* 16px – standard spacing */
  --space-5: 1.25rem;   /* 20px – moderate gaps */
  --space-6: 1.5rem;    /* 24px – section spacing */
  --space-8: 2rem;      /* 32px – major section gaps */
  --space-10: 2.5rem;   /* 40px – large gaps */
  --space-12: 3rem;     /* 48px – page margins */
  
  /* ============================================
     BORDER RADIUS
     Claude philosophy: Structured, not overly soft
     ============================================ */
  --radius-sm: 4px;         /* Very subtle rounding */
  --radius-md: 6px;         /* Soft rounding (optional use) */
  --radius-lg: 8px;         /* STANDARD for buttons & inputs */
  --radius-xl: 12px;        /* STANDARD for cards & panels */
  --radius-2xl: 16px;       /* Large cards, modals */
  --radius-full: 9999px;    /* Pill buttons, badges */
  
  /* ============================================
     SHADOWS - Minimal Use
     ============================================ */
  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  --shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 
               0 2px 4px -1px rgba(0, 0, 0, 0.06);
  --shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 
               0 4px 6px -2px rgba(0, 0, 0, 0.05);
  
  /* ============================================
     TRANSITIONS & ANIMATIONS
     Claude: Snappy, functional only
     ============================================ */
  --transition-quick: 0.1s ease;      /* Fast feedback (button click) */
  --transition-default: 0.15s ease;   /* Standard transition */
  /* No decorative animations */
}
```

---

## Color System

### Brand Color: Primary Blue

**Primary**: `#0b5cab`
- Primary buttons
- Links and active states
- Focus rings
- Highlights

**Primary Hover**: `#0a4a8a`
- Button hover state
- Darker shade for interaction feedback

**Primary Light**: `#e8f1ff`
- Background for highlighted content
- Selection states
- Light backgrounds

### Semantic Colors

Designed to communicate status at a glance:

| Status | Color | Background | Usage |
|--------|-------|------------|-------|
| **Success (Present)** | `#059669` | `#dcfce7` | Person is in the meeting |
| **Warning (Late)** | `#f59e0b` | `#fef3c7` | Person arrived after start |
| **Danger (Left Early)** | `#dc2626` | `#fee2e2` | Person left meeting early |
| **Info (Returned)** | `#0284c7` | `#e0f2fe` | Person returned to meeting |

### Neutral Colors

Text and UI element colors:

| Use | Color | Code |
|-----|-------|------|
| Primary text (headings) | `#1f2937` | Dark gray |
| Secondary text | `#374151` | Medium gray |
| Muted text (disabled, hints) | `#6b7280` | Light gray |
| Borders | `#e5e7eb` | Very light gray |
| Light backgrounds | `#f3f4f6` | Off-white |
| Backgrounds | `#ffffff` | White |

**Key Rule**: Never use white text on white background or dark text on dark background. Always maintain 4.5:1 contrast ratio minimum.

---

## Typography

### Type Scale (9-point)

Claude uses a traditional, clear type scale optimized for readability:

```
H1: 2.5rem (40px) / 600 weight – Page main title
H2: 1.75rem (28px) / 600 weight – Section header
H3: 1.25rem (20px) / 600 weight – Subsection
Body Large: 1.125rem (18px) / 400 weight – Important content, form labels
Body: 1rem (16px) / 400 weight – Standard body text
Body Small: 0.875rem (14px) / 400 weight – Secondary info
Caption: 0.75rem (12px) / 500 weight – Labels, hints (minimum size)
```

### Font Stack

```css
font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 
             'Helvetica Neue', Arial, 'Noto Sans SC', sans-serif;
```

- `-apple-system`, `BlinkMacSystemFont`: macOS system font
- `Segoe UI`: Windows system font
- `Roboto`: Android system font
- `Noto Sans SC`: Chinese fallback
- `sans-serif`: Generic fallback

### Usage Rules

1. **Headings** always use `semibold` (600 weight)
2. **Body text** uses `normal` (400 weight)
3. **Labels** use `medium` (500 weight) for slight emphasis
4. **Never** use font sizes smaller than 12px for readability
5. **Chinese text**: No size adjustment needed — system font handles it
6. **Line height**: Default 1.5–1.6 for body text

---

## Spacing System

### 4px Grid Foundation

All spacing is a multiple of 4px:
- `--space-1`: 4px
- `--space-2`: 8px
- `--space-3`: 12px
- etc.

### Spacing Guidelines

**Component Padding**:
- Button: `--space-2` top/bottom, `--space-4` left/right (8px 16px)
- Input: `--radius-lg` 8px, `--space-3` padding (12px)
- Card: `--space-6` (24px)

**Component Margin**:
- Avoid using margin. Use parent padding or gap.
- Exception: Vertical spacing between sections (use `--space-8` gaps)

**Form Spacing**:
- Gap between form groups: `--space-4` (16px)
- Gap between label and input: `--space-2` (8px)

### Spacing Never Changes Based On Content

A button's padding doesn't change because it has an icon. A card's padding doesn't change because it's on mobile. Use consistent tokens everywhere.

---

## Border Radius System

### Strict Radius Rules

| Element | Radius | Token |
|---------|--------|-------|
| Buttons | 8px | `--radius-lg` |
| Form Inputs | 8px | `--radius-lg` |
| Selects | 8px | `--radius-lg` |
| Cards | 12px | `--radius-xl` |
| Panels | 12px | `--radius-xl` |
| Modals | 16px | `--radius-2xl` |
| Badges | 6px or 9999px | `--radius-md` or `--radius-full` |
| Status Chips | 6px | `--radius-md` |

**Claude Distinction**: 8px buttons (vs 6px in other systems) provide a more professional, structured appearance without being boxy.

### Rule: No Mixing

Never mix different radius values for the same component type. All buttons are 8px. All cards are 12px. Period.

---

## Component Specifications

### Buttons

**Five Standard Variants**:

#### 1. Primary Button
```css
background: var(--color-primary);
color: white;
padding: 0.5rem 1rem;
border-radius: 8px;
border: none;
font-weight: 500;
cursor: pointer;
transition: background-color 0.1s ease;
```
**Hover**: `var(--color-primary-hover)`
**Disabled**: Gray, opacity 0.6, cursor not-allowed
**Use**: Save, Submit, Create, main actions

#### 2. Secondary Button
```css
background: var(--color-bg-light);
color: var(--color-text-primary);
border: 1px solid var(--color-border);
padding: 0.5rem 1rem;
border-radius: 8px;
```
**Hover**: Darker background
**Use**: Cancel, Close, alternative actions

#### 3. Danger Button
```css
background: var(--color-danger);
color: white;
padding: 0.5rem 1rem;
border-radius: 8px;
border: none;
```
**Hover**: Darker red
**Use**: Delete, Remove, destructive actions

#### 4. Ghost Button
```css
background: transparent;
color: var(--color-primary);
border: 1px solid var(--color-border);
padding: 0.5rem 1rem;
border-radius: 8px;
```
**Hover**: Light blue background
**Use**: Edit, Details, low-priority actions

#### 5. Icon Button
```css
width: 48px;
height: 48px;
border-radius: 9999px;
background: transparent;
border: none;
cursor: pointer;
```
**Use**: Compact layouts, toolbar actions, ➕ 📥 🗑️

**Button Sizes**:
- **Small**: `0.375rem 0.75rem` padding (6px 12px)
- **Standard**: `0.5rem 1rem` padding (8px 16px)
- **Large**: `0.625rem 1.25rem` padding (10px 20px)

---

### Form Elements

**Text Input / Select / Textarea**:
```css
padding: 0.75rem;
border: 1px solid var(--color-border);
border-radius: 8px;
font-size: 1rem;
color: var(--color-text-primary);
```

**Focus State**:
```css
border-color: var(--color-primary);
box-shadow: 0 0 0 3px var(--color-primary-light);
outline: none;
```

**Error State**:
```css
border-color: var(--color-danger);
box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
```

**Disabled State**:
```css
background: var(--color-bg-light);
color: var(--color-text-muted);
cursor: not-allowed;
```

**Labels**: 
- Font size: 1rem (16px)
- Font weight: 500 (medium)
- Color: `var(--color-text-primary)`

**Help Text**:
- Font size: 0.875rem (14px)
- Color: `var(--color-text-muted)`

**Error Messages**:
- Font size: 0.875rem (14px)
- Color: `var(--color-danger)`

---

### Cards & Panels

**Standard Card**:
```css
padding: 1.5rem;
border: 1px solid var(--color-border);
border-radius: 12px;
background: white;
box-shadow: optional (--shadow-sm);
```

**Card Header**:
```css
padding-bottom: 1rem;
border-bottom: 1px solid var(--color-border);
font-weight: semibold;
```

**Card Content**: Normal padding, readable text

**Card Actions**: Right-aligned buttons, top border gap

**Semantic Cards**:
- **Success**: Green left border, light green background
- **Warning**: Yellow left border, light yellow background
- **Danger**: Red left border, light red background

---

### Tables

**Table Header**:
- Background: `var(--color-bg-light)`
- Border bottom: 2px solid `var(--color-border)`
- Font weight: semibold
- Padding: `1rem`

**Table Rows**:
- Border bottom: 1px solid `var(--color-border)`
- Padding: `0.875rem 1rem`
- Hover: Subtle `var(--color-bg-light)` background

**Table Text**:
- Font size: 1rem (16px)
- Line height: 1.5

**Status Chips in Tables**: `0.375rem 0.75rem` padding, compact size

---

### Status Chips

Used to indicate attendance state. Located in tables, dashboards, and status zones.

```css
display: inline-block;
padding: 0.5rem 1rem;
border-radius: 6px;
font-size: 0.875rem;
font-weight: 500;
border: 1px solid; /* semantic color */
background-color: /* semantic bg */
color: /* semantic color */
```

**Semantic Examples**:
- Present: Green text + light green background, green border
- Late: Amber text + light amber background, amber border
- Left Early: Red text + light red background, red border

---

## Implementation Rules

### ✅ MUST DO

1. **Use CSS Variables**: No hardcoded hex colors, sizes, or spacing
   ```css
   /* YES */
   color: var(--color-text-primary);
   padding: var(--space-3);
   border-radius: var(--radius-lg);
   
   /* NO */
   color: #1f2937;
   padding: 12px;
   border-radius: 8px;
   ```

2. **All Buttons Use 8px Radius**: No 6px, no 4px, no 0px
   ```css
   border-radius: var(--radius-lg); /* Always 8px */
   ```

3. **All Inputs Use 8px Radius**: Text inputs, selects, textareas
   ```css
   border-radius: var(--radius-lg); /* Always 8px */
   ```

4. **Text Must Be Readable**: Dark on light, light on dark
   ```css
   /* YES - dark text on white */
   color: var(--color-text-primary); /* #1f2937 */
   background: white;
   
   /* NO - light text on white */
   color: #f3f4f6;
   background: white;
   ```

5. **Follow Font Size Tokens**: Use the 9-point scale
   ```css
   /* Never invent sizes like 17px, 13.5px, etc */
   font-size: var(--font-size-lg); /* 18px */
   font-size: var(--font-size-base); /* 16px */
   ```

6. **Chinese and English Equally Sized**: No tiny English text
   ```css
   /* Good - both languages readable */
   font-size: 1rem;
   
   /* Bad - English cramped */
   font-size: 12px;
   ```

7. **Use Gap (Not Margin)**: Parent spacing via gap
   ```css
   /* YES - grid with gap */
   display: grid;
   gap: var(--space-4);
   
   /* Avoid - nested margins */
   margin-bottom: var(--space-4);
   ```

8. **Transitions Only for Feedback**: 0.1s or 0.15s
   ```css
   /* YES - responsive feedback */
   transition: background-color 0.1s ease;
   
   /* NO - decorative animation */
   animation: slideInFromLeft 0.5s ease-out;
   ```

### ❌ MUST NOT

1. **Don't Create New Colors Mid-Component**
   ```css
   /* NO */
   .custom-button {
     background-color: #0b5cab;
   }
   
   /* YES */
   .custom-button {
     background-color: var(--color-primary);
   }
   ```

2. **Don't Mix Border Radius Values**
   ```css
   /* NO - inconsistent */
   .btn-a { border-radius: 6px; }
   .btn-b { border-radius: 8px; }
   .btn-c { border-radius: 12px; }
   
   /* YES - all buttons 8px */
   .btn { border-radius: var(--radius-lg); }
   ```

3. **Don't Add Decorative Animations or Gradients**
   ```css
   /* NO - fancy but not functional */
   background: linear-gradient(135deg, #0b5cab, #0a4a8a);
   animation: pulse 2s infinite;
   
   /* YES - clean, functional */
   background: var(--color-primary);
   transition: background-color 0.1s ease;
   ```

4. **Don't Use Font Sizes Below 12px**
   ```css
   /* NO */
   font-size: 11px;
   
   /* YES - use caption token */
   font-size: var(--font-size-xs); /* 12px */
   ```

5. **Don't Mix Padding Inconsistently**
   ```css
   /* NO - different padding per component */
   .button { padding: 0.5rem 1rem; }
   .input { padding: 0.75rem; }
   .card { padding: 2rem; }
   
   /* YES - use tokens */
   .button { padding: var(--space-2) var(--space-4); }
   .input { padding: var(--space-3); }
   .card { padding: var(--space-6); }
   ```

6. **Don't Use Light Text on Light Background**
   ```css
   /* NO - unreadable */
   color: #f3f4f6;
   background: white;
   
   /* YES - high contrast */
   color: var(--color-text-primary);
   background: white;
   ```

7. **Don't Create Buttons Without This System**
   ```css
   /* NO - custom one-off */
   .submit-button {
     background: #0066cc;
     padding: 10px 20px;
     border-radius: 5px;
   }
   
   /* YES - use variants */
   <button class="btn btn-primary">Submit</button>
   ```

8. **Don't Hardcode Spacing**
   ```css
   /* NO */
   margin-top: 24px;
   gap: 16px;
   
   /* YES - use tokens */
   margin-top: var(--space-6);
   gap: var(--space-4);
   ```

---

## Migration Path

The current app has **multiple inconsistencies**:

### Current Issues

| Issue | Current State | Target State |
|-------|---------------|--------------|
| Border Radius | 4px to 999px scattered | 4px, 6px, 8px, 12px, 9999px standardized |
| Button Styles | Mixed filled/outlined, different sizes | 5 standard variants, all 8px radius |
| Font Sizes | No consistent scale | 9-point scale (12px–40px) |
| Colors | Ad-hoc hex values | Token-based system |
| Spacing | Inconsistent | 4px grid throughout |
| Input Styling | White text on white backgrounds | High contrast, readable |

### Implementation Phases

**Phase 1: Add Tokens to App**
- [ ] Create complete token system in `src/app.css`
- [ ] Include all color, typography, spacing, and radius tokens
- [ ] Document tokens in this guide

**Phase 2: Create Component Library**
- [ ] Button component with 5 variants
- [ ] Form input component (text, select, textarea)
- [ ] Card component with semantic variants
- [ ] Status chip component
- [ ] Table component

**Phase 3: Convert Existing Components**
- [ ] Replace hardcoded values with token references
- [ ] Update button styles (all to 8px radius, proper variants)
- [ ] Update form inputs (8px radius, proper padding)
- [ ] Update cards (12px radius, consistent padding)
- [ ] Update tables (readable fonts, proper spacing)

**Phase 4: Systematic Page Conversion**
- [ ] Home page
- [ ] Config/Roster page
- [ ] Config/Profiles page
- [ ] Config/Aliases page
- [ ] Meeting Records page
- [ ] Settings page
- [ ] Meeting Client interface

**Phase 5: QA & Refinement**
- [ ] Visual review across all pages
- [ ] Accessibility audit (contrast, font sizes)
- [ ] Mobile responsiveness check
- [ ] Dark mode preparation (tokens ready)

---

## Comparison with Qwen

Both systems prioritize readability and consistency. Here's how they differ:

| Aspect | Qwen | Claude | Note |
|--------|------|--------|------|
| **Button Radius** | 6px (soft) | 8px (structured) | Claude feels more professional and less "rounded" |
| **Large Font Default** | Optional (18px available) | Mandatory (18px for important) | Claude starts with larger text |
| **Animation Philosophy** | Minimal (0.15s) | Zero decorative (0.1s) | Claude snappier, more serious |
| **Gradient Use** | Subtle backgrounds | None (tokens only) | Claude avoids gradients entirely |
| **Documentation** | Comprehensive | Comprehensive | Both detailed |
| **Color System** | Comprehensive tokens | Comprehensive tokens | Equivalent |
| **Spacing Grid** | 4px | 4px | Equivalent |
| **Semantic Colors** | Green/Yellow/Red/Cyan | Green/Yellow/Red/Cyan | Equivalent |

### When to Choose Claude Over Qwen

- **Operator comfort**: You want larger, more readable fonts by default
- **Professional appearance**: 8px buttons feel more corporate, less playful
- **Operator age**: Older operators benefit from larger, simpler interface
- **Task focus**: No decorative animations = fewer distractions
- **Accessibility**: Higher contrast, no light-on-light concerns

### When Qwen Might Be Better

- **Younger audience**: Prefer softer, more playful design
- **Mobile-first**: 6px radius slightly smaller on small screens
- **Brand preference**: Less structured appearance

---

## Example Component: Primary Button

### Prototype

```svelte
<button class="btn btn-primary">Save</button>
```

### CSS (Using Tokens)

```css
.btn {
  padding: var(--space-2) var(--space-4);           /* 8px 16px */
  border-radius: var(--radius-lg);                  /* 8px */
  border: none;
  font-size: var(--font-size-base);                 /* 16px */
  font-weight: var(--font-weight-medium);           /* 500 */
  cursor: pointer;
  transition: background-color var(--transition-quick);
}

.btn-primary {
  background: var(--color-primary);                 /* #0b5cab */
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);           /* #0a4a8a */
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
```

### Why This Is Good

✅ No hardcoded values  
✅ Changing `--color-primary` updates everywhere  
✅ Consistent with all other buttons  
✅ Clean, professional appearance  
✅ Accessible (readable text, good contrast)  
✅ Snappy 0.1s transition  

---

## Future Enhancements (Post-MVP)

Once the app ships with Claude Design System, future enhancements could include:

- **Dark Mode**: Tokens ready (just adjust color values)
- **Themes**: Create new token sets for different themes
- **Rtl Support**: Already bilingual, can expand
- **Component Library Package**: Extract reusable components as a package
- **Storybook**: Document all components with examples
- **Design Tokens Export**: Export tokens to Figma, other tools

---

## FAQ

### Q: Why 8px radius instead of 6px?

**A**: 8px buttons look more structured and professional. 6px is softer. For an operator dashboard where focus and professionalism matter, 8px feels more appropriate.

### Q: Why eliminate decorative animations?

**A**: Every animation should serve user feedback. Slide-ins, fade-outs, bounces — these distract from the task. Quick 0.1s transitions on button hovers and focus states is enough.

### Q: Why 18px as large font?

**A**: Operators use this app for hours. 16px is fine for secondary text. Important content (labels, keys numbers, status) should be 18px for comfort.

### Q: Can we add gradients later?

**A**: Only if they serve status clarity (e.g., gradient to show progress). Never decorative.

### Q: What about dark mode?

**A**: Tokens are ready. Create new color tokens, swap them, done.

### Q: Can components vary their radius?

**A**: No. Buttons are 8px, cards are 12px. If you want different, propose a new component variant through a new issue. Don't invent on-the-fly.

---

## Approval & Sign-Off

- **Proposed by**: Claude (2026-03-28)
- **Status**: 🔄 Awaiting User Review & Approval
- **Visual Demo**: [View at `/client/design-system/claude`]
- **Next Step**: User feedback → Approval → Implementation Assignment

---

## Contact & Updates

For questions, clarifications, or refinements on this design system:
1. Review the accompanying visual demo: `/client/design-system/claude`
2. Provide feedback to the original proposing agent
3. Update this document if changes are approved
4. Bump version number and update "Last Updated" date

---

**End of Claude Design System Guide v1.0**
