import "./ToastStyles.scss";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import { NotificationCenter } from "./NotificationCenter";
import { useNotifications } from "./NotificationProvider";
import type { NotificationCenterProps } from "./types";
import { useNotificationLayer } from "./useNotificationLayer";
import { useNotificationPosition } from "./useNotificationPosition";

/** A brief presentation of notifications; the bell owns the complete list. */
export function NotificationToastViewport(props: NotificationCenterProps) {
    const { inboxOpen, setInboxOpen, dismiss } = useNotifications();
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const [host] = useState(() => {
        const node = document.createElement("div");
        node.className = "notification-toast-viewport";
        return node;
    });
    const { i18n } = useTranslation();
    const es = i18n.language.startsWith("es");
    const enabled = !inboxOpen && props.notifications.length > 0;
    useNotificationLayer(host, enabled);
    useNotificationPosition(host, enabled);
    const ordered = props.notifications;
    const current = ordered[0];
    const backing = ordered.slice(1, 3);
    const hiddenCount = Math.max(0, ordered.length - 3);
    useEffect(() => {
        if (!enabled) {
            setFocused(false);
            setHovered(false);
        }
    }, [enabled]);

    return enabled
        ? createPortal(
              <section
                  aria-label={es ? "Nueva notificación" : "New notification"}
                  onMouseEnter={() => setHovered(true)}
                  onMouseLeave={() => setHovered(false)}
                  onFocusCapture={() => setFocused(true)}
                  onBlurCapture={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget))
                          setFocused(false);
                  }}
                  onKeyDown={(event) => {
                      if (event.key === "Escape") {
                          event.preventDefault();
                          event.stopPropagation();
                          dismiss(current.id, "manual");
                          document
                              .querySelector<HTMLButtonElement>(
                                  ".notification-inbox__trigger"
                              )
                              ?.focus();
                      }
                  }}
              >
                  <div
                      className={`notification-toast-viewport__group${backing.length ? " notification-toast-viewport__group--deck" : ""}`}
                      data-depth={backing.length}
                  >
                      {backing.length > 0 && (
                          <div className="notification-toast-viewport__deck">
                              {backing.map((item) => (
                                  <button
                                      key={item.id}
                                      type="button"
                                      data-type={item.type ?? "neutral"}
                                      aria-label={
                                          es
                                              ? `Abrir centro de notificaciones: ${typeof item.title === "string" ? item.title : "otro aviso"}`
                                              : `Open notification center: ${typeof item.title === "string" ? item.title : "another notification"}`
                                      }
                                      onClick={() => setInboxOpen(true)}
                                  />
                              ))}
                          </div>
                      )}
                      <div
                          className="notification-toast-viewport__surface"
                          data-type={current.type ?? "neutral"}
                      >
                          <div className="notification-toast-viewport__stack">
                              <NotificationCenter
                                  {...props}
                                  notifications={ordered.map((item) => ({
                                      ...item,
                                      dismissible: false,
                                  }))}
                                  visibleIds={new Set([current.id])}
                                  paused={focused || hovered || props.paused}
                              />
                          </div>
                          <button
                              className="notification-toast-viewport__dismiss"
                              type="button"
                              aria-label={
                                  es
                                      ? "Ocultar aviso y conservarlo en notificaciones"
                                      : "Hide alert and keep it in notifications"
                              }
                              title={
                                  es
                                      ? "Ocultar aviso; se conserva en notificaciones"
                                      : "Hide alert; saved in notifications"
                              }
                              onClick={() => {
                                  dismiss(current.id, "manual");
                                  document
                                      .querySelector<HTMLButtonElement>(
                                          ".notification-inbox__trigger"
                                      )
                                      ?.focus();
                              }}
                          >
                              <svg
                                  aria-hidden="true"
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.8"
                                  strokeLinecap="round"
                              >
                                  <path d="m6 6 12 12M6 18 18 6" />
                              </svg>
                          </button>
                          <button
                              className="notification-toast-viewport__more"
                              type="button"
                              aria-label={
                                  es
                                      ? `Abrir centro de notificaciones: ${ordered.length} avisos activos`
                                      : `Open notification center: ${ordered.length} active notifications`
                              }
                              onClick={() => setInboxOpen(true)}
                          >
                              {ordered.length > 1
                                  ? es
                                      ? `${ordered.length} notificaciones`
                                      : `${ordered.length} notifications`
                                  : es
                                    ? "Ver en el centro"
                                    : "View in notification center"}
                          </button>
                      </div>
                  </div>
                  {hiddenCount > 0 && (
                      <button
                          className="notification-toast-viewport__view-all"
                          type="button"
                          aria-label={
                              es
                                  ? `Ver todas las notificaciones: ${hiddenCount} más sin mostrar`
                                  : `View all notifications: ${hiddenCount} more not shown`
                          }
                          onClick={() => setInboxOpen(true)}
                      >
                          <span>{es ? "Ver todas" : "View all"}</span>
                          <strong>+{hiddenCount}</strong>
                      </button>
                  )}
              </section>,
              host
          )
        : null;
}
