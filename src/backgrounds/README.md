# Escenarios por proyecto y tema

`ProjectBackground` carga únicamente el módulo del proyecto seleccionado por
`REACT_APP_ENVIRONMENT_APP_PROJECT`. No usa las copias de branding generadas por
`prepare_target.sh`: cada escena referencia los assets originales de su proyecto.

Un proyecto puede registrar un componente para `light`, para `dark`, o para ambos.
Sin módulo, o sin definición para el tema activo, no se monta ninguna escena ni se
aplica `data-background-scene`. Se conserva el background definido actualmente en
los estilos del proyecto. También se conserva si falla la carga del módulo.

Money on Chain (`moc-v1`) tiene las dos escenas. RIF on Chain (`roc`) conserva sus
fondos actuales hasta que se agregue su módulo.

## Agregar una escena

Crear `src/backgrounds/projects/<project>/index.tsx`. El módulo se descubre
automáticamente al iniciar Vite o compilar; no hay que editar el router ni un
registro central. Vite resuelve el alias `@project-background` al módulo del
proyecto o a una definición vacía. Así tampoco se incluyen escenas ajenas en el
bundle ni en la precaché PWA. Reiniciar Vite al agregar un módulo nuevo.

```tsx
import "./scene.scss";
import type { BackgroundDefinition } from "../../types";

function DayScene() {
    // Puede retornar null si el escenario solo necesita un fondo CSS estático.
    return null;
}

export default {
    themes: { light: DayScene },
} satisfies BackgroundDefinition;
```

En este ejemplo, `dark` continúa usando el fondo actual. Para definirlo después,
agregar `dark: NightScene` (o compartir el componente entre ambos temas).

Los estilos que alteren el fondo o las superficies deben estar limitados al
proyecto y, cuando corresponda, al tema:

```scss
:root[data-background-scene="roc"][data-theme="light"] {
    --surface-background-image: url("../../../assets/projects/roc/branding/day.webp");
}
```

Usar clases propias para decoraciones y animaciones. Mantener las cards opacas y
las decoraciones sin interacción, con `aria-hidden`. Cada escena debe ofrecer una
composición estática con `prefers-reduced-motion`. En mobile el renderer usa una
superficie lisa del tema y no monta la escena ni descarga sus imágenes. Eso es distinto del
fallback al fondo original cuando no existe una definición para el tema.

La escena de MoC mantiene el paisaje fijo en ambos temas, sin parallax. El orden
de capas es: fondo lejano, atmósfera (`z-index: -3`), montañas y edificios (`-2`),
primer plano (`-1`) y contenido. Las imágenes ocultan las animaciones mediante
sus propias siluetas opacas; no se usan máscaras de recorte.
