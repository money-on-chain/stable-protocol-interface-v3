# Skeleton

Local, decorative loading layouts; no requests, timers, wallet logic, or interactive controls. Consumers keep their existing readiness conditions. All 22 former Ant consumers now use this component, including V1.

Choose the layout closest to the loaded content with `variant`: `send`, `exchange`, `combined`, `portfolio`, `operations`, `withdrawals`, `staking`, `performance`, `liquidity`, `lending`, `vesting`, `voting`, `proposal`, `veto`, or `oracles`. These approximate stable structural regions, not wallet-dependent balances or contract-dependent row counts. `text` is reserved for compact inline content.

`rows` controls table/text placeholders (default 4, bounded 1–20). The existing `paragraph={{ rows }}` syntax remains supported. `active` enables shimmer, disabled by the user's reduced-motion preference. Theme colors come from surface/text variables. Root layouts announce a translated loading status; internal shapes are hidden from assistive technology.

`Skeleton.Button` is a noninteractive action placeholder, retaining `active` and `size`. `Skeleton.Block` supplies a shape for more specific compositions. Pass decorative `children` to replace the preset while retaining the loading status and animation:

```tsx
<Skeleton active label={t("common.loadingContent")}>
    <Skeleton.Block style={{ width: "40%", height: 24 }} />
    <Skeleton.Block style={{ height: 120, marginTop: 16 }} />
</Skeleton>
```

Only compose the stable shell of a loading screen. Do not copy domain logic into presets or present placeholders as real amounts/actions.
