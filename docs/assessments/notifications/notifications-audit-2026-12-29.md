# Relevamiento de notificaciones — Money on Chain / Rif on Chain

Fecha: 2026-12-29. Rama: `notifications-v2`. HEAD de referencia: `6567c4f2`.
Documento de evaluación y diagnóstico versionado junto al código: no es configuración ni datos de la aplicación, ni una especificación aprobada.

Actualización posterior al relevamiento: se confirmaron y eliminaron NotificationBody, W3ErrorAlert y TestRpcError, con sus estilos exclusivos y la regla global antigua del renderer. Las referencias a esos archivos en el índice son una foto histórica del relevamiento previo a la limpieza, no enlaces vigentes. Las rutas y líneas corresponden a este checkout y pueden cambiar.

Seguimiento actual: [mapa de pendientes](notification-components-map-2026-12-29.md) y [bitácora de ejecución](notifications-worklog.md). El inventario es la referencia funcional inicial; los estados de avance se mantienen en esos documentos.

## 1. Alcance y método

Auditoría estática del código de `src/`: emisores `notify()`, consumidores `AppNotification`, wrappers de alertas, montajes de layouts, callbacks y almacenamiento. Se incluye feedback de operaciones que NO utiliza el componente nuevo, para no confundir cobertura visual con cobertura funcional. No se ejecutaron firmas, transacciones ni pruebas de wallet durante este relevamiento.

Money on Chain activo se configura como `moc-v1`: su router reutiliza `layouts/projects/moc/Skeleton.tsx`, y utiliza ExchangeV1/SendV1/PerformanceV1. Rif on Chain se configura como `roc`. Se distingue código compartido de condiciones que realmente se cumplen en cada proyecto. Flipmoney aparece en el índice para cerrar la búsqueda de emisores compartidos, pero no es el foco de evaluación.

La sección 10 contiene un índice obtenido del código, con enlaces a cada sitio de emisión y a cada montaje de feedback adyacente. Las secciones siguientes documentan su significado y comportamiento efectivo. “Sin temporizador” significa sin autocierre, no ausencia de polling, reintentos o expiración de almacenamiento.

## 2. Contrato efectivo del componente

| Concepto | Comportamiento observado |
| --- | --- |
| `AppNotification` por defecto | `deliveryMode="inline"`: renderiza localmente. No se publica en el provider ni aparece automáticamente en la campanita. |
| `deliveryMode="center"` | Publica `kind="state"`, con placement por defecto: centro global bajo el encabezado. No significa historial/campanita. Al desmontarse, llama `resolve(id)`. |
| `placement="toast"` | Aviso flotante. Orden por publicación/última actualización, más reciente primero; sin prioridad por severidad. Una tarjeta frontal, hasta dos bordes y acceso al centro. |
| `placement="history"` | Solo centro/historial; no aparece en el mazo ni en el centro global. |
| Duración efectiva | `notificationTimeout()` ignora `autoCloseAfterMs` si hay `requiresAction` **o cualquier acción**, incluso un simple enlace. |
| Pausas | Hover/foco en el mazo pausa expiración; los temporizadores de avisos posteriores siguen montados. |
| Cierre flotante | Oculta la presentación; conserva entrada viva/acciones. `markRead`, `dismiss` y `resolve` son operaciones distintas. Abrir la campanita retira las presentaciones; cerrar el panel no las vuelve a mostrar. |
| `lingerMs=4000` | No es un timeout de 4 s de lectura. La infraestructura puede usarlo en `dismiss(id)` sin motivo; hoy el desmontaje de `AppNotification` usa `resolve`, que elimina inmediatamente. |
| Identidad | `groupId ?? id ?? id-generado`. Mismo identificador reemplaza la entrada y la mueve al final; el mazo invierte el orden. No agrupa por color o tipo. |
| Historial automático | Solo toast con título y contenido de tipo string. JSX requiere `record` explícito. Centro global/inline no se guardan automáticamente. |
| Persistencia | `localStorage`, separado por proyecto + chain configurada + cuenta (o public). Máximo 100 hechos y 30 días. Guarda datos, nunca callbacks/JSX; excluye ruta y flags de acción de snapshots. |
| Recarga | No restaura toasts ni callbacks viejos. Solo el piloto de aprobaciones consulta receipts pendientes y genera resultados nuevos. No reconstruye formularios. |
| Acciones | `onClick` ejecuta una función de la aplicación; `href` navega. No hay ejecución de scripts arbitrarios. Cerrar/leer no equivale a ejecutar ni completar la operación. |
| Atención | `attention && requiresAction` produce glow sobre un HTMLElement vivo o el modal actual como fallback. No mueve foco automáticamente. |

Fuentes: `AppNotification.tsx`, `NotificationProvider.tsx`, `notificationPolicy.ts`, `BaseAppNotification.tsx`, `NotificationHistoryRow.tsx`, `storage.ts`, `OperationRecovery.tsx` dentro de `src/components/Notifications/`.

## 3. Inventario completo de emisores de producción del sistema compartido

### N01 — Error de conexión de wallet

- **Lugar:** `components/Providers/index.tsx`, `handleConnect`, catch de `connectAsync`.
- **Aplicación:** MOC y ROC; selector compartido de proveedores.
- **Disparador/tipo:** fallo al conectar wallet; `error`, `role="alert"`. `ConnectorAlreadyConnectedError` se trata como éxito y NO notifica.
- **Texto:** “Failed to connect”; `shortMessage`, luego `message`, luego fallback “Check your wallet and try again.” No clasifica por separado rechazo de usuario, timeout, proveedor ausente o transporte.
- **Superficie/duración:** toast descartable, 10.000 ms efectivos, sin acciones, sin ID/grupo estable.
- **Botones/efectos:** solo minimizar/cerrar o abrir centro; el usuario debe volver al selector para reintentar. El toast no reejecuta `connectAsync`.
- **Historial/resolución:** automático, texto plano; cada error es un evento independiente. Expirar oculta el toast; no prueba que la conexión se haya recuperado.
- **Adecuación:** cubierto; falta decidir si tipificar causas y usar traducciones (texto actual en inglés).

### N02 — Fallo de autorización de staking

- **Lugar:** `components/Modals/StakingOptionsModal/index.tsx`, `setAllowance`, catch de `interfaceStakingApprove`.
- **Aplicación:** MOC/ROC, flujo compartido de staking; no confundir con el piloto `Allowance` de N15.
- **Tipo/texto:** `error`, `role="alert"`, título “Operations”, contenido “Something went wrong! Transaction rejected!”. No discrimina rechazo de firma de otros errores.
- **Superficie/duración:** toast descartable de 10.000 ms; sin acción, sin grupo.
- **Botón/efecto:** no reintento en la notificación; el flujo actualiza pasos locales, y los callbacks onError solo registran consola. El catch no publica un estado estructurado de operación.
- **Historial:** automático; sin hash/ruta de recuperación. **Cobertura visual sí; recuperación persistente no.**

### N03 / N04 / N05 — Cancelar retiro, unstake y retirar staking

