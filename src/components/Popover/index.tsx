import "../Tooltip/Styles.scss";
import "./Styles.scss";

import { type ReactNode, useCallback, useId, useLayoutEffect, useRef, useState } from "react";

import { getOverlayHorizontalGeometry, getOverlayVerticalGeometry } from "../../helpers/overlayGeometry";
import { suppressTooltips } from "../Tooltip/useTooltipVisibility";

interface PopoverProps {
    label: string;
    trigger: ReactNode;
    children: ReactNode | ((close: () => void) => ReactNode);
    triggerClassName?: string;
    panelClassName?: string;
    overlayAnchor?: (trigger: HTMLButtonElement) => DOMRect | undefined;
    overlayWidth?: number;
    menu?: boolean;
    triggerTestId?: string;
}

/** Click-activated, non-modal details using the same visual treatment as Tooltip. */
export default function Popover({
    label,
    trigger,
    children,
    triggerClassName,
    panelClassName,
    overlayAnchor,
    overlayWidth = 340,
    menu = false,
    triggerTestId,
}: PopoverProps): JSX.Element {
    const id = useId();
    const [open, setOpen] = useState(false);
    const anchor = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const focusLastOnOpen = useRef(false);

    const close = useCallback(() => {
        setOpen(false);
        anchor.current?.focus({ preventScroll: true });
    }, []);

    useLayoutEffect(() => {
        if (!open || !panel.current || !anchor.current) return;
        const popup = panel.current;
        const button = anchor.current;
        const viewport = window.visualViewport;
        const releaseTooltips = suppressTooltips();
        if (typeof popup.showPopover === "function") {
            popup.setAttribute("popover", "manual");
            popup.showPopover();
        }

        const place = () => {
            const margin = 8;
            const gap = menu ? 4 : 8;
            const leftEdge = viewport?.offsetLeft ?? 0;
            const topEdge = viewport?.offsetTop ?? 0;
            const width = viewport?.width ?? document.documentElement.clientWidth;
            const height = viewport?.height ?? document.documentElement.clientHeight;
            const rect = overlayAnchor?.(button) ?? button.getBoundingClientRect();
            if (
                rect.bottom <= topEdge ||
                rect.top >= topEdge + height ||
                rect.right <= leftEdge ||
                rect.left >= leftEdge + width
            ) {
                setOpen(false);
                return;
            }
            if (overlayAnchor) {
                const viewportRect = { left: leftEdge, top: topEdge, width, height };
                const horizontal = getOverlayHorizontalGeometry(rect, viewportRect, overlayWidth);
                popup.style.width = `${horizontal.width}px`;
                popup.style.maxWidth = `${horizontal.width}px`;
                popup.style.left = `${horizontal.left}px`;
                popup.style.setProperty("--popover-anchor-offset", `${horizontal.anchorOffset}px`);
                popup.style.setProperty("--popover-anchor-width", `${horizontal.anchorWidth}px`);
                popup.style.setProperty("--popover-anchor-right", `${horizontal.anchorRight}px`);
                // Measure the complete content after sizing horizontally, not just the visible portion.
                popup.style.setProperty("--popover-anchor-top", "12px");
                const naturalHeight = popup.firstElementChild?.scrollHeight ?? popup.scrollHeight;
                const summaryHeight = popup.querySelector("[data-overlay-summary]")?.getBoundingClientRect().height;
                const headerHeight = popup.querySelector("[data-overlay-header]")?.getBoundingClientRect().height ?? 0;
                const vertical = getOverlayVerticalGeometry(
                    rect,
                    viewportRect,
                    naturalHeight,
                    summaryHeight,
                    headerHeight
                );
                popup.dataset.overlayPlacement = vertical.placement;
                popup.style.top = `${vertical.top}px`;
                popup.style.setProperty("--tooltip-content-max-height", `${vertical.maxHeight}px`);
                popup.style.setProperty("--popover-anchor-top", `${vertical.anchorTop}px`);
                return;
            }
            popup.style.maxWidth = `${Math.min(340, width - 2 * margin)}px`;
            const above = Math.max(0, rect.top - topEdge - gap - margin);
            const below = Math.max(0, topEdge + height - rect.bottom - gap - margin);
            const contentHeight = popup.firstElementChild?.scrollHeight ?? popup.scrollHeight;
            const openBelow = menu
                ? contentHeight + 2 <= below || below >= above
                : contentHeight + 2 > above && below >= above;
            popup.style.setProperty(
                "--tooltip-content-max-height",
                `${Math.max(0, (openBelow ? below : above) - 2)}px`
            );
            const bounds = popup.getBoundingClientRect();
            const center = (rect.left + rect.right) / 2;
            const left = Math.max(
                leftEdge + margin,
                Math.min(
                    menu ? rect.right - bounds.width : center - bounds.width / 2,
                    leftEdge + width - bounds.width - margin
                )
            );
            popup.dataset.placement = openBelow ? "bottom" : "top";
            popup.style.left = `${left}px`;
            popup.style.top = `${openBelow ? rect.bottom + gap : rect.top - bounds.height - gap}px`;
            popup.style.setProperty(
                "--tooltip-arrow-left",
                `${Math.max(14, Math.min(center - left, bounds.width - 14))}px`
            );
        };
        const onOutside = (event: Event) => {
            if (event.target instanceof Node && !button.contains(event.target) && !popup.contains(event.target))
                setOpen(false);
        };
        // Allow the pointer to cross the small gap between trigger and panel.
        let pointerCloseTimer: number | undefined;
        const cancelPointerClose = () => {
            if (pointerCloseTimer === undefined) return;
            window.clearTimeout(pointerCloseTimer);
            pointerCloseTimer = undefined;
        };
        const onPointerEnter = (event: PointerEvent) => {
            if (event.pointerType === "mouse") cancelPointerClose();
        };
        const onPointerLeave = (event: PointerEvent) => {
            if (event.pointerType !== "mouse") return;
            const next = event.relatedTarget;
            if (next instanceof Node && (button.contains(next) || popup.contains(next))) return;
            cancelPointerClose();
            pointerCloseTimer = window.setTimeout(() => setOpen(false), 180);
        };
        const onEscape = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            close();
        };
        const onScroll = (event: Event) => {
            if (!(event.target instanceof Node) || !popup.contains(event.target)) place();
        };
        place();
        if (menu) {
            const items = popup.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)');
            (items[focusLastOnOpen.current ? items.length - 1 : 0] ?? popup).focus({ preventScroll: true });
        } else {
            popup.focus({ preventScroll: true });
        }
        const observer = new ResizeObserver(place);
        observer.observe(popup);
        observer.observe(button);
        const visibilityObserver =
            typeof IntersectionObserver === "function"
                ? new IntersectionObserver(([entry]) => {
                      if (entry && !entry.isIntersecting) setOpen(false);
                  })
                : undefined;
        visibilityObserver?.observe(button);
        document.addEventListener("pointerdown", onOutside);
        if (menu) document.addEventListener("focusin", onOutside);
        button.addEventListener("pointerenter", onPointerEnter);
        button.addEventListener("pointerleave", onPointerLeave);
        popup.addEventListener("pointerenter", onPointerEnter);
        popup.addEventListener("pointerleave", onPointerLeave);
        document.addEventListener("keydown", onEscape, true);
        window.addEventListener("scroll", onScroll, true);
        window.addEventListener("resize", place);
        viewport?.addEventListener("scroll", place);
        viewport?.addEventListener("resize", place);

        return () => {
            releaseTooltips();
            observer.disconnect();
            visibilityObserver?.disconnect();
            if (typeof popup.hidePopover === "function" && popup.matches(":popover-open")) popup.hidePopover();
            document.removeEventListener("pointerdown", onOutside);
            if (menu) document.removeEventListener("focusin", onOutside);
            cancelPointerClose();
            button.removeEventListener("pointerenter", onPointerEnter);
            button.removeEventListener("pointerleave", onPointerLeave);
            popup.removeEventListener("pointerenter", onPointerEnter);
            popup.removeEventListener("pointerleave", onPointerLeave);
            document.removeEventListener("keydown", onEscape, true);
            window.removeEventListener("scroll", onScroll, true);
            window.removeEventListener("resize", place);
            viewport?.removeEventListener("scroll", place);
            viewport?.removeEventListener("resize", place);
        };
    }, [close, open, overlayAnchor, overlayWidth, menu]);

    return (
        <>
            <button
                ref={anchor}
                type="button"
                className={triggerClassName}
                aria-label={label}
                aria-haspopup={menu ? "menu" : "dialog"}
                data-testid={triggerTestId}
                aria-expanded={open}
                aria-controls={open ? id : undefined}
                onClick={() => {
                    focusLastOnOpen.current = false;
                    setOpen((previous) => !previous);
                }}
                onKeyDown={
                    menu
                        ? (event) => {
                              if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                              event.preventDefault();
                              focusLastOnOpen.current = event.key === "ArrowUp";
                              setOpen(true);
                          }
                        : undefined
                }
            >
                {trigger}
            </button>
            {open && (
                <div
                    ref={panel}
                    id={id}
                    role={menu ? "menu" : "dialog"}
                    aria-label={label}
                    tabIndex={-1}
                    onKeyDown={
                        menu
                            ? (event) => {
                                  if (event.key === "Tab") {
                                      close();
                                      return;
                                  }
                                  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
                                  event.preventDefault();
                                  const items = Array.from(
                                      event.currentTarget.querySelectorAll<HTMLElement>(
                                          '[role="menuitem"]:not(:disabled)'
                                      )
                                  );
                                  if (!items.length) return;
                                  const current = items.indexOf(document.activeElement as HTMLElement);
                                  const next =
                                      event.key === "Home"
                                          ? 0
                                          : event.key === "End"
                                            ? items.length - 1
                                            : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) %
                                              items.length;
                                  items[next]?.focus({ preventScroll: true });
                              }
                            : undefined
                    }
                    className={`app-tooltip app-popover${overlayAnchor ? " app-popover--overlay" : ""}${panelClassName ? ` ${panelClassName}` : ""}`}
                >
                    <div className="app-tooltip__content">
                        {typeof children === "function" ? children(close) : children}
                    </div>
                </div>
            )}
        </>
    );
}
