import "./ToastStyles.scss";

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { NotificationCenter } from "./NotificationCenter";
import type { NotificationCenterProps } from "./types";

/** One app-wide, non-modal top layer; errors remain visible above dialogs. */
export function NotificationToastViewport(props: NotificationCenterProps) {
    const [host] = useState(() =>
        typeof document === "undefined" ? null : document.createElement("div")
    );
    const panel = useRef<HTMLDivElement>(null);
    const hasNotifications = props.notifications.length > 0;

    useLayoutEffect(() => {
        const viewport = panel.current;
        if (!viewport || !host || !hasNotifications) return;
        const placeAboveModal = (event?: Event) => {
            const modals = document.querySelectorAll(".app-modal-dialog[open]");
            const parent =
                event instanceof CustomEvent
                    ? ((event.detail as HTMLDialogElement | undefined) ??
                      document.body)
                    : (modals[modals.length - 1] ?? document.body);
            parent.appendChild(host);
            if (viewport.matches(":popover-open")) viewport.hidePopover?.();
            viewport.showPopover?.();
        };
        viewport.setAttribute("popover", "manual");
        placeAboveModal();
        document.addEventListener("app-modal-open", placeAboveModal);
        return () => {
            document.removeEventListener("app-modal-open", placeAboveModal);
            if (viewport.matches(":popover-open")) viewport.hidePopover?.();
            host.remove();
        };
    }, [hasNotifications, host]);

    if (!hasNotifications || !host) return null;

    return createPortal(
        <div ref={panel} className="notification-toast-viewport">
            <NotificationCenter {...props} />
        </div>,
        host
    );
}