| ID | Función y fallo | Texto | Duración y cierre | Acción en toast / efectos externos |
| --- | --- | --- | --- | --- |
| N03 | `CancelWithdraw`: `interfaceStakingDelayMachineCancelWithdraw` rechaza | `global.RewardsError_Title` / `global.RewardsError_Message` | 10.000 ms, descartable | Sin botón de negocio; catch llama además `onConfirm("error", "")`. |
| N04 | `UnStake`: `interfaceStakingUnStake` rechaza | mismas claves | 10.000 ms, descartable | Sin botón de negocio; también actualiza modal de estado con `onConfirm("error", "")`. |
| N05 | `withdraw`: `interfaceStakingDelayMachineWithdraw` rechaza | mismas claves | 10.000 ms, descartable | Sin botón de negocio; también `onConfirm("error", "")`. |

Los tres están en `components/Modals/StakingOptionsModal/index.tsx`, son `error`, `role="alert"`, MOC/ROC y generan historial automático. Sin `groupId`, `record` propio, hash o tracking persistente. El modal de opciones se cierra antes de operar; puede coexistir el toast de error con el modal de estado. Los éxitos y pendientes de estas funciones van por `onConfirm`, NO por `notify()`. `addStake` tampoco emite un toast de éxito ni usa estos cuatro catches: usa recibo y modal de estado.

### N06 — Estado global del protocolo

- **Lugares:** `layouts/projects/moc/Skeleton.tsx`, `protocolNotification`; `layouts/projects/roc/Skeleton.tsx`, `protocolNotification`; auxiliar `helpers/checkStatus.tsx`.
- **Condición:** checker global > 1 con datos de protocolo/balances disponibles. ROC además descarta red incorrecta. Checker evita inferir estado con datos faltantes/error/factores ausentes.
- **Severidad:** MOC utiliza `warning`; ROC utiliza `error`. Texto de título interpolado en inglés “Warning, protocol status is …”; descripción de checker (incluye Partially Operational / Protected Mode).
- **Superficie:** centro global, `kind=state`, `id=protocol-health-alert`, no descartable, sin acciones, sin autocierre, `lingerMs=4000` declarado.
- **Resolución:** desaparece al dejar de cumplirse la condición/desmontar su fuente. No se persiste ni se copia al historial. No debe ocultarse como si fuera un evento pasado.
- **Particularidad MOC V1:** el código compartido consume `contractProtocolStatus` V3, no `contractProtocolStatusV1`. El router documenta que los campos V3 quedan inactivos para MOC V1. No contar esta rama de código como una alerta de salud V1 efectivamente cubierta sin validar integración.
- **Adecuación:** el componente soporta el estado; queda revisar consistencia de severidad y fuente V1.

### N07 — Precio inválido

- **MOC:** `layouts/projects/moc/Skeleton.tsx`, `priceNotification`, `hasInvalidProtocolPriceV1(contractProtocolStatusV1.data, isRetryingPeeks)`.
- **ROC:** `layouts/projects/roc/Skeleton.tsx`, `priceNotValidStatus`, `hasInvalidProtocolPrice` para CA/TP configurados y reintentos de peek.
- **Tipo/texto:** `error`; `notification.priceInvalid.title/text`.
- **Superficie/ID:** centro global, `price-not-valid-alert`; no descartable; sin botón ni timeout. `lingerMs=4000` declarado, no autocierre efectivo.
- **Resolución/historial:** la fuente debe volver a indicar precios válidos; no se persiste. El helper distingue indisponibilidad/transitorios para no acusar inválido sin evidencia.
- **Adecuación:** cubierto como estado persistente; no convertir en toast efímero.

### N08 — Fondos bloqueados por veto y acceso a retiro

- **Lugares:** `vetoNotification` en layouts MOC/ROC; `helpers/veto` (`isSomeTCLockedByVeto`).
- **Condición:** datos de veto/gobernanza/cuenta presentes y monto bloqueado; ROC exige además datos de votingmachine.
- **Tipo/texto:** `warning`, `voting.veto.alert.title/text/cta`.
- **Superficie/ID:** centro global; `veto-withdrawal-alert`; no descartable; sin timeout; `lingerMs=4000` declarado.
- **Acción:** `onClick => navigate("/veto/withdraw")`. **Solo navega**: no firma ni ejecuta el retiro. Resolución depende de estado posterior de contratos/balance.
- **Historial:** no. **Límites por proyecto:** ROC tiene ruta `/veto/withdraw`; el router MOC V1 no la declara y usa campos V3 inactivos en este layout. No afirmar que el CTA sea funcional en MOC V1; requiere revisar activación y ruta antes de migrar.

### N09 — Error RPC / conexión blockchain

- **Lugar:** `components/Notification/RpcErrorAlert/index.tsx`; montado en ambos layouts cuando `rpcError.hasError`. Fuentes: `hooks/useRpcErrorHandler.ts`, `useRpcErrorIntegration.ts` y contexto wallet.
- **Clase/tipo:** transporte/RPC, mensajes de red, timeout y CORS reconocidos por el handler; `error`, `role="alert"`. Contenido JSX incluye descripción localizada, diagnóstico `error.errorMessage` y texto inglés de detección automática.
- **Superficie/ID:** centro global, `rpc-error-alert`, no descartable en estos layouts (no pasan `onDismiss`), sin timeout. `lingerMs=4000` no es autocierre.
- **Acción:** “Retry connection”, callback `void retryConnection()`. Es una operación asíncrona de recuperación de conexión, no una transacción. `isRetrying` existe en wrapper, pero los layouts no lo pasan: el estado loading queda false por defecto.
- **Reintentos:** handler tiene máximo 3 intentos automáticos y base `RETRY_DELAY=2000`, demora multiplicada por intento; además hay chequeos de conectividad, focus/online y restauración. Estos relojes NO son duración de la alerta.
- **Historial/resolución:** no record; JSX no serializado. Desaparece cuando `hasError` se resuelve. Ocultar un aviso no debe llamar `clearRpcError` como sustituto de recuperar red.

### N10 — Wallet en red incorrecta / fallo al cambiar red

- **Lugar:** `components/NetworkGuard/index.tsx`, montado en los layouts.
- **Condición:** conectado y chain real de la wallet distinta de `ALLOWED_CHAIN.id`. Error del cambio se agrega al mismo contenido, no crea otro toast.
- **Tipo/texto:** `error`; claves `notification.networkGuard.*`; `shortMessage/message` de `useSwitchChain` si falla.
- **Superficie/duración:** **inline**, porque NO especifica `deliveryMode="center"`; persistente, sin dismissible ni timeout. `notificationId=network-guard` y `lingerMs=4000` no registran nada en el provider en modo inline.
- **Acción:** `switchChain({chainId: ALLOWED_CHAIN.id})`, `loading=isPending`. Puede pedir cambiar/agregar red en wallet; no firma una operación de fondos. Revisar que `loading` se represente/bloquee correctamente: el render base no lo trata igual que el row del historial.
- **Resolución/historial:** vuelve a red correcta/desconecta; no campanita ni storage. Mantenerlo contextual porque bloquea rutas de negocio.

### N11 — Nueva versión PWA disponible

