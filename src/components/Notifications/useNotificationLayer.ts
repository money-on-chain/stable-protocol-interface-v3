import { useLayoutEffect } from "react";

/** Keep a non-modal popover inside the active dialog's inertness boundary. */
export function useNotificationLayer(
    host: HTMLElement | null,
    enabled: boolean
) {
    useLayoutEffect(() => {
        if (!host || !enabled) return;
        let disposed = false;
        let frame = 0;
        let activeDialog: HTMLDialogElement | undefined;
        host.setAttribute("popover", "manual");
        const place = () => {
            if (disposed) return;
            const dialogs = document.querySelectorAll<HTMLDialogElement>(
                ".app-modal-dialog[open]"
            );
            const parent = activeDialog?.open
                ? activeDialog
                : (dialogs[dialogs.length - 1] ?? document.body);
            // Hide before reparenting: moving an open popover can dismiss it.
            if (host.parentElement !== parent) {
                if (host.matches(":popover-open")) host.hidePopover?.();
                parent.appendChild(host);
            }
            if (!host.matches(":popover-open")) host.showPopover?.();
        };
        const schedule = () => {
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(place);
        };
        const changed = (event: Event) => {
            activeDialog = (event as CustomEvent<HTMLDialogElement | undefined>)
                .detail;
            place();
            // showModal/close can finish changing the top layer after our event.
            schedule();
        };
        const toggled = (event: Event) => {
            if ((event as ToggleEvent).newState === "closed") schedule();
        };
        document.addEventListener("app-modal-open", changed);
        host.addEventListener("toggle", toggled);
        const observer = new MutationObserver(schedule);
        observer.observe(document.body, {
            subtree: true,
            attributes: true,
            attributeFilter: ["open"],
        });
        place();
        return () => {
            disposed = true;
            window.cancelAnimationFrame(frame);
            observer.disconnect();
            document.removeEventListener("app-modal-open", changed);
            host.removeEventListener("toggle", toggled);
            if (host.matches(":popover-open")) host.hidePopover?.();
            host.remove();
        };
    }, [host, enabled]);
}
