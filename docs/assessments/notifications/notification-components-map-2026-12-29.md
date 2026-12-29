# Alternativas de notificación fuera del sistema nuevo — MOC / ROC

Documento de evaluación y diagnóstico, 2026-12-29. Complementa [el inventario de emisores](notifications-audit-2026-12-29.md).

## Estado de trabajo — actualizado 2026-12-29

Bitácora: [cambios, evidencia y verificaciones](notifications-worklog.md).

| ID | Trabajo | Estado | Criterio para cerrarlo |
| --- | --- | --- | --- |
| AUD-01 | Inventario y clasificación por familias | Terminado | Emisores/callbacks relevados, piezas internas excluidas del recuento. |
| CLEAN-01 | Comprobar y retirar huérfanos (sección 2) | Terminado en working tree; pendiente de commit propio | Tres componentes sin consumidores retirados, estilos exclusivos limpiados; TypeScript y build MOC V1 correctos. |
| SIMP-01 | Sustituir wrappers activos RPC/vesting por uso directo de AppNotification | Pendiente | Conservar ubicación, persistencia y callbacks actuales; compartir configuración sin agregar otro componente visual. |
| MIG-01 | Unificar advertencias InlineWarning de oráculos | Pendiente | Mismos tres montajes/condiciones, presentación AppNotification inline y sin eventos globales duplicados. |
| MIG-02 | Unificar banners de migración TP/RIFPro | Pendiente | Ambos banners usan el renderer común; CTA abre el mismo diálogo; autorización y migración se conservan. |
| MIG-03 | Unificar errores de LiquidityMiningClaims | Pendiente | Ambas variantes de error usan presentación inline común; conserva datos anteriores/tabla vacía; sin toasts repetidos por polling. |
| VAL-01 | Sustituir alert nativo de importe en staking | Pendiente | Feedback contextual accesible de monto inválido, sin abrir wizard ni generar historial innecesario. |
| DEC-01 | Revisar cuatro familias de feedback de operaciones | Por definir | Clasificar mensajes vs formulario/progreso y acordar alcance antes de reemplazar. No es migración automática de todos los modales. |

**Próxima simplificación acordada:** SIMP-01. MIG-01 sigue como candidato de migración visual posterior. Esta lista registra pendientes; no los da por implementados ni amplía por sí sola la tarea actual.

## Qué estamos contando

Este mapa cuenta **familias de UI que comunican avisos sin usar nuestro sistema nuevo**, no todos los archivos que intervienen en una notificación. Los componentes internos de Notifications quedan fuera. Las piezas de una misma funcionalidad se agrupan bajo esa familia.

Resultado: **3 familias activas con presentación propia de avisos**, más **1 renderer legacy que se confirmó huérfano y ya fue eliminado**. Por separado hay **4 familias de feedback de operaciones** que no son simples notificaciones; sus piezas se agrupan más abajo y requieren decidir qué parte unificar. También se registra un alert nativo aislado.

“No usa el sistema nuevo” se refiere a cómo se presenta ese bloque de aviso, no a que todo su flujo esté desconectado: por ejemplo, un modal de staking puede tener feedback local y además emitir un toast con el sistema nuevo.

## 1. Avisos activos con presentación propia: candidatos a unificar

| Familia | Componente principal y partes | Para qué se usa / dónde | Qué reemplazar |
| --- | --- | --- | --- |
| Advertencias de oráculos | [InlineWarning](../../../src/components/InlineWarning/index.tsx) + su Styles.scss; usado dentro de OracleSetup y CoinPair. | Registro de oráculo ausente o stake insuficiente. Tres montajes: uno en configuración de oráculo y dos en la pantalla de pares. Son usos de un mismo componente, no tres componentes. | La presentación de la advertencia por AppNotification inline warning, conservando condiciones y ubicación contextual. |
| Avisos de migración de tokens | [ModalTokenMigration](../../../src/components/TokenMigration/Modal/index.tsx) y [RifProMigration](../../../src/components/RifProMigration/index.tsx). Ambos tienen un banner propio NotificationMigration; ese nombre es una clase CSS, no otro componente. | En ROC, saldo legacy TP o RIFPro disponible: anuncia migración y ofrece abrir el diálogo correspondiente. Dos variantes de la misma familia. | Solo el banner de aviso por AppNotification inline con CTA. Conservar los diálogos, autorización, ejecución y reglas de procesamiento dentro del flujo de migración. |
| Error de carga de incentivos | [LiquidityMiningClaims](../../../src/components/Tables/LiquidityMiningClaims/index.tsx) contiene dos bloques role=alert; no existe un componente adicional para cada bloque. | En incentivos de MOC V1, API ausente/error: mensaje en tabla vacía o encima de datos anteriores. Dos variantes del mismo estado de error dentro de una tabla. | El bloque de error por la presentación inline común. Conservar tabla, estados de carga/datos anteriores y evitar generar un toast en cada refetch. |