- **Lugar:** `components/UpdateToast/index.tsx`, montado en ambos layouts.
- **Condición:** `useRegisterSW.onNeedRefresh` activa `show`.
- **Tipo/texto:** `info`, `notification.update.title/content/update`.
- **Superficie:** pese al nombre UpdateToast, **inline** (delivery por defecto), descartable, sin timeout ni historial; ID `pwa-update` no publica en el centro por sí solo.
- **Acción:** `void updateServiceWorker(true)`: activa actualización y puede recargar la aplicación. Es una acción con efecto real sobre el estado de la sesión; no confundir con abrir un enlace.
- **Cierre:** `onDismiss => setShow(false)`; no instala por cerrar. Check de actualización cada 60.000 ms, focus y visibilidad; no es duración del mensaje.

### N12 / N13 — Vesting habilitado / deshabilitado

- **Lugar:** `components/Notification/VestingStatusAlert/index.tsx`. Consumidores en Voting, Staking, Oracles/CoinPair y `components/Vesting`; ver índice exacto.
- **Aplicación:** widget compartido; Staking/Voting lo habilitan para `moc-v1`, `voting` y `roc`; por lo tanto sí participa en esas rutas de MOC V1 y ROC. Oracles/Vesting tienen sus propios montajes, condicionados por sus datos de carga.
- **Variantes:** ambas `info`, inline explícito, no descartables, sin timeout. Habilitado muestra dirección de vesting; deshabilitado invita a habilitar. Claves `vesting.alert.vmEnabled.*` / `vmDisabled.*`.
- **Acción real en AMBAS variantes:** `openWalletSettings` llama `toggleVesting()` y luego `onShowModalAccount()`. No es solo “abrir configuración”: modifica selección de vesting en contexto antes de abrir modal. Si recibe evento, cancela propagación/default.
- **ID/historial:** `vesting-status-alert`; por ser inline no agrupa globalmente, no persiste y no va a campanita. `lingerMs=4000` no aplica como autocierre.
- **Adecuación:** contenido rico y callback soportados. Revisar si togglear inmediatamente es el comportamiento deseado del CTA “editar”.

### N14 — Estado de aprobación pendiente recuperada

- **Lugar:** `components/Notifications/OperationRecovery.tsx`, rama `pending`; fuente `components/Allowance/index.tsx` (`onTransaction => saveApproval`).
- **Aplicación:** provider compartido MOC/ROC, pero solo transacciones que realmente atraviesan el componente `Allowance` y graban un hash. No alcanza staking legacy ni todas las aprobaciones V1 automáticamente.
- **Disparador:** hash pendiente guardado para cuenta/proyecto/red; no se obtiene receipt o RPC no responde. Falta de receipt NO significa fallo.
- **Superficie:** `placement=history`, `kind=event`, `id=groupId=approval:<hash>`, record explícito, `operationStatus=pending`. No define `type`, title/content de superficie ni acciones; textos se guardan en record.
- **Duración:** sin timeout; comprobación en mount, focus, evento `app-approval-updated` y cada 5.000 ms. Evita emitir mismo id/status si ya está anunciado/historial.
- **Botón:** record contiene route de la sesión; el row puede mostrar “Revisar operación” por esa ruta. Navega, no continúa ni firma automáticamente.
- **Retención:** tracking de aprobaciones pendientes no expira en `readApprovals`; el historial general SÍ filtra registros mayores a 30 días. Son dos políticas diferentes.

### N15 / N16 — Aprobación recuperada confirmada / fallida

- **Lugar:** `OperationRecovery.tsx`, rama terminal después de consultar receipt pendiente. Un resultado terminal ya cacheado al iniciar se omite: no genera un aviso accionable antiguo.
- **Tipo:** confirmada `success`; fallida `error`. Textos ES/EN definidos en código (“Review the operation and current conditions before continuing”, etc.).
- **Superficie/ID:** toast descartable, mismo `approval:<hash>`/groupId y mismo record. Estado anterior se reemplaza; no dos eventos paralelos de la misma aprobación.
- **Tiempo declarado:** 10.000 ms en ambos. **Tiempo efectivo: ninguno en AMBOS**, porque ambos tienen un enlace en `actions`. Confirmada además `requiresAction=true`, `attention=true`; fallida no. Esta diferencia entre configuración declarada y efectiva es relevante para decidir UX.
- **Acción:** “Revisar operación”, `href=item.route`. Solo navegación: no invoca firma, script de continuación ni restaura monto/formulario. El éxito real del flujo montado puede avanzar por `onCloseModal(nextStep(...))` en Allowance, pero ese callback NO es el del toast recuperado.
- **Persistencia:** record con título, contenido, tipo y estado; ruta/flags de acción no sobreviven snapshot. Después de recarga, un hecho histórico no tiene por sí solo CTA ejecutable. El link no llama `resolve`; visitar la operación no completa el pendiente semántico.
- **Glow:** necesita un target vivo o modal abierto. Sin ellos no hay superficie a resaltar. No se persiste.

## 4. Feedback visible fuera del sistema nuevo

Estos elementos no son emisores `notify()`. Se incluyen porque responder “el componente cubre todas las notificaciones” exige decidir si deben migrarse o conservar su rol contextual. Ninguno obtiene historial automáticamente.

| ID | Lugar / uso | Condición y contenido | Tiempo | Acción / evaluación |
| --- | --- | --- | --- | --- |
| L01 | `Staking/Stake.tsx`, `onStakeButton` | Monto no positivo: `alert("Please fill amount you want to stake")` nativo | Bloquea hasta aceptar | Solo aceptar; candidato a validación inline, no necesariamente toast. MOC/ROC compartido. |
| L02 | `Modals/OperationStatusModal` | `sign`, `pending`, `success`, `error`; hash copiable en pending/success | Sin autocierre en componente | Cerrar con `onCancel`; usado por Stake, WithdrawV2, Vesting, OracleSetup y CoinPair. No recupera tracking por sí mismo. |
| L03 | `Modals/VotingStatusModal` | Firma, pendiente, éxito/error y contexto de propuesta/voto | Sin autocierre | Cerrar; consumidores Vote, PreVote, Proposals. No publica historial. |
| L04 | `Modals/VetoStatusModal` | Firma, pendiente, éxito/error de veto/retiro | Sin autocierre | Cerrar; consumidores Veto y Veto/Withdraw. ROC tiene rutas; MOC V1 no declara veto. |
| L05 | `ConfirmOperation/index.tsx` + `TXStatus` | Estado de envío/exchange V3: SIGN/WAITING/CONFIRMED/ERROR y datos de operación | Sin autocierre de notificación | Flujo de confirmación/contrato y cierre del modal; preservar semántica de firma separada de avisos. |
| L06 | `Modals/ExchangeOptionsModalV1/index.tsx` | Flujo de exchange/send V1: aprobación, firma, pendiente, éxito/error; `onConfirm` comunica resultado | Sin timeout de notificación | Acciones del wizard ejecutan operaciones; no hay emisor global de cada resultado. Importante para cobertura efectiva de Money on Chain. |
| L07 | `Allowance/index.tsx` | SUBMIT/SIGN/WAITING/ERROR, allowance exacto/infinito o revocación | Sin timeout | Autorizar llama `interfaceAllowanceAmount`; cerrar cancela UI, no revierte tx; hash alimenta N14–N16. Error local no implica toast inmediato. |
| L08 | `LendingBorrowing/OperationProgressModal` + `useLendingBorrowingActions` | Pasos waiting/in-progress/completed/failed, hash y errorMessage; todas las operaciones de préstamo/depósito/repago/colateral | Sin timeout | Cancelar mientras no termina; cerrar solo al terminar/fallar. Cancelar UI no revierte una tx emitida. No usa `notify`; recuperación completa no proviene del piloto de approvals. |
| L09 | `OperationNotice` en 7 formularios de lending | Resumen/validación de importe, balance, colateral y cambios pendientes | Sin timeout; deriva de input/estado | No tiene CTA propio; botones adyacentes confirman flujo. Mantener contextual; índice exacto abajo. |
| L10 | `Oracles/OracleSetup` InlineWarning | Registro conocido, no registrado y stake insuficiente | Mientras condición | Sin acción propia; advertencia junto al formulario. |
| L11 | `Oracles/CoinPair` InlineWarning (2 sitios) | No registrado / registrado pero stake insuficiente conocido | Mientras condición | Sin acción propia; registro/staking se hace en controles adyacentes. |
| L12 | `TokenMigration/Modal` | Legacy TP disponible en ROC muestra banner NotificationMigration | Mientras balance/fuente | Abre modal Swap; Swap tiene estados/errores locales de autorización y migración. Contratos se ejecutan dentro del modal, no al mostrar aviso. |
| L13 | `RifProMigration/index.tsx` | Legacy RIFPro disponible en layout ROC, banner + diálogo | Mientras fuente/diálogo | Botón abre migración; procesamiento limita cierre. Sin toast/historial automático. |
| L14 | `Tables/LiquidityMiningClaims` (2 role=alert) | API incentives no configurada/error: mensaje en vacío o sobre datos previos | Mientras estado de carga | Sin CTA de notificación; MOC V1 `/liquidity-mining` usa esta pantalla de incentivos. |
| L15 | `CopyButton` (incluido CopyAddress, Copy, tabla y OperationProgressList) | Copia correcta a clipboard: tooltip y región role=status | 1.800 ms | `navigator.clipboard.writeText`; error solo consola. Debe continuar como feedback contextual; no inundar historial. |

