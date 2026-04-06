# Haven Design System

The app uses the **Haven "Calm Authority"** design system (`--haven-*` CSS tokens).

## Structure

```
src/designDemo/
├── README.md
├── pages/
│   └── OpusDesignDemo.svelte    # Interactive reference implementation
└── docs/
    └── Opus-DESIGN_SYSTEM_GUIDE.md  # Authoritative design guide
```

## Access

From Main Client home page → **设计系统 / Design System** card, or route `/client/design-system`.

## Key Specs

- 18px body text, 10px button radius
- Deep navy primary `#1e3a5f`, warm neutrals
- No decorative animations (0.15s hover/focus transitions only)
- Meeting viewport: 347–787px (Zoom AppBar sidebar)
- Main Client: 90vw / max-width 1080px, centered
- CSS variable prefix: `--haven-` (defined in `src/app.css`)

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