Estos son los **candidatos más claros de sustitución visual**. No requieren inventar otro centro ni trasladar todo a flotantes: el sistema nuevo también admite avisos inline.

## 2. Huérfanos comprobados y eliminados

Limpieza realizada el 2026-12-29 después de revisar referencias en el repositorio,
exports y mecanismos de carga dinámica:

- `components/Notification/index.tsx` (`NotificationBody`) y su `Styles.scss`.
- `components/Notification/W3ErrorAlert/index.tsx` y su `Styles.scss`.
- `components/Notification/TestRpcError/index.tsx`, botonera de prueba sin consumidores.
- Regla global `.notification-container-warning`, usada solo por el renderer retirado.

Resultado: cinco archivos eliminados, un estilo global actualizado y 327 líneas retiradas. Pasaron TypeScript, build de producción MOC V1 en contenedor y diff --check. No se ejecutó una prueba de wallet ni build ROC independiente para esta limpieza. El cambio sigue sin commit propio al registrar esta actualización.

Se conservan `RpcErrorAlert` y `VestingStatusAlert`, que sí tienen montajes activos
y utilizan AppNotification. Los archivos eliminados siguen recuperables en Git.
Las rutas anteriores se documentan como referencias históricas, no enlaces vivos.

## 3. Feedback propio dentro de operaciones: agrupar por flujo

Estas familias muestran estados o avisos, pero también gestionan contexto, datos, firmas o pasos. No equivalen a varios sistemas de notificación independientes. La decisión es qué bloque visual puede reutilizar AppNotification, sin sustituir todo el flujo por una tarjeta.

| Familia / unidad a revisar | Partes que pertenecen a ella | Qué comunican | Alcance de una posible unificación |
| --- | --- | --- | --- |
| Resultado de operaciones de staking, vesting, oráculos y gobernanza | [OperationStatusModal](../../../src/components/Modals/OperationStatusModal/OperationStatusModal.tsx), [VotingStatusModal](../../../src/components/Modals/VotingStatusModal/VotingStatusModal.tsx) y [VetoStatusModal](../../../src/components/Modals/VetoStatusModal/VetoStatusModal.tsx) son variantes de modal de estado. Sus iconos, textos y CopyAddress son partes internas. | Firma, pendiente, éxito/error y hash. Las variantes de gobernanza añaden propuesta/sentido del voto o contexto de veto. Se montan desde Stake, WithdrawV2, Vesting, OracleSetup/CoinPair y flujos de voto/veto. | Unificar el bloque de mensaje/resultado y evaluar evento final al centro. Mantener modal/contexto y cierre. Evitar duplicar resultado en modal y toast sin criterio. |
| Confirmación, autorización y resultado de exchange/send | [ConfirmOperation](../../../src/components/ConfirmOperation/index.tsx) incluye [TXStatus](../../../src/components/ConfirmOperation/TXStatus/index.tsx) y usa el flujo de [AllowanceDialog](../../../src/components/Allowance/index.tsx). [ExchangeOptionsModalV1](../../../src/components/Modals/ExchangeOptionsModalV1/index.tsx) es la variante V1. El wizard StakingOptionsModal también mantiene pasos locales de autorización. | Avisos de firma, espera, confirmación y error dentro de un proceso de operación. TXStatus es una parte del resultado, no un sistema separado. Allowance además guarda hashes para el recovery nuevo. | Estandarizar mensajes inline y, donde convenga, eventos de resultado. Conservar formularios, importe/alcance de autorización, firmas y ejecución. Los errores toast que ya emite StakingOptionsModal están integrados y no son una alternativa a reemplazar. |
| Préstamos: resúmenes, validación y progreso | [OperationNotice](../../../src/components/LendingBorrowing/MiniComponents/OperationNotice/index.tsx) se reutiliza en 7 formularios. [OperationProgressModal](../../../src/components/LendingBorrowing/OperationProgressModal.tsx) contiene [OperationProgressList](../../../src/components/OperationProgressList/OperationProgressList.tsx); useLendingBorrowingActions maneja pasos/errores. Todo pertenece al flujo lending. | OperationNotice combina resumen de intención, datos calculados y algunas validaciones. Modal/lista representan espera, firma, pasos completados/fallidos y hash. | Separar resúmenes normales de auténticas advertencias. Estas últimas y resultados pueden usar el renderer común. Conservar la lista de pasos, cancelación/cierre y dueño de la ejecución. |
| Migración: estados internos del diálogo | [Swap](../../../src/components/TokenMigration/Swap/index.tsx) es parte de ModalTokenMigration; los estados internos de RifProMigration pertenecen a su propio diálogo. No son avisos adicionales al banner de la sección 1. | Autorización, firma, espera y resultado/error de migración. | Unificar mensajes si corresponde. No sustituir el diálogo ni confundir el CTA que lo abre con la ejecución de la transacción. |

