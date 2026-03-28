# Design Demo Pages

This folder contains design system demonstration pages from different AI assistants.

## Structure

```
src/designDemo/
├── pages/              # Actual demo page components
│   ├── GrokDesignDemo.svelte
│   ├── QwenDesignDemo.svelte
│   └── TrinityDesignDemo.svelte
└── docs/               # Documentation and guides
    ├── Qwen-DESIGN_SYSTEM_GUIDE.md
    ├── Qwen-DESIGN_SYSTEM_SUMMARY.md
    ├── Qwen-DESIGN_SYSTEM_README.md
    └── QwenDesignTokens.css
```

## Access

All design demos are accessible from the Main Client home page:
- Click the **"设计系统 / Design System"** card
- Use the tabs to switch between Grok, Qwen, and Trinity demos

## Routes

- `/client/design-system` - Main demo page with tabs
- `/client/design-system/grok` - Grok's design demo
- `/client/design-system/qwen` - Qwen's design demo
- `/client/design-system/trinity` - Trinity's design demo

## Features Comparison

### Grok Design System
- Standard font sizes (14px base)
- Traditional button styles
- Basic color system

### Qwen Design System
- **Larger fonts** (16px base) - optimized for readability
- **Professional & clean** - minimal animations
- **Comprehensive tokens** - CSS custom properties throughout
- **Full documentation** - 800+ line style guide
- **Consistent spacing** - 4px grid system
- **Standardized radius** - 6px for buttons/inputs, 12px for cards

### Trinity Design System
- Alternative approach
- Different visual style

## For Developers

When working on the app's design system:
1. Review all three demos to understand different approaches
2. Prefer Qwen's system for consistency and documentation
3. Use the design tokens from `docs/QwenDesignTokens.css` as a reference
4. Follow the guide in `docs/Qwen-DESIGN_SYSTEM_GUIDE.md`

## Migration Notes

The design demos were previously scattered across:
- `src/GrokDesignSystemDemo.svelte`
- `src/QwenDesignSystem.svelte`
- `src/components/mainClient/TrinityDesignDemoPage.svelte`

They have been consolidated into this dedicated folder for better organization.
