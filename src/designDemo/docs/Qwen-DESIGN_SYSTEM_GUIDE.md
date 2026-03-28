# Qwen Design System Guide

**Zoom Tracker App**  
**Version:** 2.0  
**Last Updated:** 2026-03-28  
**Authored by:** Qwen  
**Status:** Active - All new components must follow this guide

---

## Table of Contents

1. [Design Principles](#design-principles)
2. [Design Tokens](#design-tokens)
3. [Colors](#colors)
4. [Typography](#typography)
5. [Spacing](#spacing)
6. [Border Radius](#border-radius)
7. [Shadows](#shadows)
8. [Buttons](#buttons)
9. [Form Elements](#form-elements)
10. [Status Chips & Badges](#status-chips--badges)
11. [Tables](#tables)
12. [Cards & Panels](#cards--panels)
13. [Notifications](#notifications)
14. [Implementation Checklist](#implementation-checklist)

---

## Design Principles

### 1. Consistency (一致性)
All components must use unified spacing, border radius, and color systems. No ad-hoc values.

**✅ DO:**
- Use CSS custom properties (design tokens) for all colors, spacing, and sizes
- Follow the established component patterns
- Keep similar components visually related

**❌ DON'T:**
- Use hardcoded hex colors or pixel values
- Create new button styles without adding to the system
- Mix different border radius values arbitrarily

### 2. Clarity (清晰可读)
Large fonts and high contrast ensure information is easily readable.

**Font Size Minimums:**
- Body text: `1rem` (16px)
- Secondary text: `0.875rem` (14px)
- Captions/labels: `0.75rem` (12px)
- Never go below `0.75rem`

**Contrast Requirements:**
- Text on background: WCAG AA minimum (4.5:1 for normal text)
- Interactive elements: Clear visual distinction from non-interactive

### 3. Professional Simplicity (专业简洁)
Avoid over-decoration. Focus on functionality and professionalism.

**✅ DO:**
- Use subtle transitions (0.15s - 0.2s ease)
- Keep animations functional, not decorative
- Maintain clean, uncluttered layouts

**❌ DON'T:**
- Add unnecessary animations or effects
- Use gradient backgrounds excessively
- Create "fancy" designs that distract from content

### 4. Bilingual Support (中英双语)
Chinese-first with full English support built-in.

**Implementation:**
- Use `pickText()` from `i18n.ts` for all user-facing text
- Design for Chinese character density (typically more compact than English)
- Ensure layouts accommodate both languages without breaking

---

## Design Tokens

All design tokens are defined as CSS custom properties in `:root` scope.

### Location
Primary tokens are defined in:
- Global: `src/app.css` (for app-wide tokens)
- Component-level: Individual components may extend tokens locally

### Token Categories

```css
:root {
  /* Colors - Brand */
  --color-primary: #0b5cab;
  --color-primary-hover: #0a4a8a;
  --color-primary-light: #e8f1ff;
  
  /* Colors - Semantic */
  --color-success: #059669;
  --color-success-bg: #dcfce7;
  --color-success-border: #86efac;
  --color-warning: #f59e0b;
  --color-warning-bg: #fef3c7;
  --color-warning-border: #fcd34d;
  --color-danger: #dc2626;
  --color-danger-bg: #fee2e2;
  --color-danger-border: #fca5a5;
  --color-info: #0284c7;
  --color-info-bg: #e0f2fe;
  --color-info-border: #7dd3fc;
  
  /* Colors - Neutral */
  --color-text-primary: #1f2937;
  --color-text-secondary: #374151;
  --color-text-muted: #6b7280;
  --color-border: #e5e7eb;
  --color-border-light: #f3f4f6;
  --color-bg-white: #ffffff;
  --color-bg-off-white: #f8fafc;
  --color-bg-light: #f3f4f6;
  
  /* Typography */
  --font-size-xs: 0.75rem;
  --font-size-sm: 0.875rem;
  --font-size-base: 1rem;
  --font-size-lg: 1.125rem;
  --font-size-xl: 1.25rem;
  --font-size-2xl: 1.5rem;
  --font-size-3xl: 1.75rem;
  --font-size-4xl: 2.25rem;
  --font-size-5xl: 2.5rem;
  
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;
  
  /* Spacing */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-10: 2.5rem;
  --space-12: 3rem;
  
  /* Border Radius */
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 12px;
  --radius-2xl: 16px;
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
| `--color-primary` | `#0b5cab` | Primary buttons, links, active states, focus rings |
| `--color-primary-hover` | `#0a4a8a` | Primary button hover state |
| `--color-primary-light` | `#e8f1ff` | Light backgrounds, selection states |

### Semantic Colors

#### Success
| Token | Value | Usage |
|-------|-------|-------|
| `--color-success` | `#059669` | Success states, "present" status, positive actions |
| `--color-success-bg` | `#dcfce7` | Success message backgrounds |
| `--color-success-border` | `#86efac` | Success borders |

#### Warning
| Token | Value | Usage |
|-------|-------|-------|
| `--color-warning` | `#f59e0b` | Warning states, "late" status, caution actions |
| `--color-warning-bg` | `#fef3c7` | Warning message backgrounds |
| `--color-warning-border` | `#fcd34d` | Warning borders |

#### Danger
| Token | Value | Usage |
|-------|-------|-------|
| `--color-danger` | `#dc2626` | Error states, "left early" status, destructive actions |
| `--color-danger-bg` | `#fee2e2` | Error message backgrounds |
| `--color-danger-border` | `#fca5a5` | Error borders |

#### Info
| Token | Value | Usage |
|-------|-------|-------|
| `--color-info` | `#0284c7` | Info alerts, "returned" status, informational |
| `--color-info-bg` | `#e0f2fe` | Info message backgrounds |
| `--color-info-border` | `#7dd3fc` | Info borders |

### Neutral Colors

| Token | Value | Usage |
|-------|-------|-------|
| `--color-text-primary` | `#1f2937` | Headings, primary text |
| `--color-text-secondary` | `#374151` | Body text, labels |
| `--color-text-muted` | `#6b7280` | Captions, disabled text, placeholders |
| `--color-border` | `#e5e7eb` | Standard borders |
| `--color-border-light` | `#f3f4f6` | Subtle backgrounds |
| `--color-bg-white` | `#ffffff` | Card backgrounds, content areas |
| `--color-bg-off-white` | `#f8fafc` | Section backgrounds |
| `--color-bg-light` | `#f3f4f6` | Hover states, disabled backgrounds |

### Color Usage Rules

1. **Never use hex colors directly in components** - Always use CSS custom properties
2. **Semantic colors are not interchangeable** - Use success for success, danger for errors, etc.
3. **Maintain contrast** - Text colors must meet WCAG AA standards
4. **Consistent meaning** - Same color = same meaning across the app

---

## Typography

### Font Family

```css
font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 
             'Helvetica Neue', Arial, 'Noto Sans SC', sans-serif;
```

### Font Sizes

| Token | Size | Usage |
|-------|------|-------|
| `--font-size-5xl` | 2.5rem (40px) | Page main titles (H1) |
| `--font-size-3xl` | 1.75rem (28px) | Section titles (H2) |
| `--font-size-xl` | 1.25rem (20px) | Subsection titles (H3) |
| `--font-size-lg` | 1.125rem (18px) | Important content, emphasis |
| `--font-size-base` | 1rem (16px) | Standard body text |
| `--font-size-sm` | 0.875rem (14px) | Secondary text, form labels, buttons |
| `--font-size-xs` | 0.75rem (12px) | Captions, badges, chips |

**Minimum size:** `0.75rem` (12px) - Never go smaller

### Font Weights

| Token | Weight | Usage |
|-------|--------|-------|
| `--font-weight-normal` | 400 | Body text |
| `--font-weight-medium` | 500 | Buttons, labels, emphasis |
| `--font-weight-semibold` | 600 | Headings, titles |
| `--font-weight-bold` | 700 | Strong emphasis, badges |

### Line Heights

- **Headings:** `1.2` - `1.3` (tight for impact)
- **Body text:** `1.5` - `1.6` (comfortable reading)
- **Dense text:** `1.4` (tables, lists)

### Type Scale Example

```svelte
<h1>页面主标题</h1>              <!-- 2.5rem / 40px / 600 -->
<h2>章节标题</h2>                <!-- 1.75rem / 28px / 600 -->
<h3>小节标题</h3>                <!-- 1.25rem / 20px / 600 -->
<p class="body-large">重要内容</p>  <!-- 1.125rem / 18px / 400 -->
<p class="body">标准正文</p>       <!-- 1rem / 16px / 400 -->
<p class="body-small">次要信息</p>  <!-- 0.875rem / 14px / 400 -->
<span class="caption">标签提示</span> <!-- 0.75rem / 12px / 500 -->
```

---

## Spacing

### Spacing Scale

All spacing uses the 4px base unit system.

| Token | Value | Usage |
|-------|-------|-------|
| `--space-1` | 0.25rem (4px) | Tight spacing, icon gaps |
| `--space-2` | 0.5rem (8px) | Component internal spacing |
| `--space-3` | 0.75rem (12px) | Form field spacing |
| `--space-4` | 1rem (16px) | Standard padding |
| `--space-5` | 1.25rem (20px) | Card padding |
| `--space-6` | 1.5rem (24px) | Section spacing |
| `--space-8` | 2rem (32px) | Large section gaps |
| `--space-10` | 2.5rem (40px) | Page margins |
| `--space-12` | 3rem (48px) | Major section divisions |

### Spacing Principles

1. **Use the scale** - Don't create custom values like `13px`
2. **Consistent rhythm** - Related elements use consistent spacing
3. **Proportional sizing** - Larger containers use larger spacing

### Common Patterns

```css
/* Button padding */
padding: var(--space-2) var(--space-4);  /* 8px 16px */

/* Card padding */
padding: var(--space-5);  /* 20px */

/* Form field gap */
gap: var(--space-2);  /* 8px between label and input */

/* Section margin */
margin-bottom: var(--space-12);  /* 48px between sections */
```

---

## Border Radius

### Radius Scale

| Token | Value | Usage |
|-------|-------|-------|
| `--radius-sm` | 4px | Small inputs, filter inputs, tight components |
| `--radius-md` | 6px | **Standard** - buttons, form inputs, default |
| `--radius-lg` | 8px | Cards, larger components |
| `--radius-xl` | 12px | Data tables, major cards, panels |
| `--radius-2xl` | 16px | Settings cards, prominent panels |
| `--radius-full` | 9999px | Pills, toggles, chips, badges |

### Radius Assignment by Component

| Component | Radius | Token |
|-----------|--------|-------|
| Buttons | 6px | `--radius-md` |
| Form inputs | 6px | `--radius-md` |
| Cards | 12px | `--radius-xl` |
| Tables | 12px | `--radius-xl` |
| Panels | 14-16px | `--radius-xl` to `--radius-2xl` |
| Chips/Badges | 9999px | `--radius-full` |
| Toasts | 8px | `--radius-lg` |
| Dialogs | 12px | `--radius-xl` |

### Consistency Rules

1. **Default to 6px** for interactive elements
2. **Use 12px** for containers and cards
3. **Use full** for pill-shaped elements
4. **Don't mix arbitrarily** within the same component

---

## Shadows

### Shadow Scale

```css
--shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 
             0 2px 4px -1px rgba(0, 0, 0, 0.06);
--shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 
             0 4px 6px -2px rgba(0, 0, 0, 0.05);
```

### Shadow Usage

| Shadow | Usage |
|--------|-------|
| `--shadow-sm` | Subtle elevation, hover states |
| `--shadow-md` | Cards, dropdowns, floating elements |
| `--shadow-lg` | Modals, dialogs, toast notifications |

---

## Buttons

### Base Button Class

```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  font-family: inherit;
  line-height: 1.5;
  text-decoration: none;
  white-space: nowrap;
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all 0.15s ease;
}
```

### Button Variants

#### Primary Button
```css
.btn-primary {
  background: var(--color-primary);
  color: #ffffff;
  border-color: var(--color-primary);
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}
```

**Usage:** Save, submit, create, primary actions

#### Secondary Button
```css
.btn-secondary {
  background: var(--color-bg-white);
  color: var(--color-text-primary);
  border-color: var(--color-border);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-bg-light);
  border-color: var(--color-text-muted);
}
```

**Usage:** Cancel, close, secondary actions

#### Danger Button
```css
.btn-danger {
  background: var(--color-danger);
  color: #ffffff;
  border-color: var(--color-danger);
}

.btn-danger:hover:not(:disabled) {
  background: #b91c1c;
  border-color: #b91c1c;
}
```

**Usage:** Delete, remove, destructive actions

#### Warning Button
```css
.btn-warning {
  background: var(--color-warning);
  color: #ffffff;
  border-color: var(--color-warning);
}

.btn-warning:hover:not(:disabled) {
  background: #d97706;
  border-color: #d97706;
}
```

**Usage:** Warning actions, caution

#### Ghost Button
```css
.btn-ghost {
  background: transparent;
  color: var(--color-text-secondary);
  border-color: transparent;
}

.btn-ghost:hover:not(:disabled) {
  background: var(--color-bg-light);
}
```

**Usage:** Edit, details, low-priority actions

#### Icon Button
```css
.btn-icon {
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
  border-radius: var(--radius-md);
}
```

**Usage:** Toolbars, compact layouts

### Button Sizes

```css
.btn-small {
  padding: var(--space-1) var(--space-2);
  font-size: var(--font-size-xs);
}

.btn-large {
  padding: var(--space-2) var(--space-5);
  font-size: var(--font-size-base);
}
```

### Disabled State

```css
.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
```

### Button Usage Examples

```svelte
<!-- Primary action -->
<button class="btn btn-primary">
  <span class="btn-icon">➕</span>
  新建
</button>

<!-- Secondary action -->
<button class="btn btn-secondary">取消</button>

<!-- Danger action -->
<button class="btn btn-danger">
  <span class="btn-icon">🗑️</span>
  删除
</button>

<!-- Icon button -->
<button class="btn btn-icon" title="编辑">✏️</button>

<!-- Small button -->
<button class="btn btn-ghost btn-small">编辑</button>

<!-- Disabled state -->
<button class="btn btn-primary" disabled>保存</button>
```

---

## Form Elements

### Text Input
```css
.form-input {
  padding: var(--space-2) var(--space-3);
  font-size: var(--font-size-base);
  font-family: inherit;
  color: var(--color-text-primary);
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  transition: all 0.15s ease;
}

.form-input:focus {
  outline: none;
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px var(--color-primary-light);
}
```

### Select Dropdown
```css
.form-select {
  /* Inherits from .form-input */
  cursor: pointer;
}
```

### Textarea
```css
.form-textarea {
  /* Inherits from .form-input */
  resize: vertical;
  min-height: 80px;
}
```

### Checkbox
```css
.form-checkbox {
  width: 1.125rem;
  height: 1.125rem;
  cursor: pointer;
  accent-color: var(--color-primary);
}

/* Read-only boolean display */
.boolean-checkbox {
  width: 1.25rem;
  height: 1.25rem;
  cursor: not-allowed;
  accent-color: var(--color-success);
}
```

### Radio Button
```css
.form-radio {
  width: 1.125rem;
  height: 1.125rem;
  cursor: pointer;
  accent-color: var(--color-primary);
}
```

### Form Label
```css
.form-label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-primary);
}
```

### Form Help Text
```css
.form-help {
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}
```

### Field Error
```css
.field-error {
  font-size: var(--font-size-xs);
  color: var(--color-danger);
}

.form-input.error {
  border-color: var(--color-danger);
}

.form-input.error:focus {
  box-shadow: 0 0 0 3px var(--color-danger-bg);
}
```

### Toggle Switch
```css
.toggle-input {
  display: none;
}

.toggle-slider {
  position: relative;
  width: 48px;
  height: 26px;
  background: var(--color-border);
  border-radius: var(--radius-full);
  transition: all 0.2s ease;
}

.toggle-slider::before {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  background: #ffffff;
  border-radius: 50%;
  box-shadow: var(--shadow-md);
  transition: all 0.2s ease;
}

.toggle-input:checked + .toggle-slider {
  background: var(--color-primary);
}

.toggle-input:checked + .toggle-slider::before {
  transform: translateX(22px);
}
```

### Form Group Pattern

```svelte
<div class="form-group">
  <label for="input-id" class="form-label">标签 Label</label>
  <input 
    id="input-id" 
    type="text" 
    class="form-input" 
    placeholder="请输入 Enter text"
  />
  <span class="form-help">帮助文本 Help text</span>
</div>

<!-- With error -->
<div class="form-group">
  <label for="error-input" class="form-label">标签 Label</label>
  <input 
    id="error-input" 
    type="text" 
    class="form-input error" 
    value="错误值"
  />
  <span class="field-error">请输入有效值 Please enter a valid value</span>
</div>
```

---

## Status Chips & Badges

### Status Chip
```css
.status-chip {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-3);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  border-radius: var(--radius-full);
  border: 1px solid;
  white-space: nowrap;
}

/* Compact variant for tables */
.status-chip.compact {
  font-size: var(--font-size-xs);
  padding: 0.2rem var(--space-2);
}
```

### Status Chip Colors

```svelte
<!-- Present / Success -->
<span class="status-chip" 
      style="background-color: #dcfce7; color: #059669; border-color: #86efac;">
  在场 Present
</span>

<!-- Late / Warning -->
<span class="status-chip" 
      style="background-color: #fef3c7; color: #b45309; border-color: #fcd34d;">
  迟到 Late
</span>

<!-- Left Early / Danger -->
<span class="status-chip" 
      style="background-color: #fee2e2; color: #b91c1c; border-color: #fca5a5;">
  早退 Left Early
</span>

<!-- Missing / Neutral -->
<span class="status-chip" 
      style="background-color: #f3f4f6; color: #374151; border-color: #d1d5db;">
  缺席 Missing
</span>
```

### Filter Chip
```css
.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  background: var(--color-bg-white);
  color: var(--color-text-secondary);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-full);
  cursor: pointer;
  transition: all 0.15s ease;
}

.filter-chip:hover {
  border-color: var(--color-text-muted);
  background: var(--color-bg-light);
}

.filter-chip.selected {
  border-color: var(--color-primary);
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.chip-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 var(--space-1);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  background: rgba(0, 0, 0, 0.08);
  border-radius: var(--radius-full);
}

.filter-chip.selected .chip-count {
  background: var(--color-primary);
  color: #ffffff;
}
```

### Info Badges
```css
.badge {
  display: inline-flex;
  align-items: center;
  padding: var(--space-1) var(--space-2);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  border-radius: var(--radius-md);
}

.badge-primary {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

.badge-success {
  background: var(--color-success-bg);
  color: var(--color-success);
}

.badge-warning {
  background: var(--color-warning-bg);
  color: #92400e;
}

.badge-danger {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}

.badge-neutral {
  background: var(--color-bg-light);
  color: var(--color-text-secondary);
}
```

---

## Tables

### Base Table
```css
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--font-size-base);
}

.data-table th,
.data-table td {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: middle;
}

.data-table th {
  background: var(--color-bg-off-white);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
  position: sticky;
  top: 0;
}

.data-table .checkbox-cell {
  text-align: center;
}

.data-row:hover {
  background: var(--color-bg-light);
}

.action-cell {
  display: flex;
  gap: var(--space-2);
}
```

### Table Wrapper
```css
.table-wrapper {
  overflow-x: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  background: var(--color-bg-white);
}

.table-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: var(--space-4) var(--space-6);
  background: var(--color-bg-off-white);
  border-bottom: 1px solid var(--color-border);
}
```

### Table Usage

```svelte
<div class="table-showcase">
  <div class="table-toolbar">
    <div class="table-title">
      <h3>参会人员 Participants</h3>
      <span class="count-badge">5 人 people</span>
    </div>
    <div class="table-actions">
      <button class="btn btn-secondary btn-small">导入 Import</button>
      <button class="btn btn-primary btn-small">添加 Add</button>
    </div>
  </div>
  
  <div class="table-wrapper">
    <table class="data-table">
      <thead>
        <tr>
          <th class="checkbox-cell" style="width: 2.5rem;">
            <input type="checkbox" class="form-checkbox" />
          </th>
          <th>ID</th>
          <th>姓名 Name</th>
          <th>状态 Status</th>
          <th>操作 Actions</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row}
          <tr class="data-row">
            <td class="checkbox-cell">
              <input type="checkbox" class="form-checkbox" />
            </td>
            <td>{row.id}</td>
            <td>{row.name}</td>
            <td>
              <span class="status-chip compact">{row.status}</span>
            </td>
            <td class="action-cell">
              <button class="btn btn-ghost btn-small">编辑 Edit</button>
              <button class="btn btn-danger btn-small">删除 Delete</button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
```

---

## Cards & Panels

### Base Card
```css
.card {
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
  overflow: hidden;
}

.card-header {
  padding: var(--space-4) var(--space-5);
  border-bottom: 1px solid var(--color-border);
}

.card-header h3 {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  font-size: var(--font-size-lg);
}

.card-content {
  padding: var(--space-5);
}

.card-content p {
  margin: 0;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-5);
  background: var(--color-bg-off-white);
  border-top: 1px solid var(--color-border);
}
```

### Card Variants

```css
.card-warning {
  border-color: var(--color-warning-border);
}

.card-warning .card-header {
  background: var(--color-warning-bg);
  border-bottom-color: var(--color-warning-border);
}

.card-error {
  border-color: var(--color-danger-border);
}

.card-error .card-header {
  background: var(--color-danger-bg);
  border-bottom-color: var(--color-danger-border);
}

.card-success {
  border-color: var(--color-success-border);
}

.card-success .card-header {
  background: var(--color-success-bg);
  border-bottom-color: var(--color-success-border);
}
```

### Panel Styles
```css
.panel-shell {
  padding: var(--space-6);
  background: var(--color-bg-white);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-xl);
}
```

---

## Notifications

### Toast Notifications
```css
.toast {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  background: var(--color-bg-white);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  border-left: 4px solid;
}

.toast-icon {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-bold);
  display: flex;
  align-items: center;
  justify-content: center;
}

.toast-message {
  flex: 1;
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
}

/* Toast variants */
.toast-success { 
  border-left-color: var(--color-success); 
}
.toast-success .toast-icon { 
  color: var(--color-success); 
}

.toast-error { 
  border-left-color: var(--color-danger); 
}
.toast-error .toast-icon { 
  color: var(--color-danger); 
}

.toast-warning { 
  border-left-color: var(--color-warning); 
}
.toast-warning .toast-icon { 
  color: #92400e; 
}

.toast-info { 
  border-left-color: var(--color-primary); 
}
.toast-info .toast-icon { 
  color: var(--color-primary); 
}
```

### Inline Alerts
```css
.alert {
  display: flex;
  gap: var(--space-3);
  padding: var(--space-4);
  border-radius: var(--radius-lg);
  border: 1px solid;
}

.alert-icon {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  font-size: var(--font-size-lg);
  display: flex;
  align-items: center;
  justify-content: center;
}

.alert-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.alert-content strong {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
}

.alert-content span {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

/* Alert variants */
.alert-success {
  background: var(--color-success-bg);
  border-color: var(--color-success-border);
}
.alert-success .alert-icon { color: var(--color-success); }

.alert-warning {
  background: var(--color-warning-bg);
  border-color: var(--color-warning-border);
}
.alert-warning .alert-icon { color: #92400e; }

.alert-error {
  background: var(--color-danger-bg);
  border-color: var(--color-danger-border);
}
.alert-error .alert-icon { color: var(--color-danger); }

.alert-info {
  background: var(--color-info-bg);
  border-color: var(--color-info-border);
}
.alert-info .alert-icon { color: var(--color-info); }
```

---

## Implementation Checklist

### For New Components

- [ ] **Colors**: Using CSS custom properties, not hardcoded hex values
- [ ] **Typography**: Font sizes from the scale (minimum 0.75rem)
- [ ] **Spacing**: Using `--space-*` tokens, not arbitrary pixels
- [ ] **Border Radius**: Using `--radius-*` tokens consistently
- [ ] **Buttons**: Using `.btn` base class with appropriate variant
- [ ] **Forms**: Using `.form-input`, `.form-label`, etc.
- [ ] **Status Chips**: Using `.status-chip` with proper colors
- [ ] **Tables**: Using `.data-table` structure
- [ ] **Cards**: Using `.card` base class
- [ ] **Bilingual**: All text wrapped with `pickText()` or translation function

### For Existing Component Updates

- [ ] Audit all hardcoded values
- [ ] Replace hex colors with CSS custom properties
- [ ] Replace pixel values with spacing/typography tokens
- [ ] Ensure consistent border radius usage
- [ ] Verify contrast ratios meet WCAG AA
- [ ] Add bilingual support if missing

### Code Review Checklist

- [ ] No hardcoded `#xxxxxx` color values
- [ ] No arbitrary `px` values for spacing/sizing (except borders)
- [ ] Font sizes follow the type scale
- [ ] Component classes match design system naming
- [ ] Bilingual text support implemented
- [ ] Disabled states styled correctly
- [ ] Hover/focus states defined
- [ ] Responsive behavior considered

---

## Migration Notes

### From Old Styles to New

**Old:**
```css
.button {
  background: #0b5cab;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 14px;
}
```

**New:**
```css
.btn-primary {
  background: var(--color-primary);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  font-size: var(--font-size-sm);
}
```

### Common Replacements

| Old Value | New Token |
|-----------|-----------|
| `#0b5cab` | `var(--color-primary)` |
| `#059669` | `var(--color-success)` |
| `#dc2626` | `var(--color-danger)` |
| `#f59e0b` | `var(--color-warning)` |
| `8px` | `var(--space-2)` |
| `16px` | `var(--space-4)` |
| `14px` | `var(--font-size-sm)` |
| `16px` | `var(--font-size-base)` |
| `6px` | `var(--radius-md)` |
| `12px` | `var(--radius-xl)` |

---

## Support & Questions

For questions about this design system:
1. Check this guide first
2. Review `DesignSystemProposal.svelte` for visual examples
3. Consult existing components (`DataTable`, `Toast`, `SlideOverPanel`)
4. Ask in the project chat/channel

---

**Remember:** Consistency is key. Every component should feel like it belongs to the same family. When in doubt, copy patterns from existing well-implemented components.
