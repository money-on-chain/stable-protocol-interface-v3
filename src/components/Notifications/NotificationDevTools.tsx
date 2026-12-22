import "./NotificationDevTools.scss";

import { type MouseEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import Modal from "../Modal";
import type { AppNotificationType } from "./BaseAppNotification";
import { useNotifications } from "./NotificationProvider";
import { useNotificationLayer } from "./useNotificationLayer";

/** Lazy-loaded only in Vite development; samples never invoke wallet operations. */
export default function NotificationDevTools() {
    const { notify, resolve, setInboxOpen } = useNotifications();
    const { i18n } = useTranslation();
    const es = i18n.language.startsWith("es");
    const [host] = useState(() => {
        const node = document.createElement("div");
        node.className = "notification-dev-layer";
        return node;
    });
    useNotificationLayer(host, true);
    const [modal, setModal] = useState(false);
    const [nested, setNested] = useState(false);
    const ids = useRef(new Set<string>());
    const [expanded, setExpanded] = useState(false);

    const sample = (
        type: AppNotificationType,
        historyOnly = false,
        action = false,
        attentionTarget?: HTMLElement,
        groupId?: string
    ) => {
        const id = groupId ?? `dev:notification:${crypto.randomUUID()}`;
        ids.current.add(id);
        const examples = {
            neutral: es
                ? [
                      "Tus fondos siguen disponibles",
                      "Podés revisar tu posición y elegir tu próxima operación.",
                  ]
                : [
                      "Your funds are available",
                      "Review your position whenever you're ready for your next operation.",
                  ],
            info: es
                ? [
                      "Autorización en camino",
                      "Enviamos tu aprobación. Estamos esperando la confirmación de la red.",
                  ]
                : [
                      "Approval on its way",
                      "Your approval was submitted. We're waiting for the network to confirm it.",
                  ],
            success: es
                ? [
                      "Intercambio completado",
                      "Tu intercambio de RBTC por DOC se confirmó correctamente.",
                  ]
                : [
                      "Exchange completed",
                      "Your exchange from RBTC to DOC was confirmed successfully.",
                  ],
            warning: es
                ? [
                      "La red está tardando un poco más",
                      "Tu operación sigue pendiente. No necesitás enviarla de nuevo.",
                  ]
                : [
                      "The network is taking a little longer",
                      "Your operation is still pending. You don't need to submit it again.",
                  ],
            error: es
                ? [
                      "No pudimos completar el envío",
                      "La operación no se confirmó. Revisá su estado antes de volver a intentarlo.",
                  ]
                : [
                      "We couldn't complete your transfer",
                      "The operation wasn't confirmed. Review its status before trying again.",
                  ],
        };
        const [title, description] = action
            ? es
                ? [
                      "Tu autorización está confirmada",
                      "Ya podés continuar con el intercambio y firmar el próximo paso.",
                  ]
                : [
                      "Your approval is confirmed",
                      "You can now continue your exchange and sign the next step.",
                  ]
            : examples[type];
        const content = `${description} ${es ? "Ejemplo de prueba." : "Demo notification."}`;
        notify({
            id,
            groupId,
            kind: "event",
            placement: historyOnly ? "history" : "toast",
            type,
            title,
            content,
            role: type === "error" ? "alert" : "status",
            dismissible: true,
            autoCloseAfterMs: 10000,
            attention: action,
            attentionTarget,
            requiresAction: action,
            actions: action
                ? [
                      {
                          key: "continue",
                          label: es
                              ? "Continuar operación"
                              : "Continue operation",
                          onClick: () => resolve(id),
                      },
                  ]
                : undefined,
            record: {
                id,
                title,
                content,
                type,
                createdAt: Date.now(),
                read: false,
                requiresAction: action,
            },
        });
    };
    const blocker = () => {
        const id = "dev:notification:blocker";
        ids.current.add(id);
        notify({
            id,
            kind: "state",
            placement: "center",
            type: "error",
            title: "DEV · Conexión de red no disponible",
            content:
                "Bloqueo simulado: no altera la conexión real ni el estado de la wallet.",
            dismissible: false,
            actions: [
                {
                    key: "resolve",
                    label: "Simular recuperación",
                    onClick: () => resolve(id),
                },
            ],
        });
    };
    const attention = (event: MouseEvent<HTMLButtonElement>) => {
        const target = event.currentTarget.closest<HTMLElement>(
            ".app-modal__content, [data-notification-attention-target]"
        );
        sample("info", false, true, target ?? undefined);
    };
    const controls = (
        <div className="notification-dev-tools__controls">
            <button
                type="button"
                title="Vista previa sin guardar preferencias"
                onClick={() =>
                    document.documentElement.setAttribute("data-theme", "light")
                }
            >
                Vista clara
            </button>
            <button
                type="button"
                title="Vista previa sin guardar preferencias"
                onClick={() =>
                    document.documentElement.setAttribute("data-theme", "dark")
                }
            >
                Vista oscura
            </button>
            {(["neutral", "info", "success", "warning", "error"] as const).map(
                (type) => (
                    <button
                        key={type}
                        type="button"
                        onClick={() => sample(type)}
                    >
                        {type}
                    </button>
                )
            )}
            <button type="button" onClick={() => sample("info", true)}>
                Sólo historial + badge
            </button>
            <button type="button" onClick={attention}>
                Requiere acción + glow
            </button>
            <button
                type="button"
                onClick={() =>
                    sample("info", false, false, undefined, "dev:exchange")
                }
            >
                Intercambio · en proceso
            </button>
            <button
                type="button"
                onClick={(event) =>
                    sample(
                        "info",
                        false,
                        true,
                        event.currentTarget.closest<HTMLElement>(
                            ".app-modal__content, [data-notification-attention-target]"
                        ) ?? undefined,
                        "dev:exchange"
                    )
                }
            >
                Mismo intercambio · requiere firma
            </button>
            <button type="button" onClick={blocker}>
                Bloqueo global
            </button>
            <button
                type="button"
                onClick={() => {
                    for (const type of [
                        "info",
                        "success",
                        "warning",
                        "error",
                    ] as const)
                        sample(type);
                }}
            >
                4 avisos simultáneos
            </button>
            <button type="button" onClick={() => setInboxOpen(true)}>
                Abrir historial
            </button>
            <button
                type="button"
                onClick={() => {
                    ids.current.forEach((id) => resolve(id));
                }}
            >
                Resolver avisos DEV
            </button>
        </div>
    );
    return createPortal(
        <>
            <aside
                data-notification-attention-target
                className="notification-dev-tools"
                aria-label="Pruebas de notificaciones"
            >
                <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((value) => !value)}
                >
                    DEV · Notificaciones {expanded ? "−" : "+"}
                </button>
                {expanded && (
                    <div className="notification-dev-tools__body">
                        <p>
                            Los eventos de prueba se guardan en el historial
                            local con prefijo DEV.
                        </p>
                        {controls}
                        <button type="button" onClick={() => setModal(true)}>
                            Probar con modal
                        </button>
                    </div>
                )}
            </aside>
            <Modal
                open={modal}
                onCancel={() => {
                    setNested(false);
                    setModal(false);
                }}
                title="DEV · Notificaciones sobre un modal"
                footer={null}
                centered
            >
                <p>
                    Dispará avisos sin cerrar el modal. Los toasts deben quedar
                    visibles y permitir interacción.
                </p>
                {controls}
                <button type="button" onClick={() => setNested(true)}>
                    Abrir segundo modal
                </button>
            </Modal>
            <Modal
                open={nested}
                onCancel={() => setNested(false)}
                title="DEV · Modal anidado"
                footer={null}
                centered
            >
                <p>
                    Verificá el glow, los toasts y el foco con dos modales
                    abiertos.
                </p>
                {controls}
            </Modal>
        </>,
        host
    );
}
