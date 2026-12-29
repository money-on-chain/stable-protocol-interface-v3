# Scenes per project and theme

`ProjectBackground` loads only the module of the project selected by
`REACT_APP_ENVIRONMENT_APP_PROJECT`. It does not use the branding copies generated
by `prepare_target.sh`: each scene references its project's original assets.

A project can register a component for `light`, for `dark`, or for both. Without a
module, or without a definition for the active theme, no scene is mounted and
`data-background-scene` is not set. The background currently defined in the
project's styles is kept. It is also kept if the module fails to load.

Money on Chain (`moc-v1`) has both scenes. RIF on Chain (`roc`) keeps its current
backgrounds until its module is added.

## Adding a scene

Create `src/backgrounds/projects/<project>/index.tsx`. The module is discovered
automatically when Vite starts or builds; there is no need to edit the router or a
central registry. Vite resolves the `@project-background` alias to the project's
module or to an empty definition. This also keeps other projects' scenes out of the
bundle and the PWA precache. Restart Vite after adding a new module.

```tsx
import "./scene.scss";
import type { BackgroundDefinition } from "../../types";

function DayScene() {
    // Can return null if the scene only needs a static CSS background.
    return null;
}

export default {
    themes: { light: DayScene },
} satisfies BackgroundDefinition;
```

In this example, `dark` keeps using the current background. To define it later, add
`dark: NightScene` (or share one component between both themes).

Styles that change the background or the surfaces must be scoped to the project and,
where applicable, to the theme:

```scss
:root[data-background-scene="roc"][data-theme="light"] {
    --surface-background-image: url("../../../assets/projects/roc/branding/day.webp");
}
```

Use dedicated classes for decorations and animations. Keep cards opaque and
decorations non-interactive, with `aria-hidden`. Every scene must provide a static
composition for `prefers-reduced-motion`. On mobile, the renderer uses a plain theme
surface and neither mounts the scene nor downloads its images. This is different from
the fallback to the original background when the theme has no definition.

The MoC scene keeps the landscape fixed in both themes, without parallax. The layer
order is: distant background, atmosphere (`z-index: -3`), mountains and buildings
(`-2`), foreground (`-1`) and content. The images hide the animations with their own
opaque silhouettes; no clipping masks are used.