También hay estados de carga/error de datos en panel BPRO, detalle de MIP y validaciones de inputs (importe, slippage, destinatario, etc.). Son contenido/validación de componentes, no llamadas a notificaciones. El anexo incluye candidatos detectados por patrones de error para futuras revisiones; no se presentan como eventos ya migrados ni se infiere severidad sin una decisión de producto.

## 5. Código legacy, test y ejemplos

- `components/Notification/W3ErrorAlert/index.tsx`: wrapper legacy `error` inline “Web3 connection Error!”, sin acciones ni timeout, `w3-error-alert` y linger declarado. No se encontraron importadores/instancias fuera de su definición en `src`; no contarlo como flujo activo.
- `components/Notification/index.tsx` (`NotificationBody`): renderer legacy con `notifStatus`, dismiss y botón callback; no se encontraron consumidores activos en la búsqueda de `src`.
- `components/Notification/TestRpcError`: utilidades que inyectan errores al handler RPC y un fetch de prueba; no equivale a nueva familia productiva. Verificar montaje antes de llamarlo accesible por usuario.
- `NotificationDevTools.tsx`: lazy DEV en provider; `sample` produce cinco severidades, historial-only, lote, grupo con actualizaciones, y requiresAction+glow. Timer declarado 10 s; con acción no expira. “Continue operation” ejecuta **solo `resolve(id)` simulado**, no continúa un exchange real. Bloqueo DEV es state/center no descartable con “Simular recuperación” que resuelve su id. No usar los textos demo como evidencia de integración de operaciones.
- `/componenttest`: ruta presente en MOC V1/ROC; ejemplos de OperationProgressList y otros componentes. No son callbacks productivos del centro.
- Layout Flipmoney: tres AppNotification globales (salud/precio/veto), RpcErrorAlert, NetworkGuard y UpdateToast; registrados en índice de emisores para que la búsqueda no quede incompleta, fuera del alcance principal.

## 6. Compatibilidad: qué resuelve hoy y qué queda decidir

| Necesidad | Evaluación |
| --- | --- |
| Error efímero de wallet / staking | Resuelto por toast + historial automático; clasificación de error y traducciones pendientes. |
| Bloqueos de salud/precios/RPC | Soportados como estado global persistente; conservarlos cerca del contenido y resolverlos por fuente real. |
| Acción que requiere tiempo para decidir | API soporta persistencia en sesión; toda acción elimina timeout. Definir si enlaces puramente informativos deberían tener la misma regla. |
| “Continuar operación” real | **No cubierto universalmente.** Demo solo resolve; recovery solo navega. Requiere dueño del workflow, validación actual de cuenta/red/condiciones y estado del formulario. |
| Recuperación tras recarga | Parcial: aprobaciones que guardan hash. Exchange/send/staking/voto/vesting/lending/migraciones conservan feedback propio, sin tracking persistente general en este sistema. |
| Historial de todos los avisos | No: inline y centro global no se guardan, y JSX sin record tampoco. Decidir cuáles son eventos históricos y cuáles son estados activos. |
| Equivalencia MOC/ROC | No presumirla por compartir JSX: salud/veto del layout MOC usan datos V3; precio MOC tiene helper V1 explícito; rutas difieren. |
| Acciones después de reload | Se eliminan callbacks/rutas de snapshot por diseño. No prometer botones antiguos ejecutables. |
| Temporizadores de recuperación | Distinguir 10 s toast, 1,8 s clipboard, 5 s receipts, 60 s PWA, 2 s base RPC, 30 días de historial y linger de 4 s. |

## 7. Riesgos/observaciones concretas para revisión posterior

1. Recovery fallido tiene `autoCloseAfterMs=10000` pero enlace en actions: efectivo persistente. No clasificarlo como error efímero de 10 s.
2. Guardar historial usa snapshot de datos. El render del row toma las acciones actuales de `live`, no ejecuta instrucciones desde storage.
3. `clearHistory` borra registros, no avisos activos; revisar disponibilidad de acciones de entradas grabadas que siguen vivas pero cuyo registro fue borrado. El filtro de inbox evita recrearlas como “unrecorded”, por lo que la acción puede dejar de estar consultable desde la lista.
4. `AppNotification` center declara dependencias de `visible/defaultVisible/onVisibleChange`, pero no las transmite como control de visibilidad en options; no asumir que equivalen a inline sin validar. `loading` de acciones tampoco tiene representación uniforme entre base e historial.
5. `requiresAction` para notices con JSX/actions no-array puede conservarlos sin ofrecer todas esas acciones en `NotificationHistoryRow`, que solo interpreta arrays estructurados. Usar acciones tipadas y record explícito si se migra contenido rico.
6. N03–N05 tienen doble feedback potencial (toast y modal de estado). Decidir una presentación principal y evitar duplicar sucesos al instrumentar resultados.
7. `lingerMs` está documentado como gracia, pero el desmontaje actual llama `resolve` directo. Registrar configuración y conducta efectiva por separado.
8. El contador del mazo es cantidad de avisos toast activos, no total histórico/no leídos de la campanita. La píldora `+N` descuenta las tres tarjetas representadas.
9. Retención de operaciones pendientes y retención de historial son distintas. Un pending muy antiguo puede seguir en tracking sin figurar en la lista histórica retenida.
10. No se verificó runtime con cuentas/transacciones reales. El inventario no prueba llegada efectiva de eventos en todos los proyectos.

