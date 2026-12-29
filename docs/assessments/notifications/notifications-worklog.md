# Bitácora de consolidación de notificaciones — MOC / ROC

Inicio de la bitácora: 2026-12-29. Rama de trabajo: `notifications-v2`.

## Cómo mantenerla

Agregar una entrada por cambio terminado, con su alcance, comprobaciones y resultado. Distinguir cambios aplicados en el working tree de commits existentes y propuestas todavía pendientes. No registrar una prueba de wallet o revisión visual como realizada si solo hubo análisis estático/compilación.

Documentos relacionados:

- [Mapa de trabajo y pendientes](notification-components-map-2026-12-29.md): qué familias faltan consolidar; contiene estados e IDs de seguimiento.
- [Inventario de emisores](notifications-audit-2026-12-29.md): disparadores, temporizadores, acciones y cobertura por proyecto.

## Estado al abrir esta bitácora

La interfaz nueva y sus refinamientos ya están en el commit `6567c4f2` (`Refine notification stacking and unify notification center interactions`). La limpieza de huérfanos descrita abajo está aplicada y verificada en el working tree, todavía sin commit propio al registrar esta entrada.

### 2026-12-29 — NTF-01 — Base visual y comportamiento compartido

**Estado:** terminado en la etapa anterior; commit de referencia `6567c4f2`.

Se unificó la consulta en la campanita: el mazo flotante presenta novedades y abre el centro, sin otra lista expandible. Las tarjetas se ordenan cronológicamente; se representan la frontal y hasta dos bordes posteriores de 6 px. Cuando hay más, una píldora centrada bajo el mazo abre el centro y muestra la cantidad oculta. Las tarjetas leídas conservan color solo en el icono; las no leídas mantienen tinte y acento. Se reforzaron acciones, cierre, barra de expiración y continuidad entre flotantes/lista. La píldora usa surface-color-4 y surface-shadow-4, definidos en light/dark de los proyectos y tema base.

**Verificación registrada durante esa etapa:** TypeScript, ESLint y compilación de estilos; hubo compilaciones de producción y tests de políticas/almacenamiento en los pasos correspondientes. La revisión visual fue iterativa con capturas aportadas por el usuario. Esto no acredita pruebas end-to-end de firmas ni de todos los escenarios de wallet.

### 2026-12-29 — AUD-01 — Inventario funcional y alcance de la consolidación

**Estado:** terminado, documentación de evaluación (inicialmente local, ahora versionable).

Se relevaron emisores y wrappers de MOC V1/ROC, condiciones, severidad, temporizadores declarados/efectivos, acciones/callbacks, persistencia y resolución. Se separaron casos reales de ejemplos DEV y feedback de operaciones fuera del centro.

El primer catálogo mezclaba piezas internas y consumidores. Se reorganizó por familias, excluyendo las partes del sistema nuevo y agrupando piezas de un mismo flujo. El mapa vigente identifica tres familias de avisos propios pendientes de presentación común; los modales/progreso se evalúan como flujos, no como decenas de sistemas independientes.

**Hallazgos relevantes:** Ant Design no aparece como dependencia directa/import activo de notificaciones en este checkout; varios wrappers ya usan AppNotification; toda acción impide el timeout efectivo; “Continue operation” de DEV solo ejecuta resolve; recovery real cubre aprobaciones guardadas, no todos los workflows.

**Verificación:** búsquedas estáticas y trazado de imports/rutas; enlaces a fuentes comprobados al redactar. No se ejecutaron transacciones.

### 2026-12-29 — CLEAN-01 — Eliminar huérfanos de notificaciones

**Estado:** aplicado y verificado, pendiente de commit propio.

**Pedido:** comprobar huérfanos y retirarlos o apartarlos. Se eligió eliminarlos al confirmar ausencia de consumidores; siguen recuperables en Git.

**Comprobación previa:** búsqueda en el repositorio de nombres de componentes, rutas de importación, JSX, exports y patrones de carga dinámica (import.meta.glob/require.context). No se detectó consumo de estos tres componentes.

**Archivos eliminados:**

- `src/components/Notification/index.tsx` — NotificationBody, renderer propio anterior.
- `src/components/Notification/Styles.scss` — estilos exclusivos del renderer.
- `src/components/Notification/W3ErrorAlert/index.tsx` — wrapper genérico sin montajes.
- `src/components/Notification/W3ErrorAlert/Styles.scss` — estilos exclusivos.
- `src/components/Notification/TestRpcError/index.tsx` — botonera de pruebas sin montajes.

**Estilo global retirado:** regla `.notification-container-warning` de `src/assets/css/global.scss`, utilizada por el renderer eliminado.

**Resultado medido:** cinco archivos eliminados y uno modificado; 327 líneas retiradas. Se conservan RpcErrorAlert y VestingStatusAlert, que tienen consumidores activos. No se creó una carpeta de código para eliminar: habría mantenido en el árbol componentes comprobados como innecesarios.

**Verificaciones completadas:**

- `npm run typecheck`: correcto, incluye módulos de todos los proyectos en src.
- Build de producción MOC V1 testnet con Vite/env-cmd dentro de omoc-workstation: correcto, incluidos service worker/precache; advertencia de tamaño de chunks.
- Búsqueda posterior: sin referencias a NotificationBody/W3ErrorAlert/TestRpcError en src/package.json.
- `git diff --check`: correcto.

No se ejecutó un build ROC independiente ni pruebas de navegador/wallet para esta limpieza. No se añadieron tests que solo comprobaran ausencia de archivos.

**Documentación actualizada:** mapa marca huérfanos como terminados; inventario conserva la foto original e identifica referencias históricas a archivos eliminados. Se agregaron IDs y pendientes concretos para continuar.

## Próximo trabajo propuesto

Seguir el mapa de trabajo: MIG-01 (advertencias de oráculos), MIG-02 (banners de migración) y MIG-03 (errores de incentivos). Estos son pendientes, **no implementados** por el hecho de registrarlos aquí. La revisión de feedback de operaciones y alert nativo se mantiene separada para no cambiar workflows durante una consolidación visual.

### 2026-12-29 — SIMP-01 — Decisión sobre wrappers activos

**Estado:** decisión registrada; implementación pendiente.

RpcErrorAlert y VestingStatusAlert ya usan AppNotification. Se acordó simplificar utilizando directamente la API común, sin un wrapper por tipo de aviso. La configuración repetida puede compartirse como datos o funciones; conservar lógica de negocio, callbacks y comportamiento actual. No se implementó esa sustitución al registrar esta entrada.

### 2026-12-29 — DOC-01 — Publicar la documentación de evaluación con el código

**Estado:** documentos movidos y revisados; pendientes de inclusión en el próximo commit.

Los tres documentos se trasladaron de docs/.local a docs/assessments/notifications. Se añadió un README para distinguir evaluación, diagnóstico y seguimiento de la documentación contractual de APIs y de cualquier dato/configuración de la aplicación. Se actualizaron enlaces relativos, referencias de conservación y la decisión SIMP-01. Las referencias a fuentes ya eliminadas se conservaron como texto histórico sin enlaces rotos.

**Verificación:** comprobación de enlaces locales y ausencia de exclusión Git sobre las rutas nuevas. Este cambio es documental; no modifica código de aplicación ni ejecuta migraciones adicionales.

## Conservación

Documentación de evaluación y seguimiento versionable en docs/assessments/notifications. No contiene datos ni configuración de runtime, y no es importada por la aplicación. Registrar un commit en esta bitácora solo después de comprobar que existe; los estados anteriores son los del momento de cada entrada. La antigua exclusión local de docs/.local no afecta a esta carpeta.
