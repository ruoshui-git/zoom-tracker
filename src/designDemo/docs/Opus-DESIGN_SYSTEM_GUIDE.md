# Opus Design System Guide — "Calm Authority"
**Author:** Claude Opus  
**Version:** 1.0  
**Created:** 2026-03-29  

---

## Philosophy

The Opus design system is built on four pillars:

1. **Large type, confident layout** — 18px body text, generous heading hierarchy. Chinese content gets extra line-height (1.7) for comfortable reading.
2. **Restrained palette** — Deep navy primary (`#1e3a5f`) with warm-tinted neutrals. Semantic colors only appear when they carry meaning.
3. **Room to breathe** — Generous padding and whitespace. Soft shadows (`rgba(26,26,46,…)`) create depth without hard borders.
4. **Unified radius** — 10px for interactive controls, 14px for containers, 9999px for pills/badges. Consistent everywhere.

### What This Is NOT
- Not fancy. No gradients on buttons, no decorative animations, no background patterns.
- Not cold. The neutral palette is slightly warm (blue-purple tint: `#1a1a2e`, `#3d3d56`) rather than pure gray.
- Not cramped. Minimum 14px padding on cells, 20px on form fields, 24px on sections.

---

## Design Tokens (CSS Custom Properties)

All values should use these tokens. **No hardcoded colors or sizes** in component styles.

```css
/* === Colors === */
--opus-primary: #1e3a5f;          /* Primary buttons, links, focus rings, active states */
--opus-primary-hover: #274b78;     /* Primary hover */
--opus-primary-tint: #e8eef6;      /* Selected rows, active tab backgrounds, chip selected */
--opus-primary-wash: #f4f7fb;      /* Subtle hover backgrounds (table rows, ghost buttons) */

--opus-success: #15803d;           /* Present, add, success actions */
--opus-success-bg: #ecfdf5;        /* Success backgrounds */
--opus-success-border: #86efac;    /* Success borders */
--opus-warning: #b45309;           /* Late, warning, caution */
--opus-warning-bg: #fffbeb;
--opus-warning-border: #fcd34d;
--opus-danger: #b91c1c;            /* Delete, error, left early */
--opus-danger-bg: #fef2f2;
--opus-danger-border: #fca5a5;
--opus-info: #0369a1;              /* Info, returned */
--opus-info-bg: #ecfeff;
--opus-info-border: #67e8f9;

/* === Neutrals (warm-tinted) === */
--opus-text: #1a1a2e;              /* Primary body text */
--opus-text-secondary: #3d3d56;    /* Secondary text, labels with weight */
--opus-text-muted: #6b7194;        /* Placeholders, metadata, captions */
--opus-border: #e2e4ec;            /* All borders, dividers */
--opus-surface: #f5f5f9;           /* Table headers, sidebar bg, disabled input bg */
--opus-bg: #ffffff;                /* Page background */

/* === Radius === */
--opus-radius-sm: 6px;             /* Small elements (code snippets, tight badges) */
--opus-radius: 10px;               /* Buttons, inputs, cards, chips, toasts */
--opus-radius-lg: 14px;            /* Panels, dialogs, table wrappers */
--opus-radius-pill: 9999px;        /* Status badges, pill buttons, filter chips */

/* === Shadows === */
--opus-shadow-sm: 0 1px 3px rgba(26, 26, 46, 0.06);     /* Table wrapper, info cards */
--opus-shadow-md: 0 4px 12px rgba(26, 26, 46, 0.08);     /* Toast, Export tray items */
--opus-shadow-lg: 0 12px 32px rgba(26, 26, 46, 0.12);    /* Dialogs, panels, overlays */

/* === Typography === */
--opus-font-body: 18px;            /* Descriptions, instruction text */
--opus-font-body-sm: 16px;         /* Table cells, secondary text, form inputs */
--opus-font-caption: 13px;         /* Metadata labels, token names */

/* === Transition === */
--opus-transition: 0.15s ease;     /* All hover/focus transitions. No decorative ones. */
```

---

## Typography Scale

| Role | Size | Weight | Line-height | Usage |
|------|------|--------|-------------|-------|
| H1 | 36px | 700 | 1.2 | Page titles |
| H2 | 26px | 600 | 1.3 | Section headings |
| H3 | 20px | 600 | 1.4 | Subsection headings, panel titles |
| Body | 18px | 400 | 1.7 | Main content, descriptions |
| Body Small | 16px | 400 | 1.6 | Table cells, form inputs, secondary info |
| Caption | 13px | 500 | 1.4 | Metadata, labels, column headers |

