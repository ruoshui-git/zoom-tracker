# Opus Design System Guide — "Calm Authority"

**Author:** Claude Opus  
**Version:** 1.2  
**Created:** 2026-03-29

**CSS Variable Prefix:** `--haven-`  
"Haven" — a safe harbor for the busy meeting operator. All design tokens use this prefix: `--haven-primary`, `--haven-bg`, `--haven-surface`, etc.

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
--haven-primary: #1e3a5f; /* Primary buttons, links, focus rings, active states */
--haven-primary-hover: #274b78; /* Primary hover */
--haven-primary-tint: #e8eef6; /* Selected rows, active tab backgrounds, chip selected */
--haven-primary-wash: #f4f7fb; /* Subtle hover backgrounds (table rows, ghost buttons) */

--haven-success: #15803d; /* Present, add, success actions */
--haven-success-bg: #ecfdf5; /* Success backgrounds */
--haven-success-border: #86efac; /* Success borders */
--haven-warning: #b45309; /* Late, warning, caution */
--haven-warning-bg: #fffbeb;
--haven-warning-border: #fcd34d;
--haven-danger: #b91c1c; /* Delete, error, left early */
--haven-danger-bg: #fef2f2;
--haven-danger-border: #fca5a5;
--haven-info: #0369a1; /* Info, returned */
--haven-info-bg: #ecfeff;
--haven-info-border: #67e8f9;

/* === Neutrals (warm-tinted) === */
--haven-text: #1a1a2e; /* Primary body text */
--haven-text-secondary: #3d3d56; /* Secondary text, labels with weight */
--haven-text-muted: #6b7194; /* Placeholders, metadata, captions */
--haven-border: #e2e4ec; /* All borders, dividers */
--haven-surface: #f5f5f9; /* Table headers, sidebar bg, disabled input bg */
--haven-bg: #ffffff; /* Page background */

/* === Radius === */
--haven-radius-sm: 6px; /* Small elements (code snippets, tight badges) */
--haven-radius: 10px; /* Buttons, inputs, cards, chips, toasts */
--haven-radius-lg: 14px; /* Panels, dialogs, table wrappers */
--haven-radius-pill: 9999px; /* Status badges, pill buttons, filter chips */

/* === Shadows === */
--haven-shadow-sm: 0 1px 3px rgba(26, 26, 46, 0.06); /* Table wrapper, info cards */
--haven-shadow-md: 0 4px 12px rgba(26, 26, 46, 0.08); /* Toast, Export tray items */
--haven-shadow-lg: 0 12px 32px rgba(26, 26, 46, 0.12); /* Dialogs, panels, overlays */

/* === Typography === */
--haven-font-body: 18px; /* Descriptions, instruction text */
--haven-font-body-sm: 16px; /* Table cells, secondary text, form inputs */
--haven-font-caption: 13px; /* Metadata labels, token names */

