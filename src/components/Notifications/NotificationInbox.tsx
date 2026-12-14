import "./NotificationInbox.scss";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import { NotificationCenter } from "./NotificationCenter";
import { NotificationHistoryRow } from "./NotificationHistoryRow";
import { useNotifications } from "./NotificationProvider";
import { useNotificationLayer } from "./useNotificationLayer";
import { useNotificationPosition } from "./useNotificationPosition";

export function NotificationInbox() {
    const {
        notifications,
        history,
        markRead,
        dismiss,
        inboxOpen: open,
        setInboxOpen: setOpen,
    } = useNotifications();
    const { i18n } = useTranslation();
    const es = i18n.language.startsWith("es");
    const [host] = useState(() => {
        const node = document.createElement("div");
        node.className = "notification-inbox-layer";
        return node;
    });
    useNotificationLayer(host, open);
    useNotificationPosition(host, open);
    const panel = useRef<HTMLElement>(null);
    const root = useRef<HTMLDivElement>(null);
    const unrecorded = notifications.filter(
        (item) =>
            item.placement === "toast" &&
            !history.some((record) => record.id === item.id)
    );
    useEffect(() => {
        const show = () => setOpen(true);
        window.addEventListener("app-notifications-open", show);
        return () => window.removeEventListener("app-notifications-open", show);
    }, [setOpen]);
    const trigger = useRef<HTMLButtonElement>(null);
    const count = history.filter((item) => !item.read).length;
    useEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => {
            if (
                !root.current?.contains(event.target as Node) &&
                !host.contains(event.target as Node)
            )
                setOpen(false);
        };
        document.addEventListener("pointerdown", outside);
        panel.current?.focus({ preventScroll: true });
        return () => {
            document.removeEventListener("pointerdown", outside);
        };
    }, [open, host, setOpen]);
    return (
        <div
            ref={root}
            className="notification-inbox"
            onKeyDown={(event) => {
                if (event.key === "Escape" && open) {
                    event.preventDefault();
                    event.stopPropagation();
                    setOpen(false);
                    trigger.current?.focus();
                }
            }}
        >
            <button
                className="notification-inbox__trigger"
                ref={trigger}
                type="button"
                aria-expanded={open}
                aria-label={`${es ? "Notificaciones sin leer" : "Unread notifications"}: ${count}`}
                onClick={() => setOpen(!open)}
            >
                <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                >
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                </svg>
                {count > 0 && (
                    <span className="notification-inbox__badge">
                        {count > 99 ? "99+" : count}
                    </span>
                )}
            </button>
            {open &&
                createPortal(
                    <section
                        ref={panel}
                        tabIndex={-1}
                        aria-label={es ? "Notificaciones" : "Notifications"}
                        className={`notification-inbox__panel${notifications.some((item) => item.placement === "toast" && !item.hidden) ? " notification-inbox__panel--with-active" : ""}`}
                    >
                        <header className="notification-inbox__header">
                            <h2>
                                {es ? "Notificaciones" : "Notifications"}
                                {count > 0 && <span>{count}</span>}
                            </h2>
                            <div className="notification-inbox__header-actions">
                                <button
                                    type="button"
                                    aria-label={
                                        es
                                            ? "Cerrar notificaciones"
                                            : "Close notifications"
                                    }
                                    onClick={() => {
                                        setOpen(false);
                                        trigger.current?.focus();
                                    }}
                                >
                                    <svg
                                        aria-hidden="true"
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.6"
                                    >
                                        <path d="m6 6 12 12M6 18 18 6" />
                                    </svg>
                                </button>
                            </div>
                        </header>
                        <div className="notification-inbox__list">
                            <NotificationCenter
                                notifications={unrecorded.map((item) => ({
                                    ...item,
                                    autoCloseAfterMs: undefined,
                                }))}
                                onNotificationDismiss={dismiss}
                            />
                            {!history.length && !unrecorded.length && (
                                <div className="notification-inbox__empty">
                                    <svg
                                        aria-hidden="true"
                                        width="28"
                                        height="28"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.4"
                                    >
                                        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                                    </svg>
                                    <strong>
                                        {es
                                            ? "Sin notificaciones"
                                            : "No notifications yet"}
                                    </strong>
                                    <p>
                                        {es
                                            ? "Las novedades de tus operaciones aparecerán acá."
                                            : "Updates about your operations will appear here."}
                                    </p>
                                </div>
                            )}
                            <ul>
                                {[...history].reverse().map((item) => (
                                    <NotificationHistoryRow
                                        key={item.id}
                                        item={item}
                                        live={notifications.find(
                                            (live) => live.id === item.id
                                        )}
                                        language={i18n.language}
                                        markRead={markRead}
                                        close={() => setOpen(false)}
                                    />
                                ))}
                            </ul>
                        </div>
                        {count > 0 && (
                            <footer className="notification-inbox__footer">
                                <button
                                    type="button"
                                    onClick={() => markRead()}
                                >
                                    {es
                                        ? "Marcar todas como leídas"
                                        : "Mark all as read"}
                                </button>
                            </footer>
                        )}
                    </section>,
                    host
                )}
        </div>
    );
}