**Font family:** `Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`

### Column Headers (Table `<th>`)
- Font-size: 14px
- Font-weight: 600
- Text-transform: uppercase
- Letter-spacing: 0.3px
- Color: `--opus-text-secondary`

---

## Buttons

### Variants

| Variant | Background | Text | Border | Use Case |
|---------|-----------|------|--------|----------|
| **Primary** | `--opus-primary` | white | transparent | Main action per section (save, confirm, sync) |
| **Secondary** | white | `--opus-text-secondary` | `--opus-border` | Cancel, back, neutral actions |
| **Danger** | `--opus-danger` | white | transparent | Delete, destructive actions |
| **Danger Outline** | white | `--opus-danger` | `--opus-danger` | Less emphasis destructive (e.g. in toolbar) |
| **Success** | `--opus-success` | white | transparent | Add new items |
| **Success Outline** | white | `--opus-success` | `--opus-success` | Export, positive secondary |
| **Ghost** | transparent | `--opus-primary` | transparent | Tertiary actions (more options, links) |
| **Icon** | `--opus-surface` | `--opus-text-secondary` | `--opus-border` | Close, menu, refresh. Always circular. |

### Sizes

| Size | Font | Padding |
|------|------|---------|
| Small (`.btn-sm`) | 14px | 7px 14px |
| Default | 16px | 10px 20px |
| Large (`.btn-lg`) | 18px | 14px 28px |

### Rules
- **Border-radius:** 10px for all buttons (except icon buttons which are circular).
- **Border-width:** 1.5px for all outline/secondary buttons.
- **Disabled state:** `opacity: 0.45`, `cursor: not-allowed`, `pointer-events: none`.
- **Focus-visible:** `outline: 2px solid var(--opus-primary); outline-offset: 2px`.
- **One primary button rule:** Aim for at most one filled primary button per visible section.

---

## Form Elements

### Inputs, Selects, Textareas
- Font-size: `--opus-font-body-sm` (16px)
- Padding: 10px 14px
- Border: 1.5px solid `--opus-border`
- Border-radius: `--opus-radius` (10px)
- Focus: border `--opus-primary`, box-shadow `0 0 0 3px rgba(30, 58, 95, 0.12)`
- Disabled: bg `--opus-surface`, color `--opus-text-muted`

### Labels
- Font-size: 15px
- Font-weight: 600
- Color: `--opus-text-secondary`

### Error State
- Input border: `--opus-danger`
- Input background: `--opus-danger-bg`
- Error text: 14px, weight 500, color `--opus-danger`

### Error Summary Box
- Background: `--opus-danger-bg`
- Border: 1px solid `--opus-danger-border`
- Radius: `--opus-radius` (10px)
- Padding: 16px 20px

### Checkboxes
- Size: 20px × 20px
- `accent-color: var(--opus-primary)`
- Label gap: 10px

### Boolean Display (in tables)
- Use 12px circular dots: green for true (`--opus-success`), border-color for false (`--opus-border`).

---

## Status Badges

All badges use pill shape (`border-radius: 9999px`), 1px border, 14px font-size, weight 600.

| Status | Text Color | Background | Border |
|--------|-----------|------------|--------|
| Success/Present | `--opus-success` | `--opus-success-bg` | `--opus-success-border` |
| Warning/Late | `--opus-warning` | `--opus-warning-bg` | `--opus-warning-border` |
| Danger/Left Early | `--opus-danger` | `--opus-danger-bg` | `--opus-danger-border` |
| Neutral/Missing | `--opus-text-secondary` | `--opus-surface` | `--opus-border` |
| Info/Returned | `--opus-info` | `--opus-info-bg` | `--opus-info-border` |

---

## Action Pills (Import Preview)

Smaller than badges. Font: 13px weight 600, pill shape, no border.

| Action | Color | Background |
|--------|-------|------------|
| Add | `--opus-success` | `--opus-success-bg` |
| Update | `--opus-primary` | `--opus-primary-tint` |
| Delete | `--opus-warning` | `--opus-warning-bg` |
| Reject | `--opus-danger` | `--opus-danger-bg` |
| Skip | `--opus-text-muted` | `--opus-surface` |

---

## Filter Chips

- Pill shape, 15px font, weight 500
- Default: border `--opus-border`, bg white, color `--opus-text-secondary`
- Hover: border `--opus-primary`, color `--opus-primary`
- Active: bg `--opus-primary-tint`, border `--opus-primary`, color `--opus-primary`, weight 600

