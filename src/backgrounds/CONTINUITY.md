# Continuidad — escena MoC (rama background)

## Restricciones

- Trabajar en `background`. No modificar `bproestimated`. Sin commit ni push.
- Escenarios independientes por proyecto y tema. ROC usa sus fondos originales;
  no inventar su escenario. Fallback al fondo original cuando falta una definición.
- Paisaje fijo, sin parallax y sin máscaras. Z: fondo, atmósfera -3, montañas -2,
  primer plano -1, UI. Superficies opacas. Mobile/reduced-motion estáticos.

## Pedido activo

Pasar el ovni y la abducción al tema oscuro. En claro, una cápsula de reentrada:
entrada diagonal con estela naranja, desaparición de la estela, breve caída libre,
despliegue del paracaídas con pequeño tirón y descenso lento balanceado. No depende
de puntos particulares de las montañas. Mantener toda la acción en los laterales,
detrás del paisaje y las cards.

## Código y assets

- `src/backgrounds/ProjectBackground.tsx`: selecciona proyecto/tema y activa atributo.
- `vite.config.ts`: alias @project-background selecciona solo el módulo del proyecto.
- `src/backgrounds/projects/moc-v1/index.tsx`: decoración y grupos de animación.
- `src/backgrounds/projects/moc-v1/scene.scss`: escena MoC completa y keyframes.
- `src/assets/projects/moc-v1/branding/`: fuentes de assets, referenciadas directamente.
- `src/backgrounds/README.md`: contrato de configuración y fallback.

El ovni tiene grupo de llegada/salida + grupo de flotación común para nave/haz/
persona; pulsación local de rayos; ascenso lineal de 9 s; flotación local, blur y
escala 0.78 → 0.2 de la persona. Alterna lados entre visitas y el haz mide 100vh.
Conservar esos ajustes aprobados al moverlo de tema.

## Estado al iniciar esta iteración

- Arquitectura de escenarios, fallbacks, builds y TypeScript de MoC/ROC verificados.
- Sin parallax ni máscaras; capas fijas comprobadas en ambos temas.
- Ovni todavía en claro. Cápsula todavía sin implementar.
- Siguiente paso: mover ovni a oscuro, crear sprite de cápsula y animación CSS;
  verificar etapas en notebook, desktop y pantalla grande, ambos temas y mobile.

## Verificación útil

`npm run build:moc-v1-testnet`, `npm run typecheck:moc-v1`.
ESLint de `src/backgrounds`, `src/index.tsx`, `vite.config.ts`.
Pruebas de navegador transitorias en `/tmp/moc-check.cjs`; no asumir su contenido,
fue reutilizado en varias iteraciones. Chrome está instalado en /Applications.
Vite MoC suele estar en localhost:5173. Preparar ROC cambia las copias comunes:
restaurar MoC al finalizar con `bash prepare_target.sh moc-v1`.

## Progreso de esta iteración

Nota creada antes de modificar la implementación. Actualizar esta sección con el
asset generado, el estado real y cualquier verificación pendiente antes de cerrar.

### Implementación en curso

- Ovni renombrado a `.moc-ufo-encounter` / `.moc-ufo-craft` y habilitado solo en
  oscuro. Conserva grupos, alternancia, haz completo, ascenso lineal y flotación.
- Cápsula implementada en claro con sprite WebP + paracaídas SVG y animaciones CSS.
- Sprite generado con herramienta integrada imagegen:
  `/Users/leohans/.codex/generated_images/01a2847f-6e64-7691-9863-7814bf7f171d/exec-e1bfff8b-64bf-4025-bb82-51f5f7e667d4.png`
- Asset final: `src/assets/projects/moc-v1/branding/moc-reentry-capsule-v1.webp`.
- Ciclo de 76 s, desfase -48 s. Entrada 66–71%, caída libre 71–72%, paracaídas
  72–74.5%, descenso lento hasta 96%. Paisaje continúa fijo y sin máscaras.
- Pendiente al escribir este checkpoint: inspección visual de etapas en tres
  tamaños, visibilidad por tema, mobile/reduced-motion, lint/TypeScript/build final.

### Corrección solicitada: anclajes y apertura por altura

- Se reemplazaron SVG/paracaídas y sprite HTML separados por un solo SVG con
  coordenadas compartidas. Imagen de cápsula x=38,y=100,w=24,h=24; extremos inferiores
  de cuerdas x=47..53,y=100. El grupo de despliegue escala alrededor de (50,100).
- Jerarquía: trayectoria → actitud de reentrada → péndulo (pivote en la campana) →
  despliegue/cuerdas + cuerpo (imagen y plasma juntos, con un ligero desfase angular).
- La estela ya no tiene una traslación o giro independiente del cuerpo.
- Apertura vinculada a clamp(220px,38vh,620px), en vez de Y fija de 120 px.
- Referencia de movimiento: NASA, Linear Analysis of a Two-Parachute System
  Undergoing Pendulum Motion: https://ntrs.nasa.gov/citations/20200002641
- Pendiente tras esta corrección: verificación visual final de SVG y apertura
  proporcional en 1366x768,1920x1080,2560x1440; lint/typecheck/build finales.

### Últimos ajustes visuales pedidos

- Estela: eliminada la cuña triangular. Ahora plasma corto de tres trazos curvos,
  gradiente, blur SVG local y fluctuación pequeña; sigue dentro del grupo del cuerpo.
