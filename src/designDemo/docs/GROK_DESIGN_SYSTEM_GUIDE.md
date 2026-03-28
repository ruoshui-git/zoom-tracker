# Zoom Tracker Design System Guide

## Overview

This guide establishes consistent visual styling for the Zoom Tracker application. All UI components should follow these standards to ensure a professional, cohesive user experience.

## Core Design Principles

1. **Consistency**: Use the same colors, typography, spacing, and component styles throughout the app
2. **Accessibility**: Ensure sufficient contrast ratios and proper semantic markup
3. **Simplicity**: Keep the interface clean and uncluttered
4. **Chinese-First**: Support bilingual (Chinese/English) interfaces with Chinese as the primary language

## Color System

### Primary Colors
- **Primary Blue**: `#0b5cab` - Used for primary actions, links, and key interactive elements
- **Primary Blue Hover**: `#0a4a8a` - Darker shade for hover states

### Semantic Colors
- **Success Green**: `#059669` - For positive actions, confirmations, and success states
- **Warning Orange**: `#f59e0b` - For warnings and cautionary information
- **Danger Red**: `#dc2626` - For errors, destructive actions, and critical alerts
- **Neutral Gray**: `#6b7280` - For secondary text and neutral states

### Neutral Colors
- **White**: `#ffffff` - Primary background
- **Light Gray**: `#f9fafb`, `#f6f8fa` - Secondary backgrounds
- **Medium Gray**: `#e5e7eb`, `#d1d5db` - Borders and dividers
- **Dark Gray**: `#374151`, `#1f2937` - Primary text
- **Text Gray**: `#6b7280`, `#9ca3af` - Secondary text

## Typography System

### Font Family
- **Primary**: `Inter, system-ui, -apple-system, sans-serif`
- **Fallback**: Ensure system fonts are available

### Font Sizes (rem-based)
- **H1**: `3.2em` (51.2px) - Page titles, weight: 600
- **H2**: `2em` (32px) - Section headings, weight: 600
- **H3**: `1.5em` (24px) - Subsection headings, weight: 600
- **Body Large**: `1.125rem` (18px) - Important content, weight: 400
- **Body**: `1rem` (16px) - Standard text, weight: 400
- **Body Small**: `0.875rem` (14px) - Secondary content, weight: 400
- **Caption**: `0.75rem` (12px) - Labels and metadata, weight: 400

### Line Height
- **Default**: `1.5` for body text
- **Headings**: `1.1` for tighter spacing

## Component Standards

### Buttons

#### Primary Buttons
```css
.btn.btn-primary {
  background: #0b5cab;
  color: #ffffff;
  border: 1px solid #0b5cab;
}

.btn.btn-primary:hover:not(:disabled) {
  background: #0a4a8a;
  border-color: #0a4a8a;
}
```

#### Secondary Buttons
```css
.btn.btn-secondary {
  background: #ffffff;
  color: #374151;
  border: 1px solid #d1d5db;
}

.btn.btn-secondary:hover:not(:disabled) {
  background: #f9fafb;
  border-color: #9ca3af;
}
```

#### Danger Buttons
```css
.btn.btn-danger {
  background: #dc2626;
  color: #ffffff;
  border: 1px solid #dc2626;
}

.btn.btn-danger:hover:not(:disabled) {
  background: #b91c1c;
  border-color: #b91c1c;
}
```

#### Warning Buttons
```css
.btn.btn-warning {
  background: #f59e0b;
  color: #ffffff;
  border: 1px solid #f59e0b;
}

.btn.btn-warning:hover:not(:disabled) {
  background: #d97706;
  border-color: #d97706;
}
```

#### Ghost Buttons
```css
.btn.btn-ghost {
  background: transparent;
  color: #374151;
  border: 1px solid #d1d5db;
}

.btn.btn-ghost:hover:not(:disabled) {
  background: #f9fafb;
  border-color: #9ca3af;
}
```

#### Icon Buttons
```css
.btn.btn-icon {
  width: 2.5rem;
  height: 2.5rem;
  padding: 0;
  border-radius: 8px;
  font-size: 1rem;
}
```

#### Button Base Styles
```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 0.875rem;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.2s ease;
  text-decoration: none;
  white-space: nowrap;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

#### Button Sizes
- **Default**: `padding: 0.5rem 1rem; font-size: 0.875rem;`
- **Small**: `padding: 0.25rem 0.5rem; font-size: 0.75rem;`

### Form Elements

#### Input Fields
```css
.form-input,
.form-select,
.form-textarea {
  padding: 0.5rem 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 0.875rem;
  font-family: inherit;
  background: #ffffff;
  color: #1f2937;
  transition: all 0.2s ease;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  outline: none;
  border-color: #0b5cab;
  box-shadow: 0 0 0 3px rgba(11, 92, 171, 0.1);
}
```

#### Checkboxes and Radio Buttons
```css
.form-checkbox,
.form-radio {
  width: 1rem;
  height: 1rem;
  cursor: pointer;
  accent-color: #0b5cab;
}
```

#### Labels
```css
.form-group label,
legend {
  font-size: 0.875rem;
  font-weight: 500;
  color: #374151;
  margin-bottom: 0.5rem;
}
```

### Status Chips

#### Status Chips
```css
.status-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.5rem;
  border-radius: 12px;
  border: 1px solid;
  font-size: 0.75rem;
  font-weight: 500;
  white-space: nowrap;
}

