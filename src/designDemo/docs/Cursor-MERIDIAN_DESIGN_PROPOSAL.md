# Cursor Meridian — Design Proposal (Draft)

**Status:** proposal for comparison — not final law until product owner confirms.  
**Author:** Cursor assistant (this chat).  
**Live preview:** Main Client → Design system demos → **Cursor Meridian** (`/client/design-system/meridian`).

## Purpose

Give operators a **readable, calm, professional** Chinese-first admin UI. Fix inconsistencies (mixed radii, mixed button styles, contrast bugs like light-on-light text) by defining **one grammar**: tokens, radii families, button roles, and minimum type sizes.

## Principles

1. **Readable first** — Default body **18px**; tables and form controls **≥16px**. Do not use tiny body text for primary data.
2. **Two radius families** — Controls (button, input, select, small panels): **10px**. Cards and large sections: **14px**. Status and filters: **pill** (full border-radius).
3. **One primary per region** — Only one filled primary button per visual group; secondary = outline; tertiary = ghost/text; danger = outlined red, not a big red fill for non-destructive actions.
4. **Predictable contrast** — Light surfaces + dark text by default. Input fields are **white** with dark text and a **indigo** focus ring. Treat unexpected contrast as a bug.
5. **Quiet motion** — No decorative animation; **focus/hover** only, short duration.

## Brand & neutrals (Meridian tokens)

| Token | Value | Usage |
| --- | --- | --- |
| `--mr-primary` | `#3730a3` | Primary actions, focus ring hue |
| `--mr-primary-hover` | `#312e81` | Primary hover |
| `--mr-primary-soft` | `#eef2ff` | Selected chips, soft highlights |
| `--mr-text-strong` | `#0f172a` | Titles, primary labels |
| `--mr-text` | `#475569` | Body |
| `--mr-text-soft` | `#64748b` | Meta, captions |
| `--mr-border` | `#e2e8f0` | Default borders |
| `--mr-border-strong` | `#cbd5e1` | Inputs, stronger separation |
| `--mr-surface` | `#ffffff` | Cards |
| `--mr-surface-muted` | `#f8fafc` | Table chrome, nested panels |
| `--mr-bg` (page) | `#f4f6fb` | Demo/page backdrop |

Semantic (status only): success `#047857`, warning `#b45309`, danger `#b91c1c`, info `#1d4ed8`, each with a soft background variant for chips and alerts.

## Typography

| Role | Size | Weight |
| --- | --- | --- |
| H1 | 2.5rem (40px) | 700 |
| H2 | 1.75rem (28px) | 700 |
| Body | 1.125rem (18px) | 500 |
| Table / control text | 1rem (16px) | 500 |
| Eyebrow / section kicker | ~0.8125rem, uppercase | 700 |

**Stack:** `Segoe UI`, `PingFang SC`, `Microsoft YaHei`, `Noto Sans SC`, system-ui, sans-serif.

## Components (target classes)

Prefix **`mr-`** for Meridian-scoped utilities in the demo; if adopted globally, map to shared components (`Button`, `Field`, `Card`, `DataTable`).

- **`mr-btn-primary`** — Filled indigo; one per section.
- **`mr-btn-secondary`** — White + border.
- **`mr-btn-ghost`** — Text/transparent for tertiary.
- **`mr-btn-danger`** — Outlined + red text; destructive only.
- **Inputs** — White bg, `--mr-text-strong` text, 10px radius, indigo focus: `box-shadow: 0 0 0 3px rgba(55, 48, 163, 0.2)`.
- **Status chips** — Pill, semantic soft bg + matching text; not full-width row paints.

## Migration order (when you adopt)

1. Fix **global base** (`app.css` / app shell): stop accidental theme flips; ensure default text/background is consistent for the client area.
2. Extract **tokens** to a single CSS file or `:root` scope used by Main + Meeting clients.
3. Refactor **shared components** (DataTable, SlideOverPanel, ConfirmDialog, ClientSecondaryPage) to use tokens.
4. **Page pass** — Remove one-off radii and colors; verify Chinese labels at chosen sizes.

## Relationship to other demos

- **Codex Atlas** — Blue primary, 17px body, 12px control radius. Meridian pushes **larger type** and **indigo** brand, **10px** controls / **14px** surfaces.
- Compare side-by-side in Design system tabs; pick one direction (or merge tokens), then promote the chosen doc to the **binding** `DESIGN_SYSTEM_GUIDE` for agents.

## Next step

After you confirm Meridian (or a merged spec), replace this file with a version marked **CANONICAL** and file tasks to apply tokens across `src/components/**`.