## 8. Validación recomendada por escenario (no ejecutada en este relevamiento)

- MOC V1 y ROC, mainnet/testnet configuradas; cuenta conectada/desconectada y cambio de cuenta/red.
- Error de conectar wallet: rechazo de usuario, transporte y ya-conectada; comprobar no duplicar última.
- Cada uno de los cuatro catches de staking y su convivencia con modal de resultado.
- Protocolo protegido/precio inválido/RPC caído y recuperación: aviso permanece mientras fuente siga mala; cerrar/leer no sana la fuente.
- Cambio de red aceptado/rechazado; PWA aceptar/descartar sin ejecutar update accidentalmente.
- Vesting ON/OFF en cada ruta y proyecto realmente habilitado; comprobar toggle y apertura de cuenta.
- Receipt pendiente, confirmado, fallido y RPC intermitente; mismo id; reabrir, recargar, limpiar historial y cambiar cuenta.
- CTA recuperado solo lleva a revisión; no firma ni usa valores stale. Demo no valida esta funcionalidad real.
- Teclado, hover, expiración, varios modales, mazo/centro, light/dark; acciones en floating e historial; relectura después de reload sin callbacks.

## 9. Conservación y alcance documental

Ubicación: `docs/assessments/notifications/`. Este documento se incluye en Git como evaluación técnica del código y referencia histórica de la consolidación. No es consumido por la aplicación ni define datos, configuración o comportamiento de runtime. Mantener el estado actual de las tareas en el mapa y la bitácora. No incluir claves privadas, datos de wallets reales ni logs sensibles al extenderlo.

## 10. Índice verificable de fuentes

Enlaces relativos desde este documento al archivo y línea de cada coincidencia. Este índice distingue emisores de consumidores de presentación; una coincidencia no equivale a un caso adicional de negocio.

### Emisores y wrappers del sistema

