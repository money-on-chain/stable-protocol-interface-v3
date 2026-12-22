import { useLayoutEffect } from "react";

/** History sits below the menu; active notices stay anchored to the lower edge. */
export function useNotificationPosition(
    host: HTMLElement,
    enabled: boolean,
    placement: "top" | "bottom" = "top"
) {
    useLayoutEffect(() => {
        if (!enabled) return;
        const menu = document.querySelector<HTMLElement>(".menu-bar");
        const position = () => {
            const bottom = menu?.getBoundingClientRect().bottom ?? 64;
            const top = bottom > 0 ? Math.max(12, bottom + 12) : 16;
            host.style.top =
                placement === "bottom"
                    ? "auto"
                    : `${Math.min(top, Math.max(12, window.innerHeight - 160))}px`;
            host.style.bottom = placement === "bottom" ? "16px" : "auto";
            host.style.right = "16px";
            host.style.setProperty(
                "--notification-available-height",
                `${Math.max(120, window.innerHeight - Math.min(top, Math.max(12, window.innerHeight - 160)) - 16)}px`
            );
        };
        position();
        const observer = new ResizeObserver(position);
        const menuPosition = new MutationObserver(position);
        if (menu) {
            observer.observe(menu);
            menuPosition.observe(menu, {
                attributes: true,
                attributeFilter: ["class"],
            });
        }
        window.addEventListener("resize", position);
        window.addEventListener("scroll", position, { passive: true });
        return () => {
            observer.disconnect();
            menuPosition.disconnect();
            window.removeEventListener("resize", position);
            window.removeEventListener("scroll", position);
        };
    }, [host, enabled, placement]);
}