/* Color variants */
.status-chip.success {
  background-color: rgba(5, 150, 105, 0.1);
  color: #059669;
  border-color: rgba(5, 150, 105, 0.25);
}

.status-chip.warning {
  background-color: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
  border-color: rgba(245, 158, 11, 0.25);
}

.status-chip.error {
  background-color: rgba(220, 38, 38, 0.1);
  color: #dc2626;
  border-color: rgba(220, 38, 38, 0.25);
}
```

#### Filter Chips
```css
.filter-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 0.6rem;
  border: 2px solid #e1e4e8;
  border-radius: 20px;
  background: #ffffff;
  color: #24292f;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}

.filter-chip:hover {
  border-color: #a3a9b0;
  background: #f6f8fa;
}

.filter-chip.selected {
  border-color: #0b5cab;
  background: #ddf4ff;
  color: #0b5cab;
  font-weight: 600;
}
```

### Tables

#### Data Tables
```css
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.data-table th,
.data-table td {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #e5e7eb;
  border-right: 1px solid #e5e7eb;
  text-align: left;
  vertical-align: middle;
}

.data-table th:last-child,
.data-table td:last-child {
  border-right: none;
}

.data-table th {
  background: #f8fafc;
  font-weight: 600;
  color: #374151;
  position: sticky;
  top: 0;
}

.data-table tbody tr:last-child td {
  border-bottom: none;
}
```

#### Table Container
```css
.table-container {
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
  background: #ffffff;
}
```

### Cards and Panels

#### Standard Cards
```css
.card {
  padding: 1.5rem;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.card h3 {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0 0 0.5rem 0;
  color: #1f2937;
}

.card p {
  margin: 0 0 1rem 0;
  color: #6b7280;
}
```

#### Panel Headers
```css
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.panel-header h2,
.panel-header h3 {
  margin: 0;
}
```

### Notifications

#### Toast Notifications
```css
.toast {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.875rem 1rem;
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  border-left: 4px solid;
}

.toast.success {
  border-left-color: #059669;
}

.toast.error {
  border-left-color: #dc2626;
}

.toast.warning {
  border-left-color: #f59e0b;
}

.toast.info {
  border-left-color: #0b5cab;
}

.toast-icon {
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  font-size: 1rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toast-message {
  flex: 1;
  color: #1f2937;
  font-size: 0.875rem;
  line-height: 1.4;
}
```

## Spacing System

### Margin/Padding Scale (rem-based)
- **xs**: `0.25rem` (4px)
- **sm**: `0.5rem` (8px)
- **md**: `0.75rem` (12px)
- **lg**: `1rem` (16px)
- **xl**: `1.25rem` (20px)
- **2xl**: `1.5rem` (24px)
- **3xl**: `2rem` (32px)

### Common Spacing Patterns
- **Component padding**: `1rem` to `1.5rem`
- **Element gaps**: `0.5rem` to `1rem`
- **Section margins**: `1.5rem` to `3rem`

## Border Radius System

- **Small elements**: `4px` (buttons, inputs, chips)
- **Medium elements**: `8px` (cards, panels, larger buttons)
- **Large elements**: `12px` (tables, modals, major containers)
- **Extra large**: `20px` (special chips, rounded elements)

## Shadows

- **Subtle**: `0 1px 3px rgba(0, 0, 0, 0.1)`
- **Medium**: `0 4px 12px rgba(0, 0, 0, 0.15)`
- **Strong**: `0 2px 4px rgba(0, 0, 0, 0.1), 0 4px 8px rgba(0, 0, 0, 0.15)`

## Implementation Guidelines

### CSS Organization
1. Use CSS custom properties (variables) for colors and common values
2. Group related styles together
3. Use consistent naming conventions
4. Prefer utility classes for common patterns

### Component Structure
1. Use semantic HTML elements
2. Ensure proper accessibility attributes
3. Support both light and dark themes (where applicable)
4. Test components across different screen sizes

### Responsive Design
1. Use relative units (rem, em) for sizing
2. Implement mobile-first approach
3. Test on various screen sizes and orientations

### Accessibility
1. Maintain minimum contrast ratios (4.5:1 for normal text, 3:1 for large text)
2. Provide proper focus indicators
3. Use semantic markup and ARIA attributes when needed
4. Ensure keyboard navigation works

## Migration Strategy

When updating existing components to follow this design system:

1. **Audit existing components** for inconsistencies
2. **Update colors** to match the defined palette
3. **Standardize spacing** using the spacing scale
4. **Apply consistent border radius** values
5. **Update typography** to use defined sizes and weights
6. **Test accessibility** and responsiveness
7. **Update documentation** to reflect changes

## Tools and Resources

- **Design System Demo**: Available at `/design-system` in development
- **Color Contrast Checker**: Use online tools to verify accessibility
- **CSS Custom Properties**: Leverage for themeable values
- **Component Library**: Reference existing components for patterns

## Future Updates

This design system should be reviewed and updated as the application evolves. Major changes should be documented and communicated to the development team.

---

**Last Updated**: March 28, 2026
**Version**: 1.0