| Fuente | Coincidencia |
| --- | --- |
| [src/components/Modals/StakingOptionsModal/index.tsx:118](../../../src/components/Modals/StakingOptionsModal/index.tsx#L118) | `notify({` |
| [src/components/Modals/StakingOptionsModal/index.tsx:204](../../../src/components/Modals/StakingOptionsModal/index.tsx#L204) | `notify({` |
| [src/components/Modals/StakingOptionsModal/index.tsx:250](../../../src/components/Modals/StakingOptionsModal/index.tsx#L250) | `notify({` |
| [src/components/Modals/StakingOptionsModal/index.tsx:300](../../../src/components/Modals/StakingOptionsModal/index.tsx#L300) | `notify({` |
| [src/components/NetworkGuard/index.tsx:28](../../../src/components/NetworkGuard/index.tsx#L28) | `<AppNotification` |
| [src/components/Notification/RpcErrorAlert/index.tsx:28](../../../src/components/Notification/RpcErrorAlert/index.tsx#L28) | `<AppNotification` |
| [src/components/Notification/VestingStatusAlert/index.tsx:41](../../../src/components/Notification/VestingStatusAlert/index.tsx#L41) | `<AppNotification` |
| [src/components/Notification/VestingStatusAlert/index.tsx:74](../../../src/components/Notification/VestingStatusAlert/index.tsx#L74) | `<AppNotification` |
| `src/components/Notification/W3ErrorAlert/index.tsx:9` (eliminado; referencia histórica) | `<AppNotification` |
| [src/components/Notifications/AppNotification.tsx:95](../../../src/components/Notifications/AppNotification.tsx#L95) | `notificationIdRef.current = notify(options);` |
| [src/components/Notifications/AppNotification.tsx:139](../../../src/components/Notifications/AppNotification.tsx#L139) | `return <BaseAppNotification {...baseProps} />;` |
| [src/components/Notifications/NotificationCenter.tsx:75](../../../src/components/Notifications/NotificationCenter.tsx#L75) | `<BaseAppNotification` |
| [src/components/Notifications/NotificationDevTools.tsx:96](../../../src/components/Notifications/NotificationDevTools.tsx#L96) | `notify({` |
| [src/components/Notifications/NotificationDevTools.tsx:135](../../../src/components/Notifications/NotificationDevTools.tsx#L135) | `notify({` |
| [src/components/Notifications/OperationRecovery.tsx:76](../../../src/components/Notifications/OperationRecovery.tsx#L76) | `notify({` |
| [src/components/Notifications/OperationRecovery.tsx:107](../../../src/components/Notifications/OperationRecovery.tsx#L107) | `notify({` |
| [src/components/Providers/index.tsx:127](../../../src/components/Providers/index.tsx#L127) | `notify({` |
| [src/components/UpdateToast/index.tsx:50](../../../src/components/UpdateToast/index.tsx#L50) | `<AppNotification` |
| [src/layouts/projects/flipmoney/Skeleton.tsx:180](../../../src/layouts/projects/flipmoney/Skeleton.tsx#L180) | `<AppNotification` |
| [src/layouts/projects/flipmoney/Skeleton.tsx:189](../../../src/layouts/projects/flipmoney/Skeleton.tsx#L189) | `<AppNotification` |
| [src/layouts/projects/flipmoney/Skeleton.tsx:199](../../../src/layouts/projects/flipmoney/Skeleton.tsx#L199) | `<AppNotification` |
| [src/layouts/projects/moc/Skeleton.tsx:134](../../../src/layouts/projects/moc/Skeleton.tsx#L134) | `<AppNotification` |
| [src/layouts/projects/moc/Skeleton.tsx:143](../../../src/layouts/projects/moc/Skeleton.tsx#L143) | `<AppNotification` |
| [src/layouts/projects/moc/Skeleton.tsx:152](../../../src/layouts/projects/moc/Skeleton.tsx#L152) | `<AppNotification` |
| [src/layouts/projects/roc/Skeleton.tsx:201](../../../src/layouts/projects/roc/Skeleton.tsx#L201) | `<AppNotification` |
| [src/layouts/projects/roc/Skeleton.tsx:210](../../../src/layouts/projects/roc/Skeleton.tsx#L210) | `<AppNotification` |
| [src/layouts/projects/roc/Skeleton.tsx:220](../../../src/layouts/projects/roc/Skeleton.tsx#L220) | `<AppNotification` |

### Montajes y feedback adyacente

| Fuente | Coincidencia |
| --- | --- |
| [src/components/ConfirmOperation/index.tsx:917](../../../src/components/ConfirmOperation/index.tsx#L917) | `<TXStatus` |
| [src/components/Copy/index.tsx:42](../../../src/components/Copy/index.tsx#L42) | `<CopyButton` |
| [src/components/CopyAddress/index.tsx:55](../../../src/components/CopyAddress/index.tsx#L55) | `<CopyButton value={address} className="copyAddress__button" />` |
| [src/components/InlineWarning/index.tsx:17](../../../src/components/InlineWarning/index.tsx#L17) | `<div className={classes} role="alert">` |
| [src/components/LendingBorrowing/BorrowDepositCollateral/index.tsx:393](../../../src/components/LendingBorrowing/BorrowDepositCollateral/index.tsx#L393) | `<OperationNotice` |
| [src/components/LendingBorrowing/BorrowOperation/index.tsx:648](../../../src/components/LendingBorrowing/BorrowOperation/index.tsx#L648) | `<OperationNotice` |
| [src/components/LendingBorrowing/BorrowRepay/index.tsx:377](../../../src/components/LendingBorrowing/BorrowRepay/index.tsx#L377) | `<OperationNotice` |
| [src/components/LendingBorrowing/BorrowRepayWithCollateral/index.tsx:351](../../../src/components/LendingBorrowing/BorrowRepayWithCollateral/index.tsx#L351) | `<OperationNotice` |
| [src/components/LendingBorrowing/BorrowWithdrawCollateral/index.tsx:397](../../../src/components/LendingBorrowing/BorrowWithdrawCollateral/index.tsx#L397) | `<OperationNotice` |
| [src/components/LendingBorrowing/LendEarn/index.tsx:190](../../../src/components/LendingBorrowing/LendEarn/index.tsx#L190) | `<OperationNotice` |
| [src/components/LendingBorrowing/LendWithdraw/index.tsx:211](../../../src/components/LendingBorrowing/LendWithdraw/index.tsx#L211) | `<OperationNotice` |
| [src/components/LendingBorrowing/index.tsx:66](../../../src/components/LendingBorrowing/index.tsx#L66) | `<OperationProgressModal` |
| [src/components/Modals/ConfirmOperation/index.tsx:80](../../../src/components/Modals/ConfirmOperation/index.tsx#L80) | `{quote && <ConfirmOperation {...quote} onCloseModal={hideModal} />}` |
| [src/components/Notification/RpcErrorAlert/index.tsx:56](../../../src/components/Notification/RpcErrorAlert/index.tsx#L56) | `role="alert"` |
| [src/components/OperationProgressList/OperationProgressList.tsx:82](../../../src/components/OperationProgressList/OperationProgressList.tsx#L82) | `<CopyButton` |
| [src/components/Oracles/CoinPair/index.tsx:628](../../../src/components/Oracles/CoinPair/index.tsx#L628) | `<InlineWarning className="coinPair__warning">` |
| [src/components/Oracles/CoinPair/index.tsx:636](../../../src/components/Oracles/CoinPair/index.tsx#L636) | `<InlineWarning className="coinPair__warning">` |
| [src/components/Oracles/CoinPair/index.tsx:827](../../../src/components/Oracles/CoinPair/index.tsx#L827) | `<OperationStatusModal` |
| [src/components/Oracles/OracleSetup/index.tsx:233](../../../src/components/Oracles/OracleSetup/index.tsx#L233) | `<InlineWarning className="oracleSetup__warning">` |
| [src/components/Oracles/OracleSetup/index.tsx:381](../../../src/components/Oracles/OracleSetup/index.tsx#L381) | `<OperationStatusModal` |
| [src/components/Staking/Stake.tsx:161](../../../src/components/Staking/Stake.tsx#L161) | `alert("Please fill amount you want to stake");` |
| [src/components/Staking/Stake.tsx:321](../../../src/components/Staking/Stake.tsx#L321) | `<OperationStatusModal` |
| [src/components/Staking/WithdrawV2.tsx:273](../../../src/components/Staking/WithdrawV2.tsx#L273) | `<OperationStatusModal` |
| [src/components/Tables/LiquidityMiningClaims/index.tsx:80](../../../src/components/Tables/LiquidityMiningClaims/index.tsx#L80) | `<span role="alert">{t("liquidityMining.claimsTable.loadError")}</span>` |
| [src/components/Tables/LiquidityMiningClaims/index.tsx:106](../../../src/components/Tables/LiquidityMiningClaims/index.tsx#L106) | `<p role="alert">` |
| [src/components/Tables/RowDetailMobile/ExpandedDetailField.tsx:41](../../../src/components/Tables/RowDetailMobile/ExpandedDetailField.tsx#L41) | `<CopyButton` |
| [src/components/Vesting/index.tsx:553](../../../src/components/Vesting/index.tsx#L553) | `<VestingStatusAlert />` |
| [src/components/Vesting/index.tsx:1165](../../../src/components/Vesting/index.tsx#L1165) | `<OperationStatusModal` |
| [src/components/Voting/PreVote.tsx:378](../../../src/components/Voting/PreVote.tsx#L378) | `<VotingStatusModal` |
| [src/components/Voting/Proposals.tsx:704](../../../src/components/Voting/Proposals.tsx#L704) | `<VotingStatusModal` |
| [src/components/Voting/Veto/Withdraw/index.tsx:267](../../../src/components/Voting/Veto/Withdraw/index.tsx#L267) | `<VetoStatusModal` |
| [src/components/Voting/Veto/index.tsx:461](../../../src/components/Voting/Veto/index.tsx#L461) | `<VetoStatusModal` |
| [src/components/Voting/Vote.tsx:548](../../../src/components/Voting/Vote.tsx#L548) | `<VotingStatusModal` |
| [src/layouts/projects/flipmoney/Skeleton.tsx:169](../../../src/layouts/projects/flipmoney/Skeleton.tsx#L169) | `<NetworkGuard />` |
| [src/layouts/projects/flipmoney/Skeleton.tsx:170](../../../src/layouts/projects/flipmoney/Skeleton.tsx#L170) | `<UpdateToast />` |
| [src/layouts/projects/flipmoney/Skeleton.tsx:173](../../../src/layouts/projects/flipmoney/Skeleton.tsx#L173) | `<RpcErrorAlert` |
| [src/layouts/projects/moc/Skeleton.tsx:125](../../../src/layouts/projects/moc/Skeleton.tsx#L125) | `<NetworkGuard />` |
| [src/layouts/projects/moc/Skeleton.tsx:126](../../../src/layouts/projects/moc/Skeleton.tsx#L126) | `<UpdateToast />` |
| [src/layouts/projects/moc/Skeleton.tsx:128](../../../src/layouts/projects/moc/Skeleton.tsx#L128) | `<RpcErrorAlert` |
| [src/layouts/projects/roc/Skeleton.tsx:190](../../../src/layouts/projects/roc/Skeleton.tsx#L190) | `<NetworkGuard />` |
| [src/layouts/projects/roc/Skeleton.tsx:191](../../../src/layouts/projects/roc/Skeleton.tsx#L191) | `<UpdateToast />` |
| [src/layouts/projects/roc/Skeleton.tsx:194](../../../src/layouts/projects/roc/Skeleton.tsx#L194) | `<RpcErrorAlert` |
| [src/pages/Oracles/CoinPair/index.tsx:27](../../../src/pages/Oracles/CoinPair/index.tsx#L27) | `<VestingStatusAlert />` |
| [src/pages/Staking/index.tsx:44](../../../src/pages/Staking/index.tsx#L44) | `settings.project === "roc") && <VestingStatusAlert />}` |
| [src/pages/Voting/index.tsx:36](../../../src/pages/Voting/index.tsx#L36) | `settings.project === "roc") && <VestingStatusAlert />}` |

### Candidatos adicionales de feedback local

| Fuente | Coincidencia |
| --- | --- |
| [src/components/Account/index.tsx:173](../../../src/components/Account/index.tsx#L173) | `const errorMessage =` |
| [src/components/Allowance/index.tsx:184](../../../src/components/Allowance/index.tsx#L184) | `<div className="tx-feedback-container">` |
| [src/components/ConfirmOperation/index.tsx:912](../../../src/components/ConfirmOperation/index.tsx#L912) | `<div className="tx-feedback-container">` |
| [src/components/ConfirmSend/index.tsx:260](../../../src/components/ConfirmSend/index.tsx#L260) | `className="tx-feedback-container"` |
| [src/components/ConfirmSendV1/index.tsx:241](../../../src/components/ConfirmSendV1/index.tsx#L241) | `className="tx-feedback-container"` |
| [src/components/ExchangeV1/index.tsx:326](../../../src/components/ExchangeV1/index.tsx#L326) | `let errorText = "";` |
| [src/components/LendingBorrowing/useLendingBorrowingActions.ts:98](../../../src/components/LendingBorrowing/useLendingBorrowingActions.ts#L98) | `errorMessage?: string` |
| [src/components/Modals/ExchangeOptionsModalV1/index.tsx:504](../../../src/components/Modals/ExchangeOptionsModalV1/index.tsx#L504) | `<div className="tx-feedback-container">` |
| [src/components/Modals/OperationStatusModal/OperationStatusModal.tsx:90](../../../src/components/Modals/OperationStatusModal/OperationStatusModal.tsx#L90) | `<div className="tx-feedback-container">` |
| [src/components/Modals/StakingOptionsModal/index.tsx:379](../../../src/components/Modals/StakingOptionsModal/index.tsx#L379) | `<div className="tx-feedback-container">` |
| [src/components/Modals/VetoStatusModal/VetoStatusModal.tsx:104](../../../src/components/Modals/VetoStatusModal/VetoStatusModal.tsx#L104) | `<div className="tx-feedback-container">` |
| [src/components/Modals/VotingStatusModal/VotingStatusModal.tsx:137](../../../src/components/Modals/VotingStatusModal/VotingStatusModal.tsx#L137) | `<div className="tx-feedback-container">` |
| [src/components/Notification/RpcErrorAlert/index.tsx:11](../../../src/components/Notification/RpcErrorAlert/index.tsx#L11) | `errorMessage: string;` |
| [src/components/OperationProgressList/OperationProgressList.tsx:56](../../../src/components/OperationProgressList/OperationProgressList.tsx#L56) | `? (step.errorMessage ?? step.statusMessages?.failed)` |
| [src/components/OperationProgressList/OperationProgressListExample.tsx:124](../../../src/components/OperationProgressList/OperationProgressListExample.tsx#L124) | `errorMessage: t("operationProgressList.example.failureMessage"),` |
| [src/components/OperationProgressList/types.ts:17](../../../src/components/OperationProgressList/types.ts#L17) | `errorMessage?: string;` |
| [src/components/Staking/LastStakeOperations.tsx:33](../../../src/components/Staking/LastStakeOperations.tsx#L33) | `const { activity, isError, isLoading } = useStakingActivity(stakerAddress);` |
| [src/components/TokenPriceStrip/BproForecast.tsx:19](../../../src/components/TokenPriceStrip/BproForecast.tsx#L19) | `const { data, isPending, isError } = useBproForecast();` |
| [src/components/TokenPriceStrip/BproPanel.tsx:25](../../../src/components/TokenPriceStrip/BproPanel.tsx#L25) | `isError: boolean;` |
| [src/components/Voting/ProposalsHistory/index.tsx:177](../../../src/components/Voting/ProposalsHistory/index.tsx#L177) | `const { data, isError, isLoading } = useMipList();` |
| [src/hooks/useRpcErrorHandler.ts:6](../../../src/hooks/useRpcErrorHandler.ts#L6) | `errorMessage: string;` |
| [src/hooks/useStakingActivity.ts:24](../../../src/hooks/useStakingActivity.ts#L24) | `isError: boolean;` |
| [src/pages/ComponentTest/index.tsx:138](../../../src/pages/ComponentTest/index.tsx#L138) | `errorMessage: undefined,` |
| [src/pages/Voting/Mip/index.tsx:408](../../../src/pages/Voting/Mip/index.tsx#L408) | `const { data: mip, isError, isLoading } = useMip(mipParam);` |
| [src/types/wallets.ts:381](../../../src/types/wallets.ts#L381) | `errorMessage: string;` |

## 11. Cómo actualizar este relevamiento

Repetir búsquedas en `src` de `notify(`, `<AppNotification`, imports de Notifications/Notification, `role="alert"`, `alert(` y wrappers listados. Revisar alias y callbacks, después trazar los montajes desde `router/projects/{moc-v1,roc}`. Para cada emisor nuevo registrar condición, tipo, ubicación, duración declarada/efectiva, ID/grupo, texto/locale, acciones y efectos, persistencia, resolución, cuenta/red/proyecto y una prueba de aceptación. No basarse solo en buscar la palabra notification: los flujos de firma/resultado usan otros componentes.

## 12. Textos localizados actuales (MOC V1 y ROC)

Extracción de los JSON de cada proyecto; placeholders y etiquetas se muestran literalmente. El idioma efectivo depende de `useProjectTranslation`/i18n. Estos textos no implican que el aviso se monte en todas las rutas.

| Proyecto / idioma | Clave | Texto |
| --- | --- | --- |
| moc-v1 / es_ES | `notification.priceInvalid.title` | Atención: el precio es inválido o está desactualizado |
| moc-v1 / es_ES | `notification.priceInvalid.text` | No es posible acuñar ni redimir hasta que haya un precio válido. |
| moc-v1 / es_ES | `notification.dismiss` | Descartar |
| moc-v1 / es_ES | `notification.update.title` | Nueva versión disponible |
| moc-v1 / es_ES | `notification.update.content` | Se ha desplegado una nueva versión de la aplicación. |
| moc-v1 / es_ES | `notification.update.update` | Actualizar |
| moc-v1 / es_ES | `notification.networkGuard.title` | Red incorrecta |
| moc-v1 / es_ES | `notification.networkGuard.content` | Estás conectado a una red incorrecta. Este entorno solo permite &lt;strong&gt;{{chainName}}&lt;/strong&gt;. |
| moc-v1 / es_ES | `notification.networkGuard.switch` | Cambiar a {{chainName}} |
| moc-v1 / es_ES | `notification.rpcError.title` | Error de Conexión de Red |
| moc-v1 / es_ES | `notification.rpcError.description` | No se puede conectar a la red blockchain. Esto puede deberse a congestión de red o problemas del servidor RPC. El sistema reintentará automáticamente, o puedes intentar nuevamente manualmente. |
| moc-v1 / es_ES | `notification.rpcError.retry` | Reintentar Conexión |
| moc-v1 / es_ES | `notification.rpcError.dismiss` | Descartar |
| moc-v1 / es_ES | `vesting.alert.vmEnabled.title` | Usando Dirección de Vesting |
| moc-v1 / es_ES | `vesting.alert.vmEnabled.text` | Tu wallet está configurada para usar una Dirección de Vesting. Para usar tu dirección regular, haz clic en Cambiar a Dirección Regular. |
| moc-v1 / es_ES | `vesting.alert.vmEnabled.addressLabel` | Dirección VM: |
| moc-v1 / es_ES | `vesting.alert.vmEnabled.cta` | Cambiar a Dirección Regular |
| moc-v1 / es_ES | `vesting.alert.vmDisabled.title` | Usando Dirección Regular |
| moc-v1 / es_ES | `vesting.alert.vmDisabled.text` | Tu wallet está configurada para usar la dirección regular. Puedes habilitar una Dirección de Vesting si lo necesitas. |
| moc-v1 / es_ES | `vesting.alert.vmDisabled.cta` | Habilitar Dirección de Vesting |
| moc-v1 / en_US | `notification.priceInvalid.title` | Attention: price is invalid or outdated |
| moc-v1 / en_US | `notification.priceInvalid.text` | You cannot mint or redeem until a valid price is available. |
| moc-v1 / en_US | `notification.dismiss` | Dismiss |
| moc-v1 / en_US | `notification.update.title` | New version available |
| moc-v1 / en_US | `notification.update.content` | A new version of the app has been deployed. |
| moc-v1 / en_US | `notification.update.update` | Update |
| moc-v1 / en_US | `notification.networkGuard.title` | Wrong network |
| moc-v1 / en_US | `notification.networkGuard.content` | You are connected to the wrong network. This environment only allows &lt;strong&gt;{{chainName}}&lt;/strong&gt;. |
| moc-v1 / en_US | `notification.networkGuard.switch` | Switch to {{chainName}} |
| moc-v1 / en_US | `notification.rpcError.title` | Network Connection Error |
| moc-v1 / en_US | `notification.rpcError.description` | Unable to connect to the blockchain network. This may be due to network congestion or RPC server issues. The system will automatically retry, or you can try again manually. |
| moc-v1 / en_US | `notification.rpcError.retry` | Retry Connection |
| moc-v1 / en_US | `notification.rpcError.dismiss` | Dismiss |
| moc-v1 / en_US | `vesting.alert.vmEnabled.title` | Using Vesting Address |
| moc-v1 / en_US | `vesting.alert.vmEnabled.text` | Your wallet is currently set to use a Vesting Address. To use your regular wallet instead, click on Switch to Wallet Address. |
| moc-v1 / en_US | `vesting.alert.vmEnabled.addressLabel` | VM Address: |
| moc-v1 / en_US | `vesting.alert.vmEnabled.cta` | Switch to Wallet Address |
| moc-v1 / en_US | `vesting.alert.vmDisabled.title` | Using Regular Wallet Address |
| moc-v1 / en_US | `vesting.alert.vmDisabled.text` | Your wallet is currently set to use the regular address. You can enable a Vesting Address if needed. |
| moc-v1 / en_US | `vesting.alert.vmDisabled.cta` | Enable Vesting Address |
| roc / es_ES | `notification.priceInvalid.title` | Atención: el precio es inválido o está desactualizado |
| roc / es_ES | `notification.priceInvalid.text` | No es posible acuñar ni redimir hasta que haya un precio válido. |
| roc / es_ES | `notification.dismiss` | Descartar |
| roc / es_ES | `notification.update.title` | Nueva versión disponible |
| roc / es_ES | `notification.update.content` | Se ha desplegado una nueva versión de la aplicación. |
| roc / es_ES | `notification.update.update` | Actualizar |
| roc / es_ES | `notification.networkGuard.title` | Red incorrecta |
| roc / es_ES | `notification.networkGuard.content` | Estás conectado a una red incorrecta. Este entorno solo permite &lt;strong&gt;{{chainName}}&lt;/strong&gt;. |
| roc / es_ES | `notification.networkGuard.switch` | Cambiar a {{chainName}} |
| roc / es_ES | `notification.rpcError.title` | Error de Conexión de Red |
| roc / es_ES | `notification.rpcError.description` | No se puede conectar a la red blockchain. Esto puede deberse a congestión de red o problemas del servidor RPC. El sistema reintentará automáticamente, o puedes intentar nuevamente manualmente. |
| roc / es_ES | `notification.rpcError.retry` | Reintentar Conexión |
| roc / es_ES | `notification.rpcError.dismiss` | Descartar |
| roc / es_ES | `vesting.alert.vmEnabled.title` | Usando Dirección de Vesting |
| roc / es_ES | `vesting.alert.vmEnabled.text` | Tu wallet está configurada para usar una Dirección de Vesting. Para usar tu dirección regular, haz clic en Cambiar a Dirección Regular. |
| roc / es_ES | `vesting.alert.vmEnabled.addressLabel` | Dirección VM: |
| roc / es_ES | `vesting.alert.vmEnabled.cta` | Cambiar a Dirección Regular |
| roc / es_ES | `vesting.alert.vmDisabled.title` | Usando Dirección Regular |
| roc / es_ES | `vesting.alert.vmDisabled.text` | Tu wallet está configurada para usar la dirección regular. Puedes habilitar una Dirección de Vesting si lo necesitas. |
| roc / es_ES | `vesting.alert.vmDisabled.cta` | Habilitar Dirección de Vesting |
| roc / es_ES | `voting.veto.alert.title` | Tokens vetados disponibles |
| roc / es_ES | `voting.veto.alert.text` | Tenés tokens disponibles para retirar después de vetar. |
| roc / es_ES | `voting.veto.alert.cta` | Retirar tokens |
| roc / en_US | `notification.priceInvalid.title` | Attention: price is invalid or outdated |
| roc / en_US | `notification.priceInvalid.text` | You cannot mint or redeem until a valid price is available. |
| roc / en_US | `notification.dismiss` | Dismiss |
| roc / en_US | `notification.update.title` | New version available |
| roc / en_US | `notification.update.content` | A new version of the app has been deployed. |
| roc / en_US | `notification.update.update` | Update |
| roc / en_US | `notification.networkGuard.title` | Wrong network |
| roc / en_US | `notification.networkGuard.content` | You are connected to the wrong network. This environment only allows &lt;strong&gt;{{chainName}}&lt;/strong&gt;. |
| roc / en_US | `notification.networkGuard.switch` | Switch to {{chainName}} |
| roc / en_US | `notification.rpcError.title` | Network Connection Error |
| roc / en_US | `notification.rpcError.description` | Unable to connect to the blockchain network. This may be due to network congestion or RPC server issues. The system will automatically retry, or you can try again manually. |
| roc / en_US | `notification.rpcError.retry` | Retry Connection |
| roc / en_US | `notification.rpcError.dismiss` | Dismiss |
| roc / en_US | `vesting.alert.vmEnabled.title` | Using Vesting Address |
| roc / en_US | `vesting.alert.vmEnabled.text` | Your wallet is currently set to use a Vesting Address. To use your regular wallet instead, click on Switch to Wallet Address. |
| roc / en_US | `vesting.alert.vmEnabled.addressLabel` | VM Address: |
| roc / en_US | `vesting.alert.vmEnabled.cta` | Switch to Wallet Address |
| roc / en_US | `vesting.alert.vmDisabled.title` | Using Regular Wallet Address |
| roc / en_US | `vesting.alert.vmDisabled.text` | Your wallet is currently set to use the regular address. You can enable a Vesting Address if needed. |
| roc / en_US | `vesting.alert.vmDisabled.cta` | Enable Vesting Address |
| roc / en_US | `voting.veto.alert.title` | Vetoed tokens available |
| roc / en_US | `voting.veto.alert.text` | You have tokens available to withdraw after vetoing. |
| roc / en_US | `voting.veto.alert.cta` | Withdraw tokens |
