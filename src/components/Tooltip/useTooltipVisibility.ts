import {
    type PointerEvent,
    type RefObject,
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

// One owner across all instances, including amounts in different tables/modals.
let activeTooltip: { close: (immediate?: boolean) => void } | null = null;
let tooltipSuppressionCount = 0;

/** Interactive overlays take precedence over passive tooltip hints. */
export function suppressTooltips(): () => void {
    tooltipSuppressionCount++;
    activeTooltip?.close(true);
    let released = false;
    return () => {
        if (released) return;
        released = true;
        tooltipSuppressionCount--;
    };
}

export function useTooltipVisibility(
    panel: RefObject<HTMLSpanElement>,
    enabled: boolean
) {
    const [open, setOpen] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>();
    const exitAnimation = useRef<Animation | null>(null);
    const hovered = useRef(false);
    const overPanel = useRef(false);
    const keyboardFocus = useRef(false);
    const dismissed = useRef(false);
    const pointerType = useRef("mouse");

    const cancelTimer = useCallback(() => clearTimeout(timer.current), []);
    const close = useCallback(
        function closeTooltip(immediate = false) {
            clearTimeout(timer.current);
            overPanel.current = false;
            keyboardFocus.current = false;
            const popup = panel.current;
            const finish = () => {
                exitAnimation.current = null;
                if (
                    popup &&
                    typeof popup.hidePopover === "function" &&
                    popup.matches(":popover-open")
                )
                    popup.hidePopover();
                if (activeTooltip?.close === closeTooltip) activeTooltip = null;
                setOpen(false);
            };
            if (exitAnimation.current) {
                if (!immediate) return;
                exitAnimation.current.cancel();
                exitAnimation.current = null;
            }
            if (
                immediate ||
                !popup ||
                typeof popup.animate !== "function" ||
                window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ) {
                popup
                    ?.getAnimations()
                    .forEach((animation) => animation.cancel());
                finish();
                return;
            }
            const current = getComputedStyle(popup);
            const opacity = current.opacity;
            const transform = current.transform;
            popup.getAnimations().forEach((animation) => animation.cancel());
            popup.style.pointerEvents = "none";
            const animation = popup.animate(
                [
                    { opacity, transform },
                    {
                        opacity: 0,
                        transform: `translateY(${popup.dataset.placement === "top" ? 3 : -3}px)`,
                    },
                ],
                { duration: 100, easing: "ease-in", fill: "forwards" }
            );
            exitAnimation.current = animation;
            void animation.finished.then(
                () => {
                    if (exitAnimation.current === animation) finish();
                },
                () => {}
            );
        },
        [panel]
    );
    const show = useCallback(() => {
        clearTimeout(timer.current);
        if (!enabled || dismissed.current || tooltipSuppressionCount > 0) return;
        if (activeTooltip?.close !== close) activeTooltip?.close(true);
        exitAnimation.current?.cancel();
        exitAnimation.current = null;
        if (panel.current) panel.current.style.pointerEvents = "";
        activeTooltip = { close };
        setOpen(true);
    }, [close, enabled, panel]);
    const dismiss = useCallback(() => {
        dismissed.current = true;
        close(true);
    }, [close]);
    const scheduleClose = () => {
        cancelTimer();
        if (!keyboardFocus.current)
            timer.current = setTimeout(() => {
                if (!hovered.current && !overPanel.current) close();
            }, 100);
    };

    useEffect(() => {
        if (!enabled) close(true);
    }, [enabled, close]);
    useEffect(
        () => () => {
            clearTimeout(timer.current);
            exitAnimation.current?.cancel();
            if (activeTooltip?.close === close) activeTooltip = null;
        },
        [close]
    );

    return {
        open,
        reveal: useCallback(() => {
            dismissed.current = false;
            show();
        }, [show]),
        close,
        dismiss,
        triggerProps: {
            onPointerEnter: (event: PointerEvent<HTMLSpanElement>) => {
                if (event.pointerType === "touch" || tooltipSuppressionCount > 0) return;
                hovered.current = true;
                dismissed.current = false;
                cancelTimer();
                timer.current = setTimeout(show, 100);
            },
            onPointerLeave: (event: PointerEvent<HTMLSpanElement>) => {
                if (event.pointerType === "touch") return;
                hovered.current = false;
                dismissed.current = false;
                scheduleClose();
            },
            onPointerDown: (event: PointerEvent<HTMLSpanElement>) => {
                pointerType.current = event.pointerType;
                if (event.pointerType !== "touch") dismiss();
            },
            onFocus: (event: React.FocusEvent<HTMLSpanElement>) => {
                // Mouse/touch focus must not reopen a tooltip just dismissed by click.
                if (!event.currentTarget.matches(":focus-visible")) return;
                keyboardFocus.current = true;
                dismissed.current = false;
                show();
            },
            onBlur: () => {
                keyboardFocus.current = false;
                dismissed.current = false;
                close(true);
            },
            onClick: () => {
                if (pointerType.current !== "touch") {
                    dismiss();
                    return;
                }
                if (open) dismiss();
                else {
                    dismissed.current = false;
                    show();
                }
            },
            onKeyDown: (event: React.KeyboardEvent<HTMLSpanElement>) => {
                pointerType.current = "keyboard";
                if (
                    event.target === event.currentTarget &&
                    (event.key === "Enter" || event.key === " ")
                ) {
                    event.preventDefault();
                    dismiss();
                }
            },
        },
        panelProps: {
            onPointerEnter: () => {
                overPanel.current = true;
                cancelTimer();
            },
            onPointerLeave: () => {
                overPanel.current = false;
                scheduleClose();
            },
        },
    };
}
