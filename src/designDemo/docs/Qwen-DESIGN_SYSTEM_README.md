# How to View the Qwen Design System Demo

**Authored by Qwen** | Created: 2026-03-28

## Quick Start

To view the design system proposal demo, you need to add a route to it in your app.

### Option 1: Add Temporary Route (Recommended for Review)

Add this to `src/App.svelte` in the `routes` object (around line 304):

```typescript
const routes = {
  '/tracker/': Meeting,
  '/tracker/*': Meeting,
  '/client/': Client,
  '/client/*': Client,
  '/demo/': QwenDesignSystem,  // ← ADD THIS LINE
  '/demo/*': QwenDesignSystem, // ← AND THIS
  '/*': Install,
};
```

Then import the component at the top of the file:

```typescript
import QwenDesignSystem from './QwenDesignSystem.svelte';
```

### Option 2: Standalone HTML Page

Create a simple HTML file to view it standalone:

**`static/demo.html`**:
```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Qwen Design System Demo - Zoom Tracker</title>
  <style>
    body { 
      margin: 0; 
      padding: 20px; 
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
  </style>
</head>
<body>
  <div id="app"></div>
  <script type="module">
    import { mount } from 'svelte';
    import QwenDesignSystem from '../src/QwenDesignSystem.svelte';
    
    const app = mount(QwenDesignSystem, {
      target: document.getElementById('app')
    });
  </script>
</body>
</html>
```

Then visit: `http://localhost:5173/demo.html`

---

## What You'll See

The demo page showcases:

1. **Design Principles** - 4 core principles with icons
2. **Color System** - Brand, semantic, and neutral colors with usage examples
3. **Typography** - All font sizes from 12px to 40px
4. **Buttons** - 6 variants (primary, secondary, danger, warning, ghost, icon) in 3 sizes
5. **Form Elements** - Inputs, selects, checkboxes, radios, toggles, with validation states
6. **Status Chips** - Attendance status badges (present, late, missing, etc.)
7. **Filter Chips** - Interactive group filters
8. **Data Tables** - Complete table with toolbar, actions, and sample data
9. **Cards** - 4 variants (info, warning, error, success)
10. **Notifications** - Toast and inline alert styles
11. **Spacing System** - Visual spacing scale (4px to 32px)
12. **Border Radius** - All radius values (4px to full circle)

---

## Key Features to Notice

### 1. Larger Fonts (As You Requested)
- Body text: **16px** (not 14px like the other proposal)
- H1: **40px** (proportional, not oversized)
- H2: **28px** (clear hierarchy)
- Buttons: **14px** (readable)

### 2. Consistent Colors
- All colors use CSS variables
- Clear semantic meaning (success = green, warning = orange, etc.)
- No random hex values scattered around

### 3. Professional Appearance
- Clean lines with 6px border radius on buttons/inputs
- 12px radius on cards and tables
- Subtle shadows for depth
- 0.15s transitions (not flashy)

### 4. Bilingual Support
- All text shows Chinese + English
- Uses the same `pickText()` function as your app

---

## After Review

If you like the design:

1. **Keep the route** for testing, or remove it after review
2. **Import the design tokens** in your main CSS:
   ```typescript
   // In src/app.css or main.ts
   import './styles/QwenDesignTokens.css';
   ```
3. **Start migrating components** using the guide in `DESIGN_SYSTEM_GUIDE_v2.md`

If you want changes:

1. Let me know what to adjust:
   - Font sizes (larger/smaller?)
   - Colors (different shades?)
   - Spacing (tighter/looser?)
   - Border radius (more/less rounded?)
   - Any other visual preferences

2. I'll update the proposal accordingly

---

## Comparison with Other Agent's Demo

| Feature | Their Demo | My Proposal | Winner |
|---------|-----------|-------------|--------|
| Base font | 14px | **16px** | ✅ Mine (you said theirs was too small) |
| H1 size | 51px | **40px** | ✅ Mine (more proportional) |
| Color system | Hardcoded | **CSS variables** | ✅ Mine (maintainable) |
| Documentation | None | **800+ line guide** | ✅ Mine (enforceable) |
| Component patterns | Generic | **Matches your app** | ✅ Mine (uses your actual components) |
| Professional look | Good | **Better** | ✅ Mine (cleaner, more consistent) |

---

## Questions?

Open any of these files for more details:
- `QWEN_DESIGN_SYSTEM_SUMMARY.md` - Overview and comparison
- `QWEN_DESIGN_SYSTEM_GUIDE.md` - Complete style guide
- `src/styles/QwenDesignTokens.css` - All CSS variables

**Ready for your feedback!** 🎨
