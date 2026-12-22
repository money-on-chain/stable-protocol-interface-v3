import "./Styles.scss";

import {
    type ReactNode,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
} from "react";

import { useTooltipVisibility } from "./useTooltipVisibility";

interface TooltipProps {
    title?: ReactNode;
    children: ReactNode;
    /** Explicit visibility for transient feedback, without hover/focus triggers. */
    open?: boolean;
    /** Reopen transient feedback when the same action succeeds again. */
    activationKey?: number;
}

/** React adaptation of moneyonchain-site's MetricHelp native popover. */
export default function Tooltip({
    title,
    children,
    open: requestedOpen,
    activationKey,
}: TooltipProps) {
    const id = useId();
    const anchor = useRef<HTMLSpanElement>(null);
    const panel = useRef<HTMLSpanElement>(null);
    const hasTitle =
        title !== undefined &&
        title !== null &&
        title !== false &&
        title !== "";

    const { open, reveal, close, dismiss, triggerProps, panelProps } =
        useTooltipVisibility(panel, hasTitle);

    useEffect(() => {
        if (requestedOpen === undefined) return;
        if (requestedOpen) reveal();
        else close();
    }, [requestedOpen, activationKey, reveal, close]);

    useLayoutEffect(() => {
        if (!open || !hasTitle || !panel.current) return;
        const popup = panel.current;
        // Popovers enter the top layer, so modal/table overflow cannot clip them.
        // Browsers without the API still render the fixed panel normally.
        popup.setAttribute("popover", "manual");
        popup.showPopover?.();
        const viewport = window.visualViewport;
        const place = () => {
            if (!anchor.current) return;
            const margin = 8;
            const gap = 8;
            const leftEdge = viewport?.offsetLeft ?? 0;
            const topEdge = viewport?.offsetTop ?? 0;
            const width =
                viewport?.width ?? document.documentElement.clientWidth;
            const height =
                viewport?.height ?? document.documentElement.clientHeight;
            const rect = (
                anchor.current.firstElementChild ?? anchor.current
            ).getBoundingClientRect();
            if (
                rect.bottom <= topEdge ||
                rect.top >= topEdge + height ||
                rect.right <= leftEdge ||
                rect.left >= leftEdge + width
            ) {
                close(true);
                return;
            }
            popup.style.maxWidth = `${Math.min(300, width - 2 * margin)}px`;
            popup.style.maxHeight = `${height - 2 * margin}px`;
            const bounds = popup.getBoundingClientRect();
            const above = rect.top - topEdge - margin - gap;
            const below = topEdge + height - margin - rect.bottom - gap;
            const openAbove = bounds.height <= above || above > below;
            popup.style.maxHeight = `${Math.max(0, openAbove ? above : below)}px`;
            popup.style.setProperty(
                "--tooltip-content-max-height",
                `${Math.max(0, (openAbove ? above : below) - 2)}px`
            );
            const panelHeight = popup.getBoundingClientRect().height;
            const centered = (rect.left + rect.right - bounds.width) / 2;
            const offset = Math.min(24, Math.max(0, bounds.width / 2 - 16));
            const preferred =
                centered + offset + bounds.width > leftEdge + width - margin
                    ? centered - offset
                    : centered + offset;
            const left = Math.max(
                leftEdge + margin,
                Math.min(preferred, leftEdge + width - bounds.width - margin)
            );
            popup.dataset.placement = openAbove ? "top" : "bottom";
            popup.style.setProperty(
                "--tooltip-arrow-left",
                `${Math.max(14, Math.min((rect.left + rect.right) / 2 - left, bounds.width - 14))}px`
            );
            popup.style.left = `${left}px`;
            popup.style.top = `${openAbove ? rect.top - panelHeight - gap : rect.bottom + gap}px`;
        };
        const dismissOutside = (event: PointerEvent) => {
            if (
                event.target instanceof Node &&
                !anchor.current?.contains(event.target) &&
                !popup.contains(event.target)
            ) {
                dismiss();
            }
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            dismiss();
        };
        const onScroll = (event: Event) => {
            if (event.target !== popup) place();
        };
        place();
        const entrance =
            typeof popup.animate === "function" &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? popup.animate(
                      [
                          {
                              opacity: 0,
                              transform: `translateY(${popup.dataset.placement === "top" ? 3 : -3}px)`,
                          },
                          { opacity: 1, transform: "translateY(0)" },
                      ],
                      { duration: 150, easing: "cubic-bezier(0.2, 0, 0, 1)" }
                  )
                : null;
        document.addEventListener("pointerdown", dismissOutside);
        document.addEventListener("keydown", escape, true);
        window.addEventListener("scroll", onScroll, true);
        window.addEventListener("resize", place);
        viewport?.addEventListener("scroll", place);
        viewport?.addEventListener("resize", place);
        return () => {
            entrance?.cancel();
            if (
                typeof popup.hidePopover === "function" &&
                popup.matches(":popover-open")
            )
                popup.hidePopover();
            document.removeEventListener("pointerdown", dismissOutside);
            document.removeEventListener("keydown", escape, true);
            window.removeEventListener("scroll", onScroll, true);
            window.removeEventListener("resize", place);
            viewport?.removeEventListener("scroll", place);
            viewport?.removeEventListener("resize", place);
        };
    }, [open, hasTitle, title, close, dismiss]);

    if (!hasTitle) return <>{children}</>;

    return (
        <>
            <span
                ref={anchor}
                className="app-tooltip-anchor"
                tabIndex={requestedOpen === undefined ? 0 : undefined}
                aria-describedby={open ? id : undefined}
                {...(requestedOpen === undefined ? triggerProps : {})}
            >
                {children}
            </span>
            {open && (
                <span
                    ref={panel}
                    id={id}
                    role="tooltip"
                    className="app-tooltip"
                    {...(requestedOpen === undefined ? panelProps : {})}
                >
                    <span className="app-tooltip__content">{title}</span>
                </span>
            )}
        </>
    );
}