/* === Transition === */
--haven-transition: 0.15s ease; /* All hover/focus transitions. No decorative ones. */
```

---

## Typography Scale

| Role       | Size | Weight | Line-height | Usage                                    |
| ---------- | ---- | ------ | ----------- | ---------------------------------------- |
| H1         | 36px | 700    | 1.2         | Page titles                              |
| H2         | 26px | 600    | 1.3         | Section headings                         |
| H3         | 20px | 600    | 1.4         | Subsection headings, panel titles        |
| Body       | 18px | 400    | 1.7         | Main content, descriptions               |
| Body Small | 16px | 400    | 1.6         | Table cells, form inputs, secondary info |
| Caption    | 13px | 500    | 1.4         | Metadata, labels, column headers         |

**Font family:** `Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`

### Column Headers (Table `<th>`)

- Font-size: 14px
- Font-weight: 600
- Text-transform: uppercase
- Letter-spacing: 0.3px
- Color: `--haven-text-secondary`

---

## Buttons

### Variants

| Variant             | Background        | Text                     | Border            | Use Case                                      |
| ------------------- | ----------------- | ------------------------ | ----------------- | --------------------------------------------- |
| **Primary**         | `--haven-primary` | white                    | transparent       | Main action per section (save, confirm, sync) |
| **Secondary**       | white             | `--haven-text-secondary` | `--haven-border`  | Cancel, back, neutral actions                 |
| **Danger**          | `--haven-danger`  | white                    | transparent       | Delete, destructive actions                   |
| **Danger Outline**  | white             | `--haven-danger`         | `--haven-danger`  | Less emphasis destructive (e.g. in toolbar)   |
| **Success**         | `--haven-success` | white                    | transparent       | Add new items                                 |
| **Success Outline** | white             | `--haven-success`        | `--haven-success` | Export, positive secondary                    |
| **Ghost**           | transparent       | `--haven-primary`        | transparent       | Tertiary actions (more options, links)        |
| **Icon**            | `--haven-surface` | `--haven-text-secondary` | `--haven-border`  | Close, menu, refresh. Always circular.        |

### Sizes

| Size              | Font | Padding   |
| ----------------- | ---- | --------- |
| Small (`.btn-sm`) | 14px | 7px 14px  |
| Default           | 16px | 10px 20px |
| Large (`.btn-lg`) | 18px | 14px 28px |

### Rules

- **Border-radius:** 10px for all buttons (except icon buttons which are circular).
- **Border-width:** 1.5px for all outline/secondary buttons.
- **Disabled state:** `opacity: 0.45`, `cursor: not-allowed`, `pointer-events: none`.
- **Focus-visible:** `outline: 2px solid var(--haven-primary); outline-offset: 2px`.
- **One primary button rule:** Aim for at most one filled primary button per visible section.

---

## Form Elements

### Inputs, Selects, Textareas

- Font-size: `--haven-font-body-sm` (16px)
- Padding: 10px 14px
- Border: 1.5px solid `--haven-border`
- Border-radius: `--haven-radius` (10px)
- Focus: border `--haven-primary`, box-shadow `0 0 0 3px rgba(30, 58, 95, 0.12)`
- Disabled: bg `--haven-surface`, color `--haven-text-muted`

### Labels

- Font-size: 15px
- Font-weight: 600
- Color: `--haven-text-secondary`

### Error State

- Input border: `--haven-danger`
- Input background: `--haven-danger-bg`
- Error text: 14px, weight 500, color `--haven-danger`

### Error Summary Box

- Background: `--haven-danger-bg`
- Border: 1px solid `--haven-danger-border`
- Radius: `--haven-radius` (10px)
- Padding: 16px 20px

### Checkboxes

- Size: 20px × 20px
- `accent-color: var(--haven-primary)`
- Label gap: 10px

### Boolean Display (in tables)

- Use 12px circular dots: green for true (`--haven-success`), border-color for false (`--haven-border`).

### FormActions Component

- Use `FormActions.svelte` for all config edit forms (Roster, Alias, Attendance Profile)
- Layout: `justify-content: space-between` — Delete on left, Cancel + Save on right
- Top border separator: `1px solid --haven-border`, `padding-top: 1rem`, `margin-top: 1rem`
- Delete: danger outline style (1.5px `--haven-danger` border, fills on hover)
- Cancel: neutral outline (1.5px `--haven-border`, hover shows `--haven-surface`)
- Save: primary fill (`--haven-primary` bg, white text)
- All buttons disabled at `opacity: 0.45` when `isBusy`
- Delete can be shown but disabled for protected records (for example default profile)
- Props: `showDelete`, `deleteDisabled`, `isBusy`, `onDelete`, `onCancel`, `onSave`, label overrides

---

## Status Badges

All badges use pill shape (`border-radius: 9999px`), 1px border, 14px font-size, weight 600.

| Status            | Text Color               | Background           | Border                   |
| ----------------- | ------------------------ | -------------------- | ------------------------ |
| Success/Present   | `--haven-success`        | `--haven-success-bg` | `--haven-success-border` |
| Warning/Late      | `--haven-warning`        | `--haven-warning-bg` | `--haven-warning-border` |
| Danger/Left Early | `--haven-danger`         | `--haven-danger-bg`  | `--haven-danger-border`  |
| Neutral/Absent    | `--haven-text-secondary` | `--haven-surface`    | `--haven-border`         |
| Info/Returned     | `--haven-info`           | `--haven-info-bg`    | `--haven-info-border`    |

---

## Action Pills (Import Preview)

Smaller than badges. Font: 13px weight 600, pill shape, no border.

| Action | Color                | Background             |
| ------ | -------------------- | ---------------------- |
| Add    | `--haven-success`    | `--haven-success-bg`   |
| Update | `--haven-primary`    | `--haven-primary-tint` |
| Delete | `--haven-warning`    | `--haven-warning-bg`   |
| Reject | `--haven-danger`     | `--haven-danger-bg`    |
| Skip   | `--haven-text-muted` | `--haven-surface`      |

---

## Filter Chips

- Pill shape, 15px font, weight 500
- Default: border `--haven-border`, bg white, color `--haven-text-secondary`
- Hover: border `--haven-primary`, color `--haven-primary`
- Active: bg `--haven-primary-tint`, border `--haven-primary`, color `--haven-primary`, weight 600

---

## Tabs

- Bottom-border navigation style (no background tabs).
- Inactive: color `--haven-text-muted`, weight 500
- Active: color `--haven-primary`, weight 600, 2px bottom border `--haven-primary`
- Hover: color `--haven-text-secondary`
- Font: `--haven-font-body-sm` (16px)
- Padding: 12px 24px

---

## Data Tables

### Wrapper

- Border: 1px solid `--haven-border`
- Border-radius: `--haven-radius-lg` (14px)
- Shadow: `--haven-shadow-sm`
- Overflow: hidden

### Header (`<thead>`)

- Background: `--haven-surface`
- Font: 14px, weight 600, uppercase, 0.3px letter-spacing
- Color: `--haven-text-secondary`

### Cells

- Padding: 14px 16px
- Border-bottom: 1px solid `--haven-border`
- Font: `--haven-font-body-sm` (16px)
- Primary identifier columns may use semibold (`font-weight: 600`) via per-column setting (`bold: true`)

### Row States

- Hover: `--haven-primary-wash` background
- Selected: `--haven-primary-tint` background

### Toolbar

- Flex row: header content on left, action buttons on right
- **Button order** (left to right): `+ Add` (primary fill) | `Import` (neutral outline) | `Export` (neutral outline) | record count badge | `Bulk Select` (primary fill)
- Import/Export buttons use identical neutral styling: `1.5px solid --haven-border`, `--haven-bg` background
- Count badge: pill with `--haven-surface` bg, `--haven-text-secondary` color, 14px font-weight 600
- When `showAddButton` is true, the `+` button appears as the first action button in the toolbar (not in table footer)

### Boolean Display in Cells

- Auto-detected: when a cell value is `typeof boolean`, renders as a colored dot (not checkbox, not text)
- 10px circle, centered: `--haven-success` for true, `--haven-border` for false

### Status Chips in Cells

- Inline `dot + label` pattern: 8px colored dot + status text
- Dot colors use semantic tokens: `--haven-success` (full present), `--haven-warning` (late/waiting), `--haven-danger` (leftEarly), `--haven-info` (returned), `--haven-text-muted` (absent/unmatched/guest)

### Attendance Location Indicator

- In live attendance tables, location uses **single-emphasis rule**:
- `waiting-room` shows a warning pill (yellow bg + border + text)
- `meeting` stays plain text (no extra badge)
- Do not apply status badge and location badge simultaneously for normal in-meeting rows

---

## Tooltips

- Tooltip text must be readable and never clipped by viewport edges
- Tooltip content supports wrapping (`white-space: normal` or `pre-wrap` for table tooltips with line breaks)
- Cursor-following tooltips use edge-aware flip behavior:
- Near right edge: place tooltip to the **left** of cursor
- Near bottom edge: place tooltip **above** cursor
- Tooltips should recompute placement after render (actual measured width/height), and recompute on window resize
- Long dynamic strings (for example connection status messages) must stay fully visible within viewport

---

## Cards

### Summary Cards

- Padding: 20px
- Radius: `--haven-radius-lg` (14px)
- Grid: `repeat(auto-fit, minmax(150px, 1fr))`
- Value: 36px, weight 700 (uses semantic color)
- Label: 15px, weight 500, `--haven-text-secondary`

### Info Cards

- Padding: 20px
- Radius: `--haven-radius-lg` (14px)
- Border: 1px solid `--haven-border`
- Shadow: `--haven-shadow-sm`
- Title: 14px uppercase, `--haven-text-muted`

---

## Toast Notifications

- Border-left: 4px solid (semantic color)
- Radius: `--haven-radius` (10px)
- Shadow: `--haven-shadow-md`
- Icon: 28px circle with white icon on semantic color background
- Title: 16px weight bold
- Message: 15px, `--haven-text-secondary`

---

## Dialogs

- Background overlay: `rgba(0, 0, 0, 0.5)`
- Card: max-width 420px, padding 28px
- Radius: `--haven-radius-lg` (14px)
- Shadow: `--haven-shadow-lg`
- Action buttons right-aligned, 12px gap

---

## Slide-Over Panels

- Header: bg `--haven-surface`, 16px 20px padding, bottom border
- Title: 18px weight 600
- Close: circular icon button (32px)
- Body: 20px padding, 16px gap between fields
- Footer: right-aligned buttons, 12px gap, top border

---

## Bulk Action Bar

- Background: `--haven-primary-tint`
- Border: 1px solid `--haven-primary`
- Radius: `--haven-radius` (10px)
- Selection count: 15px weight 600 `--haven-primary`
- Right side: action buttons

---

## Spacing

Based on a 4px grid:

| Token | Value | Usage                                    |
| ----- | ----- | ---------------------------------------- |
| xs    | 4px   | Tight gaps (icon-text)                   |
| sm    | 8px   | Button groups, badge row gap             |
| md    | 12px  | Chip gap, card padding inner             |
| base  | 16px  | Form field gap, table cell padding       |
| lg    | 20px  | Panel padding, info card padding         |
| xl    | 24px  | Section heading margin, type row padding |
| 2xl   | 32px  | Hero padding, large section margin       |
| 3xl   | 48px  | Section bottom margin                    |

---

## Layout & UX Rules

These rules apply to overall page structure, not individual components.

### Language Switch

- **Keep manual toggle button** (do not rely on system language detection)
- Reason: overseas Chinese users often have English OS; toggle makes bilingual support immediately obvious
- Meeting client: compact `中/En` icon button (26×26px) in header toolbar, rightmost position
- Main client: same icon button in the app header bar
- Toggle switches the entire app language on click (current behavior is correct)

### Page Width Limits

**Important context**: The Meeting component renders inside a Zoom WebView ("AppBar") whose entire viewport is **347–787px** wide when docked as a sidebar. This range is consistent across screen sizes (tested on 1920×1080 and 1366×768). When the user pops the app out of the sidebar, it can be freely resized from **320–1914px** (full page), but the typical use case is docked sidebar since users need to see the Zoom meeting alongside the app.

The Meeting component IS the full page — there is no "main content" beside it. It is NOT a sidebar within a larger layout. The narrow width is the viewport itself.

Design for **347–787px as the primary range**. Popped-out mode (320–1914px) is a bonus, not the target.

This means `App.svelte`'s container must use different width rules depending on which client is active:

| Client      | Viewport                | Container width | max-width | Padding         | Rationale                                 |
| ----------- | ----------------------- | --------------- | --------- | --------------- | ----------------------------------------- |
| Meeting     | 347–787px (Zoom AppBar) | **100%**        | **None**  | **8px** sides   | Fill entire viewport; every pixel matters |
| Main Client | Desktop browser tab     | 90vw            | 1080px    | auto (centered) | Webpage-like reading width                |

**Current bug**: `App.svelte` applies `width: 90vw; max-width: 1024px` to both clients. For Meeting, this wastes ~10% of an already narrow viewport. Fix: conditionally apply `width: 100%; max-width: none; padding: 8px;` when rendering Meeting.

- Meeting: No centering, no max-width, no percentage-based width. Just `width: 100%; padding: 0 8px;`
- Main Client: Current `90vw; max-width: 1024px` is acceptable. Can increase to 1080px.

### Meeting Client Header — Ultra-Compact Toolbar

**Problem**: Current layout consumes ~350px vertically before the attendance table is visible (title 50px + sync/window controls 36px + tab nav 48px + summary cards 80px + filters 120px+).

**Solution**: Compress to ≤100px total before the table.

**Header bar** (replaces h1 title + sync/window buttons):

- Single row, 28px height, background `--haven-surface`
- Left: app name "考勤" (15px, 600 weight, `--haven-primary`)
- Center (optional): connection dot (6px) + "已连接" (11px muted)
- Right: icon buttons (26×26px each): sync ⇅, expand ⤢, language 中/En
- No dedicated title line. No separate button rows.

**Tab navigation**:

- Underline-style tabs (not pill/card tabs)
- Height: ~32px (6px 12px padding, 13px font)
- Horizontal scroll when tabs overflow, no wrapping
- Active tab: `--haven-primary` text + 2px bottom border

**Summary strip** (replaces summary cards):

- Single line of colored numbers: `24在场 · 3缺席 · 2迟到 · 1早退 · 30总计`
- Numbers: 15px weight 700, color-coded (success/muted/warning/danger/text)
- Labels: 11px muted
- Centered, 4px 10px padding
- Never wraps to two lines — abbreviate labels if needed

**Result**: header bar (28px) + tabs (32px) + summary strip (22px) = **~82px** before filters/table.

### Main Client Navigation

**Problem**: Home header persists when navigating to sub-pages, plus sub-pages have a back button → wasted space, visual clutter.

**Solution**: Breadcrumb navigation replacing persistent header + back button.

```
主页 › 花名册管理
```

- Single row, ~28px, `--haven-surface` background
- Home link is `--haven-primary` colored, clickable
- Current page name is `--haven-text`, 500 weight

### Sticky Navigation

- **Main Client toolbar**: `position: sticky; top: 0; z-index: 100; background: --haven-bg`
- **Breadcrumb bar** (ClientSecondaryPage): `position: sticky; top: 0; z-index: 90; background: --haven-bg`
- This ensures the user always has access to navigation and header actions when scrolling deep in data tables
- Separator: `›` in `--haven-text-muted`
- Sub-pages render independently (no parent header overlay)

### App Title Treatment

| Context     | Current                               | Proposed                                       |
| ----------- | ------------------------------------- | ---------------------------------------------- |
| Meeting     | `h1` at 2.5em, dedicated line (~50px) | "考勤" inline in toolbar (15px, 0px dedicated) |
| Main Client | `h1` at 2.5em, dedicated line (~50px) | "Zoom 考勤" in navbar (20px, shared line)      |

- Meeting: Use shortest possible name (2 characters). It's obvious what the app does from context.
- Main client: Can keep longer name but embedded in nav bar, not a standalone heading.

### Sync Button & Window Controls

- Sync button: keep functionality, change to icon button (⇅) in header toolbar
- Show connection status as a colored dot (green/gray) + 11px text next to it
- Window controls (expand/collapse, popout/dock): icon buttons in same toolbar row
- Main client does not need window controls (Zoom SDK only applies to Meeting)
- All buttons: 26×26px, no border, ghost style, hover shows `--haven-primary-tint`

---

## CSS Architecture & Cascade

The app renders three mutually exclusive top-level views depending on the detected host:

```
index.html (loads app.css)
  └── App.svelte
        ├── Install.svelte   — browser (not inside Zoom)
        ├── Meeting.svelte    — Zoom Meeting WebView (AppBar)
        └── Client.svelte     — Zoom Main Client WebView