- Paracaídas: despliegue rápido entre 72.2–72.4% (152 ms), rebote de tensión hasta
  72.9%. Punto de inflado siempre (50,100), anclado al cuerpo. Ya no crece lentamente
  durante más de un segundo. Tirón común de 2 unidades en el grupo de actitud.
- Pendiente: ejecutar pruebas de anclaje/viewport y revisar visualmente plasma e
  inflado actualizado. Recompilar final después de estos cambios.

### Timing de frenado corregido

Se eliminaron los tramos de frenado 71–72–74%. La caída libre ahora es un único
tramo lineal hasta 72.2%, exactamente cuando comienza el inflado. El frenado dura
hasta 72.9%, con curva que iguala aproximadamente la velocidad de entrada y la
del descenso lento posterior. Apertura: max(220px,38vh), sin tope que la adelante
en ventanas altas. Verificar velocidad numéricamente antes/después de 72.2%.

## Estado actual — implementación verificada

- Ovni y abducción: solo oscuro. Cápsula de reentrada: solo claro.
- SVG único con anclajes compartidos. Error medido entre cuerdas/cápsula y
  plasma/cuerpo menor a 0.00001 px en las etapas probadas.
- Plasma corto, curvo y difuso revisado en acercamiento; ya no es una cuña rígida.
- Caída constante hasta 72.2%, inflado principal de 152 ms, rebote hasta 72.9%.
  El frenado comienza en el inflado, no antes. Medido en 768/1080/1440 px de alto.
- Apertura proporcional alrededor de 38% del viewport, sin límite superior fijo.
- Descenso posterior lento, péndulo alrededor de la campana y desfase angular
  pequeño del cuerpo. No hay parallax ni máscaras del paisaje.
- Verificados 1366x768, 1920x1080 y 2560x1440, ambos temas; mobile y movimiento
  reducido ocultan las animaciones. Sin errores de carga ni overflow horizontal.
- Build MoC, TypeScript, ESLint y diff --check correctos. Advertencias ya existentes
  en build (chunks/dependencias y remove_build.sh) no se modificaron.
- No hay etapas técnicas pendientes conocidas; queda la revisión visual del usuario.
  No se hizo commit ni push. Rama background, bproestimated sin modificar.

### Cómo continuar

Leer primero este archivo y `src/backgrounds/README.md`. La nota conserva también
checkpoints históricos: esta sección es la fuente del estado más reciente.
Los ajustes visuales se hacen en `projects/moc-v1/index.tsx` y `scene.scss`.
La prueba transitoria completa está en `/tmp/moc-reentry-regression.cjs`; el último
`/tmp/moc-check.cjs` solo genera acercamientos de plasma. No asumir que esos archivos
temporales sigan disponibles. El log completo está en `/tmp/moc-reentry-check.log`.

### Asset de cápsula

Generado con imagegen integrada, luego recortado y convertido a WebP de 120 px
de ancho (aproximadamente 5.4 KB). Ruta final:
`src/assets/projects/moc-v1/branding/moc-reentry-capsule-v1.webp`.
El paracaídas, las cuerdas y el plasma son SVG nativo animado, no están en el bitmap.

Prompt utilizado:

+Use case: stylized-concept. One isolated returning space capsule sprite, upright, for a tiny daytime animation in the supplied painted teal landscape. Compact rounded conical cream/sage aeroshell, wide dark petroleum heat-shield base, one muted orange horizontal accent and tiny aqua window. Clearly an atmospheric reentry crew capsule, NOT a lunar lander, NOT a rocket, no legs, no wings. Front three-quarter view, readable at 24 pixels wide. Match reference restrained painted illustration style and teal/ochre palette. Genuine transparent background, clean tight silhouette. No parachute, no ropes, no flames, no smoke, no exhaust, no shadow blob; these are separate animated layers. No lettering, logos, insignia, numbers or watermark.

### Cambio posterior: mobile liso

Mobile (ancho <=768px o puntero táctil sin hover, incluyendo horizontal) usa una
superficie lisa clara/oscura, sin montar la escena ni descargar sus imágenes.
Implementación compartida en ProjectBackground.tsx y mobile.scss. Al ampliar a
desktop se restaura la escena. Proyectos/temas sin definición conservan el fallback
original. Reduced-motion en desktop mantiene la composición estática del escenario.

Verificación mobile final: 390x844 y 844x390, claro blanco rgb(255,255,255),
oscuro rgb(18,21,26), background-image none, ningún nodo de decoración y cero
requests de tipo image para la escena. Al pasar a 1366x768 se recupera la escena.
Build, ESLint y TypeScript correctos. El usuario pidió texto de commit en inglés,
no ejecutar el commit. Se mantiene sin commit ni push.

### Apariciones aleatorias

Las visitas ahora las programa `projects/moc-v1/useSkyVisit.ts`: primera espera
6–12 s; después de cada secuencia, pausa aleatoria de 25–55 s. Cada visita elige
lado con probabilidad 50/50 (puede repetirse). Solo se monta el evento del tema
activo y todas sus fases CSS se reproducen una vez con desfase sincronizado.
UFO: offset -36 s sobre 60 s; cápsula: -49.4 s sobre 76 s. El evento animationend
del contenedor raíz programa la siguiente visita; eventos de hijos se ignoran.
Se cancelan timers/visitas al cambiar de tema, ocultar pestaña o activar movimiento
reducido. Mobile sigue sin montar escena. Sin cambios en el paisaje ni en sus capas.
