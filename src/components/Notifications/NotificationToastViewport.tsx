import "./ToastStyles.scss";

import { useLayoutEffect, useRef } from "react";

import { NotificationCenter } from "./NotificationCenter";
import type { NotificationCenterProps } from "./types";

/** One app-wide, non-modal top layer; errors remain visible above dialogs. */
export function NotificationToastViewport(props: NotificationCenterProps) {
    const panel = useRef<HTMLDivElement>(null);
    const hasNotifications = props.notifications.length > 0;

    useLayoutEffect(() => {
        const viewport = panel.current;
        if (!viewport || !hasNotifications) return;
        viewport.setAttribute("popover", "manual");
        viewport.showPopover?.();
        return () => {
            if (viewport.matches(":popover-open")) viewport.hidePopover?.();
        };
    }, [hasNotifications]);

    if (!hasNotifications) return null;

    return (
        <div ref={panel} className="notification-toast-viewport">
            <NotificationCenter {...props} />
        </div>
    );
}