```

### Rules:

- **`app.css`** is the only global stylesheet. It loads for all three views. Place Opus design tokens (`--haven-*` custom properties) and universal resets here.
- **Install, Meeting, and Client styles are independent of each other.** They never render simultaneously, so their scoped styles cannot conflict at runtime. However, avoid class name collisions in `app.css` that assume a specific view context.
- **Svelte scoped styles** (`<style>` blocks) are the primary mechanism. Use `app.css` only for:
  - CSS custom property definitions (`:root { --haven-* }`)
  - Universal resets (box-sizing, font-family, body margin)
  - Shared utility classes if any (prefer scoped styles first)
- **Do not duplicate token values** in component `<style>` blocks. Always reference `var(--haven-*)`.
- **Meeting vs Client divergence** (padding, max-width, font scaling) is handled by scoped styles on their respective root components, not by `app.css` media queries.

### Install Page

The Install page is minimal (a centered install button + optional error message). It renders when users open the app URL in a regular browser outside of Zoom.

- Apply Opus tokens so it looks consistent (same font, same button style)
- Layout: centered vertically and horizontally, max-width 480px
- Button: standard `--haven-primary` filled button
- Future consideration: may add a documentation link below the button
- Does **not** need a header bar, tabs, or navigation

---

## Migration Checklist

When converting a component to Opus, verify:

- [ ] All colors reference `--haven-*` tokens (no hex literals)
- [ ] Button radius is 10px (from `--haven-radius`)
- [ ] Input/select use 16px font, 10px 14px padding, 1.5px border
- [ ] Focus ring is `0 0 0 3px rgba(30, 58, 95, 0.12)` plus `--haven-primary` border
- [ ] Table wrapper has 14px radius, `--haven-shadow-sm`, hidden overflow
- [ ] Table headers are 14px uppercase, `--haven-text-secondary`
- [ ] Status badges are pill-shaped with correct semantic coloring per table above
- [ ] Body text is 18px or 16px (never smaller except captions at 13px)
- [ ] No decorative animations (only 0.15s transitions on hover/focus) — **exception: SlideOverPanel**
- [ ] Disabled buttons are `opacity: 0.45`
- [ ] All borders use `--haven-border` (no arbitrary gray values)
- [ ] Shadows use one of the three `--haven-shadow-*` tokens
- [ ] Boolean values in tables display as colored dots (not checkboxes)
- [ ] Error states use `--haven-danger` border, `--haven-danger-bg` background

---

## Meeting Client Layout (Zoom AppBar: 347–787px)

**The Meeting component IS the full page** inside a Zoom WebView ("AppBar"). The AppBar is a sidebar docked to the right of the Zoom meeting window, with a resizable viewport of **347–787px** (consistent across all tested screen sizes: 1920×1080, 1366×768). When popped out, the window can resize freely from 320px to full screen, but the app is designed primarily for docked use.

It is NOT a sidebar panel within a larger layout — there is no adjacent main content area within the WebView. Design accordingly: the Meeting component owns 100% of the viewport width, and every pixel of vertical and horizontal space matters.

Components must adapt to this narrow full-page context:

### Tab Bar

- Use `overflow-x: auto` with `white-space: nowrap` for horizontal scrolling when tabs don't fit.
- Thin scrollbar: `scrollbar-width: thin`, 3px height webkit scrollbar.
- Tab labels can be shorter in narrow mode (e.g., "考勤状态" → "状态").

### Compact Attendance Table

A special density level for the live attendance table:

| Property      | Standard DataTable | Compact Attendance |
| ------------- | ------------------ | ------------------ |
| Font-size     | 16px               | 14px               |
| Cell padding  | 14px 16px          | 6px 6px            |
| Header font   | 14px               | 12px               |
| Badge font    | 14px               | 12px               |
| Badge padding | 5px 14px           | 2px 8px            |

<!-- - Absent rows use `opacity: 0.55` to visually de-emphasize. -->

- Column widths should be resizable (drag handles on column borders).
- Long names truncate with `text-overflow: ellipsis` and show full text via Tooltip on hover.

### Compact Chips

In meeting sidebar, chips use reduced sizing:

- Font-size: 13px (vs 15px standard)
- Padding: 5px 12px (vs 8px 18px)
- Gap: 6px (vs 10px)

---

## Meeting Compact Design Specification

This section is the **authoritative reference** for all Meeting-side tab UIs. Every meeting tab must follow these rules for a consistent, space-efficient experience inside the 347–787px Zoom AppBar.

### Root Container

- `padding: 8px` all sides
- `background: var(--haven-bg)`
- `color: var(--haven-text)`
- `text-align: left`
- No max-width constraint — component fills 100% of viewport

### Typography Scale (Meeting)

| Role                              | Size | Weight  | Color Token                            | Case      | Notes                   |
| --------------------------------- | ---- | ------- | -------------------------------------- | --------- | ----------------------- |
| Tab title / section heading       | 16px | 600     | `--haven-text`                         | Normal    | Largest text in any tab |
| Body text / table cells           | 14px | 400     | `--haven-text`                         | Normal    | Default reading size    |
| Labels, captions, filter headings | 13px | 500–600 | `--haven-text` or `--haven-text-muted` | Normal    | Secondary information   |
| Metadata, settings values, pills  | 12px | 400–600 | varies                                 | Normal    | Compact info strips     |
| Table column headers              | 12px | 600     | `--haven-text-secondary`               | UPPERCASE | `letter-spacing: 0.3px` |
| Timestamps, tertiary info         | 11px | 400     | `--haven-text-muted`                   | Normal    | Smallest allowed size   |
| Expand/collapse icons             | 9px  | 400     | `--haven-text-muted`                   | N/A       | Chevron arrows only     |

**Rule**: Never use font sizes below 11px. Never use sizes above 16px (except app title, which is in the header above tabs).

### Spacing Scale (Meeting)

All meeting-side spacing uses a constrained set of values. Do not introduce new values outside this list.

| Value | Usage                                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------- |
| 2px   | Micro: line spacing between stacked text, inline icon gaps                                                                |
| 4px   | Tight: input internal padding, settings strip padding, button padding vertical, cell padding                              |
| 5px   | Filter bar padding, search row gaps, filter header padding                                                                |
| 6px   | Table cell padding (`6px 6px`), table-to-content margin, flex gaps                                                        |
| 8px   | **Base unit**: root padding, section bottom borders, horizontal padding in strips/bars/pills, gaps between major sections |
| 12px  | Generous: empty states, warning banners, result bar margins                                                               |

**Gap values in flex layouts:**

- `0.25rem` (4px) — between label + value pairs, icon + text
- `0.35rem` (5.6px) — between small button groups
- `0.5rem` (8px) — between header sections, settings items
- `0.75rem` (12px) — between distinct groups (e.g., result count to action link)

### Buttons (Meeting)

Meeting buttons use the **same Haven button variants** from the main spec, always at **Small** size. No custom button system.

| Variant            | Background        | Text                     | Border           | Meeting Use                              |
| ------------------ | ----------------- | ------------------------ | ---------------- | ---------------------------------------- |
| **Primary**        | `--haven-primary` | white                    | transparent      | Main action (e.g., snapshot, confirm)    |
| **Secondary**      | `var(--haven-bg)` | `--haven-text-secondary` | `--haven-border` | Cancel, neutral (e.g., sort toggle)      |
| **Danger Outline** | `var(--haven-bg)` | `--haven-danger`         | `--haven-danger` | Destructive secondary                    |
| **Ghost**          | transparent       | `--haven-primary`        | transparent      | Tertiary / inline links                  |
| **Icon**           | `--haven-surface` | `--haven-text-secondary` | `--haven-border` | Refresh, filter toggle, close. Circular. |

**Small size** (all meeting buttons):

```
font-size: 14px
padding: 7px 14px
border-radius: var(--haven-radius)       /* 10px */
border-width: 1.5px (outline/secondary)
```

**Icon buttons**: 28px × 28px circle, centered content.

**Disabled**: `opacity: 0.45; cursor: not-allowed; pointer-events: none`

**Active / toggle state** (e.g., selected filter): Primary variant styling — `background: var(--haven-primary); color: white; border-color: var(--haven-primary)`

### Inputs (Meeting)

```
padding: 6px 10px
border: 1.5px solid var(--haven-border)
border-radius: var(--haven-radius)       /* 10px */
font-size: 14px
min-height: 2rem                         /* selects only */
```

**Focus**: `border-color: var(--haven-primary); box-shadow: 0 0 0 2px rgba(30, 58, 95, 0.12)`

### Table (Meeting — Compact)

| Property          | Value                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------- |
| `font-size`       | 14px (body), 12px (headers)                                                           |
| `table-layout`    | `fixed` (required for resizable columns)                                              |
| Cell padding      | `6px 6px`                                                                             |
| Header background | `var(--haven-surface)`                                                                |
| Header text       | UPPERCASE, 600 weight, `letter-spacing: 0.3px`, `--haven-text-secondary`              |
| Cell overflow     | `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`                      |
| Border            | `1px solid var(--haven-border)` on all cells                                          |
| Column widths     | Set via `ch` units (e.g., `2.5ch`, `8ch`, `10ch`, `12ch`), resizable via drag handles |
| Min column width  | 60px (20px for index column)                                                          |

**Status row backgrounds** (subtle tints, not solid fills):

- `present`: `var(--haven-bg)` (no tint)
- `missing`: `var(--haven-bg)` + `opacity: 0.55` + `font-style: italic`
- `late`: `color-mix(in srgb, var(--haven-warning-bg) 50%, white)`
- `leftEarly`: `color-mix(in srgb, var(--haven-danger-bg) 50%, white)`
- `returnedAfterLongAbsence`: `color-mix(in srgb, var(--haven-info-bg) 50%, white)`
- `guest`, `unmatched`: `var(--haven-surface)`

**Status chips in cells**: `display: inline-flex; align-items: center; gap: 5px` with 8px colored dot + text label.

**Column resize handles**: 8px invisible grab zone on right edge of `<th>`, shows `2px border-right: var(--haven-primary)` on hover, `cursor: col-resize`.

### Info Strips (Meeting)

Horizontal metadata bars that show compact key-value information:

```
display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap
padding: 4px 8px
background: var(--haven-surface)
border: 1px solid var(--haven-border)
border-radius: var(--haven-radius)
font-size: 12px
```

Each item: `display: flex; align-items: center; gap: 0.25rem`

- Labels: `--haven-text-muted`, 500 weight
- Values: `--haven-primary`, 600 weight
- Separators: `--haven-border` colored `·` characters

### Result Bars (Meeting)

Simple count line between filters and table content:

```
margin: 6px 0
font-size: 14px; font-weight: 500; color: var(--haven-text-muted)
```

Count number: `font-weight: 600; color: var(--haven-primary)`.
Example: "显示 **18** / 26"

### Pills & Badges (Meeting)

**Status pill** (e.g., waiting room):

```
display: inline-flex; align-items: center
padding: 2px 8px
border-radius: var(--haven-radius-pill)
border: 1px solid [semantic-border]
background: [semantic-bg]
color: [semantic-color]
font-size: 12px; font-weight: 600
```

**Inline action link** (e.g., "N unmatched"):

```
padding: 2px 8px
border: 1px solid var(--haven-primary)
border-radius: var(--haven-radius)
font-size: 14px
```

Hover: fills with `var(--haven-primary)` background.

### Collapsible Filter Panels (Meeting)

Filter panels use a specific compact structure:

**Container**: `border: 1px solid var(--haven-border); border-radius: var(--haven-radius); background: var(--haven-surface)`

**Section bar** (clickable header): `padding: 5px 8px; background: var(--haven-surface)`

- Left: expand icon (9px) + title (13px / 600)
- Right: action buttons (24px squares, 2px gap between them)
- Hover: `background: var(--haven-primary-tint)`

**Name search row**: `padding: 5px 8px; border-bottom: 1px solid var(--haven-border)` — contains search input + sort direction button.

**Chip groups**: Stacked vertically with no gaps. Individual ChipFilter borders removed, only `border-bottom` between groups. Last group has no bottom border. Uses `compact={true}` prop.

### Warning Banners (Meeting)

```
padding: 8px 12px; margin: 8px 0
border-radius: var(--haven-radius)
background: var(--haven-danger-bg)
border: 1px solid var(--haven-danger-border)
color: var(--haven-danger)
font-size: 13px
display: flex; gap: 0.5rem; flex-wrap: wrap
```

### Empty States (Meeting)

```
padding: 12px; margin-top: 8px
border-radius: var(--haven-radius)
border: 1px dashed var(--haven-border)
background: var(--haven-bg)
color: var(--haven-text-muted)
font-size: 14px
```

### Animations (Meeting)

Only one animation permitted: **flash highlight** on data refresh.

```css
@keyframes flash-highlight {
  0% {
    background-color: var(--haven-warning-bg);
  }
  100% {
    background-color: var(--haven-bg);
  }
}
```

Duration: 1.5s ease-out. Applied to the table element on roster refresh.

All other transitions use `var(--haven-transition)` (0.15s ease) for hover/focus states only. No decorative animations.

---

## Per-Column Filters (DataTable)

Filter inputs appear in a second `<tr>` inside `<thead>`, below the column headers.

- Background: `--haven-bg` (white) to differentiate from `--haven-surface` header
- Input: font 13px, padding 5px 8px, 1px border, `--haven-radius-sm` (6px)
- Focus: `--haven-primary` border + `0 0 0 2px rgba(30, 58, 95, 0.12)` shadow
- Placeholder: 12px, `--haven-text-muted`
- Bottom border: 2px solid `--haven-border` to separate from data rows
- Non-filterable columns get an empty `<th>` (no input)

---

## Draggable Filter Chips

Chips in the ChipFilter component are sortable via drag-and-drop.

### Visual indicators:

- **Drag handle** `⋮⋮` always visible on the left of each chip
- Handle color: `--haven-text-muted` at 50% opacity by default
- On chip hover: handle goes full opacity with `--haven-primary` color
- Handle cursor: `grab` (→ `grabbing` when dragging)
- **Color dot** (8px circle) shows the semantic color of the status
- **Count number** in lighter weight after the label

### Drag states:

- Dragging chip: `border-style: dashed`, `opacity: 0.8`, `cursor: grabbing`
- Ghost/shadow: content hidden, subtle placeholder
- Bypass mode: drag handles hidden, chips at reduced opacity

---

## Filter Chip Groups (Sortable Collections)

Multiple chip filter groups can be displayed as a vertically stacked collection. Both chips within a group and groups themselves are drag-sortable.

### Group structure:

Each group is a bordered container with:

1. **Header bar** — background `--haven-surface`, contains (left to right):
   - `⋮⋮` drag handle (`cursor: grab`, `letter-spacing: -1px`, muted; handle-only, group reordering is future scope)
   - `▶/▼` expand button + group title (14px, 600 weight) + count badge (`selected/total` format)
   - Flex spacer
   - Action buttons: **开/关** active-toggle pill, **⇄** reverse, **↺** reset
2. **Body** — flex-wrap chip row with `6px 10px 8px` padding

### Sizing variants:

| Variant       | Chip font | Chip padding | Gap | Use case                   |
| ------------- | --------- | ------------ | --- | -------------------------- |
| Standard (sm) | 13px      | 4px 10px     | 8px | Main Client DataTable      |
| Compact (xs)  | 12px      | 3px 8px      | 5px | Meeting AppBar (347–787px) |

### Group toggle states:

- **On**: toggle pill has `--haven-primary-tint` bg, `--haven-primary` text/border. Chips fully interactive.
- **Off (Bypass)**: toggle pill is gray. Group at 60% opacity, chips grayed out, no drag handles.

### Reset behavior:

The `↺` button in each group header resets that group's chips to their default sort order (as defined in the profile or config). Does not affect other groups.

---

## Column Resize Indicator (Compact Tables)

For compact, space-constrained tables, column widths should be resizable without visible affordances cluttering the default view.

### Visual design:

- **Default**: No visible indicator. `<th>` elements appear as normal.
- **On hover** (right edge of `<th>`): A 2px vertical line appears in `--haven-primary` color.
- The hover zone is a 4px-wide invisible strip at the right border of each `<th>`.
- Cursor changes to `col-resize` on hover.

### Implementation:

```css
th.th-resizable {
  position: relative;
}
th.th-resizable .resize-handle {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  cursor: col-resize;
  background: transparent;
  transition: background 0.15s ease;
}
th.th-resizable .resize-handle:hover {
  background: var(--haven-primary);
}
```

### Rules:

- Only applies to compact tables where column space is scarce
- Do NOT add visible resize bars by default — progressive disclosure only
- The blue line serves as both indicator and drag target

---

## Collapsible Filter Section

When multiple filter groups (Status, Groups, Expected) compete for vertical space, use a two-tier collapse system.

### Architecture:

1. **Section-level collapse** — a top bar with `▶/▼` toggle hides/shows ALL filter groups. When collapsed, a compact summary appears inline (e.g., "3 个组 · 2 启用").
2. **Group-level collapse** — each group independently folds to a single header line. Click group header to expand/collapse.
3. Both tiers coexist without conflict: section collapse takes priority.

### Section bar:

- Background: `--haven-surface`
- Contains: toggle icon + label, optional summary text (muted, 13px), action icon buttons: **↺** reset all, **⊞** expand all, **⊟** collapse all — each 28×28px with `title` attribute for tooltip
- "Reset all" clears the name search input AND resets all chip filters to defaults
- Single row, `10px 14px` padding

### Name/Pinyin search row:

- Sits **between the section bar and chip groups** — not inside any group
- Collapses with the section (inside the `{#if filterSectionOpen}` block)
- Contains: "搜索" label (13px, 500 weight) + text input + inline `✕` clear button
- Input: 14px, `--haven-radius-sm` border radius, `--haven-border` border, focus ring `--haven-primary`
- Clear button: appears only when input has text, positioned absolute inside input
- Compact mode (`compact` prop): no label, just input with shorter placeholder, 13px font, tighter padding

### Group header:

- Full-width `<div>` row with `display: flex; align-items: center; gap: 6px; padding: 8px 12px`
- Left: `⋮⋮` drag handle (`cursor: grab`, muted, handle-only — group reorder is future scope)
- Middle: `<button class="filter-group-expand-btn">` containing `▶/▼` icon + group name (600 weight) + count badge (format: `selected/total`, `--haven-primary-tint` bg)
- Flex spacer pushes actions to right
- Right: `<div class="fg-actions">` with three buttons: **开/关** active-toggle pill, **⇄** reverse, **↺** reset — all with `title` for tooltip
- Active-toggle: pill shape (`border-radius: pill`); when active (`fg-active-on`): `--haven-primary-tint` bg, `--haven-primary` border/text; when inactive: surface/border/muted
- Bypassed groups: entire group at 55% opacity, active-toggle shows "关"

### Group body:

- `flex-wrap` chip row, `6px 14px 12px` padding
- Standard chips with drag handles

### Compact mode:

Compact mode is activated via the `compact` boolean prop on `<ChipFilter>`. It is always used in the Meeting sidebar (347–787px viewport) where vertical space is scarce. A `@media (max-width: 480px)` fallback also applies compact sizing automatically.

**Sizing differences (compact vs default):**

- Header: `5px 10px` padding
- Expand button: 13px font, `gap: 5px`
- Count badge: 11px font, smaller padding
- Action buttons: `22×20px`, `font-size: 11px`; active-toggle: `24px` wide, `10px` font
- Chips container: `4px 10px 8px` padding

**Usage:**

```svelte
<ChipFilter compact={true} ... />
```

### Header layout:

Each ChipFilter group header (`<div class="chip-header">`) contains:

1. `⋮⋮` **drag handle** — cursor grab, muted, handle-only activation
2. **Expand button** (`▶/▼`) + **group title** + **count badge** (`selected/total` format)
3. Flex spacer
4. **Action buttons** (right-aligned): **开/关** active-toggle pill, **⇄** reverse order, **↺** reset group

- **Count badge**: Shows `visibleSelected/visibleTotal` (where visible = post-hideEmptyChips). Background `--haven-primary-tint`.
- **Active-toggle**: Compact pill button. `.is-active` → `--haven-primary-tint` bg/border/color. Inactive → surface/border/muted.
- **Action buttons**: All wrapped in `<Tooltip>` for discoverability. Icon-only at all sizes.
- **Drag handle**: Visual affordance only; group-level DnD wired separately.

### Behavior:

- Section retains its collapsed/expanded state independently of groups
- Groups retain their collapsed/expanded state independently of each other
- "Expand all" / "Collapse all" affect only group-level, not section-level

---

## Download Center (Redesign)

The current floating button approach has critical issues: it blocks SlideOverPanel submit buttons, provides no progress feedback, and is always visible even when idle.

**Scope**: Download Center is MainClient-only. No tight-width/sidebar variant needed. In practice, files prepare quickly and auto-download — the tray mostly serves as a history/status confirmation.

### New approach: Bottom notification bar + header toolbar icon

**Entry point — Header toolbar icon:**

- Small `32×32px` icon button in the app header, not floating
- Shows `↓` arrow icon in `--haven-primary` when active, `--haven-text-muted` when idle
- Activity badge: `--haven-danger` background, white text, 16px circle, positioned top-right
- Badge only visible when there are active items

**Bottom notification bar:**

- Fixed to bottom of viewport, not `position: fixed` floating over content
- Auto-appears when downloads are active
- Manually dismissible via `✕` button
- Height: 40px collapsed, expands upward (push content, not overlay)
- Background: `--haven-surface`, 1px top border

**Collapsed bar contains:**

- `↓` icon in circle (24px, `--haven-primary` bg, white text)
- Status summary text (14px): "2 个文件准备中 · 1 个已完成"
- Spinner (when uploading): 14px ring, `--haven-primary` top border
- Expand `▲/▼` button + close `✕` button

**Expanded tray — file items:**
Each item is a single row with:

- **Status icon** (28px circle):
  - Uploading: spinner ring on `--haven-primary-tint` bg
  - Ready: `↓` on `--haven-primary` bg, white
  - Completed: `✓` on `#dcfce7` bg, green
  - Failed: `!` on `#fee2e2` bg, red
- **Info column**: filename (14px, 500 weight, truncated) + status text (12px muted)
  - Ready status: `--haven-primary` color, "可下载 — 点击开始"
  - Completed status: `--haven-success` color, "已下载 · 请到浏览器查看"
  - Failed status: `--haven-danger` color, error message
- **Action buttons**: ghost xs buttons (Download, Copy, Retry, Remove)

**Tray footer:**

- Background: `--haven-surface`
- Item count (13px muted, left) + clear actions (right)

### Why this solves the problems:

1. **No more floating button** → cannot block SlideOverPanel or any other overlay
2. **Progress spinner** → visual indication something is happening
3. **"请到浏览器查看" inline** → guidance on each completed item
4. **Empty = gone** → no wasted space when no downloads

---

## Tooltips

### Styling

- Background: `#1a1a2e` (matches `--haven-text`)
- Color: `#ffffff`
- Font-size: 13px
- Padding: 6px 10px
- Border-radius: 6px
- Shadow: `--haven-shadow-sm`
- Arrow: 8px rotated square in same background color

### Behavior

- Delay: 500ms before showing (prevents flicker)
- Position modes:
  - **cursor**: follows mouse, offset +10px x/y (for table cells, labels)
  - **bottom**: anchored below element center (for buttons, badges)
  - **top**: anchored above element center (when near bottom edge)
- Dismiss: immediately on mouse leave

### Usage guidelines

- Use for truncated text in compact tables
- Use for icon buttons (always — explain what the icon does)
- Use for status badges that have additional context
- Use for drag-handle "拖动排序" hint
- Do NOT use for elements with visible text labels that are not truncated

---

## Slide-Over Panel Transition

**Exception to the no-animation rule.** Panels slide in/out because spatial movement animation helps the user understand where content came from.

```css
/* Opening */
transform: translateX(100%) → translateX(0);
transition: transform 0.25s cubic-bezier(0.32, 0.72, 0, 1);

/* Backdrop */
opacity: 0 → 0.5;
transition: opacity 0.2s ease;

/* Closing: reverse */
```

No other components should use decorative animations. Buttons, badges, dialogs, toasts — all appear/disappear instantly (only `0.15s ease` hover/focus transitions).

---

## Dark Mode (Future)

The token system is dark-mode ready. Implementation approach:

1. Define dark values in `@media (prefers-color-scheme: dark)` or under a `.opus-dark` class.
2. Only swap neutral/structural tokens. Semantic colors stay the same.

| Token                    | Light   | Dark    |
| ------------------------ | ------- | ------- |
| `--haven-bg`             | #ffffff | #1a1a2e |
| `--haven-surface`        | #f5f5f9 | #252540 |
| `--haven-text`           | #1a1a2e | #e2e4ec |
| `--haven-text-secondary` | #3d3d56 | #b0b3c8 |
| `--haven-text-muted`     | #6b7194 | #8688a3 |
| `--haven-border`         | #e2e4ec | #3d3d56 |
| `--haven-primary`        | #1e3a5f | #5b8cc9 |
| `--haven-primary-hover`  | #274b78 | #7aa3d8 |
| `--haven-primary-tint`   | #e8eef6 | #2a3550 |
| `--haven-primary-wash`   | #f4f7fb | #222240 |

Semantic colors (success, warning, danger, info) remain unchanged — they're already chosen for good contrast on both light and dark backgrounds.
