import "./ToastStyles.scss";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import { NotificationCenter } from "./NotificationCenter";
import { useNotifications } from "./NotificationProvider";
import { selectToastGroups } from "./toastGroups";
import type { NotificationCenterProps } from "./types";
import { useNotificationLayer } from "./useNotificationLayer";
import { useNotificationPosition } from "./useNotificationPosition";

export function NotificationToastViewport(props: NotificationCenterProps) {
    const { inboxOpen, setInboxOpen } = useNotifications();
    const [expanded, setExpanded] = useState(false);
    const showingExpanded = expanded && !inboxOpen;
    const [focused, setFocused] = useState(false);
    useEffect(() => {
        if (inboxOpen) setFocused(false);
    }, [inboxOpen]);
    const [limit, setLimit] = useState(() =>
        window.innerHeight < 600 ? 2 : 3
    );
    useEffect(() => {
        const resize = () => setLimit(window.innerHeight < 600 ? 2 : 3);
        window.addEventListener("resize", resize);
        return () => window.removeEventListener("resize", resize);
    }, []);
    const [host] = useState(() => {
        const node = document.createElement("div");
        node.className = "notification-toast-viewport";
        return node;
    });
    const stack = useRef<HTMLDivElement>(null);
    const oldHeight = useRef<number | null>(null);
    const suppressed = useRef(new Set<string>());
    const listId = useId();
    useEffect(() => {
        if (!props.notifications.length) {
            setExpanded(false);
            suppressed.current.clear();
        }
    }, [props.notifications.length]);
    const { visible } = selectToastGroups(
        props.notifications,
        suppressed.current,
        limit
    );
    const compactVisible = inboxOpen ? visible.slice(0, 1) : visible;
    const overflow = props.notifications.length - compactVisible.length;
    const { i18n } = useTranslation();
    const es = i18n.language.startsWith("es");
    const enabled = props.notifications.length > 0;
    useNotificationLayer(host, enabled);
    useNotificationPosition(host, enabled, "bottom");
    useLayoutEffect(() => {
        host.classList.toggle(
            "notification-toast-viewport--expanded",
            showingExpanded
        );
        const element = stack.current;
        const before = oldHeight.current;
        oldHeight.current = null;
        if (
            !element ||
            before === null ||
            !host.isConnected ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
            return;
        const animation = element.animate(
            [
                { height: `${before}px`, opacity: 0.8 },
                {
                    height: `${element.getBoundingClientRect().height}px`,
                    opacity: 1,
                },
            ],
            { duration: 180, easing: "ease-out" }
        );
        return () => animation.cancel();
    }, [showingExpanded, host]);
    const toggle = () => {
        oldHeight.current =
            stack.current?.getBoundingClientRect().height ?? null;
        if (inboxOpen) {
            setInboxOpen(false);
            setExpanded(true);
        } else setExpanded((value) => !value);
    };
    // History leaves one active notice visible below it. Timer instances remain
    // mounted, including overflow, so changing views never restarts expiration.
    return props.notifications.length > 0
        ? createPortal(
              <section
                  aria-label={es ? "Avisos activos" : "Active notifications"}
                  onFocusCapture={(event) =>
                      setFocused(event.target.matches(":focus-visible"))
                  }
                  onBlurCapture={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget))
                          setFocused(false);
                  }}
                  onKeyDown={(event) => {
                      if (event.key === "Escape" && showingExpanded) {
                          event.preventDefault();
                          event.stopPropagation();
                          toggle();
                      }
                  }}
              >
                  {showingExpanded && (
                      <header className="notification-toast-viewport__header">
                          <strong>
                              {es ? "Avisos activos" : "Active notifications"}
                          </strong>
                          <span>{props.notifications.length}</span>
                      </header>
                  )}
                  <div
                      ref={stack}
                      id={listId}
                      className="notification-toast-viewport__stack"
                  >
                      <NotificationCenter
                          {...props}
                          notifications={props.notifications}
                          visibleIds={
                              new Set(
                                  (showingExpanded
                                      ? props.notifications
                                      : compactVisible
                                  ).map((item) => item.id)
                              )
                          }
                          paused={showingExpanded || focused}
                      />
                  </div>
                  {(showingExpanded || overflow > 0) && (
                      <button
                          className="notification-toast-viewport__more"
                          type="button"
                          aria-expanded={showingExpanded}
                          aria-controls={listId}
                          onClick={toggle}
                      >
                          {showingExpanded
                              ? es
                                  ? "Contraer avisos"
                                  : "Collapse notifications"
                              : es
                                ? `Mostrar los otros ${overflow}`
                                : `Show ${overflow} more`}
                          <svg
                              aria-hidden="true"
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                          >
                              <path
                                  d={
                                      showingExpanded
                                          ? "m6 15 6-6 6 6"
                                          : "m6 9 6 6 6-6"
                                  }
                              />
                          </svg>
                      </button>
                  )}
              </section>,
              host
          )
        : null;
}