---

## Tabs

- Bottom-border navigation style (no background tabs).
- Inactive: color `--opus-text-muted`, weight 500
- Active: color `--opus-primary`, weight 600, 2px bottom border `--opus-primary`
- Hover: color `--opus-text-secondary`
- Font: `--opus-font-body-sm` (16px)
- Padding: 12px 24px

---

## Data Tables

### Wrapper
- Border: 1px solid `--opus-border`
- Border-radius: `--opus-radius-lg` (14px)
- Shadow: `--opus-shadow-sm`
- Overflow: hidden

### Header (`<thead>`)
- Background: `--opus-surface`
- Font: 14px, weight 600, uppercase, 0.3px letter-spacing
- Color: `--opus-text-secondary`

### Cells
- Padding: 14px 16px
- Border-bottom: 1px solid `--opus-border`
- Font: `--opus-font-body-sm` (16px)

### Row States
- Hover: `--opus-primary-wash` background
- Selected: `--opus-primary-tint` background

### Toolbar
- Flex row with search on left, action buttons on right
- Search input: max-width 320px

---

## Cards

### Summary Cards
- Padding: 20px
- Radius: `--opus-radius-lg` (14px)
- Grid: `repeat(auto-fit, minmax(150px, 1fr))`
- Value: 36px, weight 700 (uses semantic color)
- Label: 15px, weight 500, `--opus-text-secondary`

### Info Cards
- Padding: 20px
- Radius: `--opus-radius-lg` (14px)
- Border: 1px solid `--opus-border`
- Shadow: `--opus-shadow-sm`
- Title: 14px uppercase, `--opus-text-muted`

---

## Toast Notifications

- Border-left: 4px solid (semantic color)
- Radius: `--opus-radius` (10px)
- Shadow: `--opus-shadow-md`
- Icon: 28px circle with white icon on semantic color background
- Title: 16px weight bold
- Message: 15px, `--opus-text-secondary`

---

## Dialogs

- Background overlay: `rgba(0, 0, 0, 0.5)`
- Card: max-width 420px, padding 28px
- Radius: `--opus-radius-lg` (14px)
- Shadow: `--opus-shadow-lg`
- Action buttons right-aligned, 12px gap

---

## Slide-Over Panels

- Header: bg `--opus-surface`, 16px 20px padding, bottom border
- Title: 18px weight 600
- Close: circular icon button (32px)
- Body: 20px padding, 16px gap between fields
- Footer: right-aligned buttons, 12px gap, top border

---

## Bulk Action Bar

- Background: `--opus-primary-tint`
- Border: 1px solid `--opus-primary`
- Radius: `--opus-radius` (10px)
- Selection count: 15px weight 600 `--opus-primary`
- Right side: action buttons

---

## Spacing

Based on a 4px grid:

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Tight gaps (icon-text) |
| sm | 8px | Button groups, badge row gap |
| md | 12px | Chip gap, card padding inner |
| base | 16px | Form field gap, table cell padding |
| lg | 20px | Panel padding, info card padding |
| xl | 24px | Section heading margin, type row padding |
| 2xl | 32px | Hero padding, large section margin |
| 3xl | 48px | Section bottom margin |

---

## Migration Checklist

When converting a component to Opus, verify:

- [ ] All colors reference `--opus-*` tokens (no hex literals)
- [ ] Button radius is 10px (from `--opus-radius`)
- [ ] Input/select use 16px font, 10px 14px padding, 1.5px border
- [ ] Focus ring is `0 0 0 3px rgba(30, 58, 95, 0.12)` plus `--opus-primary` border
- [ ] Table wrapper has 14px radius, `--opus-shadow-sm`, hidden overflow
- [ ] Table headers are 14px uppercase, `--opus-text-secondary`
- [ ] Status badges are pill-shaped with correct semantic coloring per table above
- [ ] Body text is 18px or 16px (never smaller except captions at 13px)
- [ ] No decorative animations (only 0.15s transitions on hover/focus)
- [ ] Disabled buttons are `opacity: 0.45`
- [ ] All borders use `--opus-border` (no arbitrary gray values)
- [ ] Shadows use one of the three `--opus-shadow-*` tokens
- [ ] Boolean values in tables display as colored dots (not checkboxes)
- [ ] Error states use `--opus-danger` border, `--opus-danger-bg` background