### Aviso aislado dentro de staking

[Staking/Stake.tsx](../../../src/components/Staking/Stake.tsx) usa `alert("Please fill amount you want to stake")` cuando el importe no es positivo. Es una llamada nativa dentro del formulario, **no otro componente**. Sustituirla por validación contextual o AppNotification inline; no hace falta un evento histórico por cada importe inválido.

## 4. Qué NO se cuenta como alternativa pendiente

### Wrappers ya integrados, pendientes de simplificar

| Wrapper / uso | Situación actual |
| --- | --- |
| RpcErrorAlert | Ya renderiza AppNotification center. SIMP-01: sustituir el wrapper por uso directo con configuración compartida, manteniendo error persistente, diagnóstico y reintento. |
| VestingStatusAlert | Ya renderiza AppNotification inline ON/OFF. SIMP-01: sustituir el wrapper por uso directo, conservando estado/dirección y la acción actual de vesting/configuración. |
| NetworkGuard | Ya renderiza AppNotification inline para red incorrecta/cambio de red. |
| UpdateToast | Ya renderiza AppNotification inline para nueva versión PWA, pese a su nombre. |
| Salud, precio inválido y veto de los layouts | Ya usan AppNotification center; son emisores, no componentes alternativos. |
| Error de conexión de WalletProviders y errores toast de StakingOptionsModal | Ya llaman notify; se excluyen del recuento de alternativas. |
| W3ErrorAlert | Huérfano comprobado y eliminado junto con sus estilos exclusivos. |

Que estén dentro de la carpeta singular `Notification` no significa que sigan usando la UI vieja: importa su implementación, no el nombre del directorio.

### Piezas internas del sistema nuevo

AppNotification, BaseAppNotification, provider/context, NotificationCenter, GlobalNotificationCenter, mazo flotante, campanita, fila de historial, glow, recovery y herramientas DEV **son partes de un mismo sistema**. No se listan como candidatos ni se suman al número de componentes por reemplazar.

### Feedback contextual que no es una notificación global

- CopyButton + Tooltip + región status forman una única familia de confirmación de copia. Mantener local; no llenar historial de copias.
- Errores asociados a campos de importe, destinatario o slippage siguen siendo validaciones de formulario. Evaluar presentación contextual, no convertirlos automáticamente en toasts.
- NotConnected y Skeleton son gating/placeholder/carga, no componentes de aviso a reemplazar.
- TestRpcError fue eliminado en CLEAN-01. NotificationDevTools y /componenttest siguen siendo herramientas o ejemplos, no familias de notificación productiva.

## 5. Ant Design y criterio de trabajo

No se encontraron imports activos de Ant Design, dependencia directa antd ni llamadas a notification/message de Ant en el código auditado. Las menciones en comentarios/documentación remiten a migraciones previas.

El trabajo concreto sería empezar por las tres familias de la sección 1, dar por cerrada la limpieza de huérfanos y luego decidir qué mensajes de los flujos de operación se estandarizan. **No son 38 componentes que haya que sustituir**: aquel recuento mezclaba infraestructura, consumidores y partes internas.

## 6. Fuentes, verificación y conservación

Relevamiento estático de `src` para MOC V1/ROC. Los montajes y condiciones detalladas se consultan en el inventario anterior; no se ejecutaron transacciones. Los enlaces apuntan a las unidades que deben revisarse juntas. El relevamiento es estático; la limpieza CLEAN-01 sí se aplicó posteriormente y se registra arriba y en la bitácora. Las migraciones MIG-01 a MIG-03 siguen pendientes.

Documento de evaluación versionado en `docs/assessments/notifications/`, separado de datos y configuración de la aplicación. No se importa ni consume en runtime.
