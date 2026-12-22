import { useCallback, useEffect, useRef, useState } from "react";

interface SkyVisit {
    id: number;
    kind: "ufo" | "reentry";
    side: "left" | "right";
}

const randomDelay = (min: number, max: number): number =>
    (min + Math.random() * (max - min)) * 1000;

/** Schedule complete CSS sequences; never change a side while it is visible. */
export function useSkyVisit(): { visit: SkyVisit | null; finish: () => void } {
    const [visit, setVisit] = useState<SkyVisit | null>(null);
    const sequence = useRef(0);
    const finishRef = useRef<() => void>(() => {});

    useEffect(() => {
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );
        let timer: ReturnType<typeof setTimeout> | undefined;
        const eligible = (): boolean =>
            !document.hidden && !reducedMotion.matches;
        const clear = (): void => {
            if (timer !== undefined) clearTimeout(timer);
            timer = undefined;
        };
        const queue = (min: number, max: number): void => {
            clear();
            if (!eligible()) return;
            timer = setTimeout(
                () => {
                    timer = undefined;
                    if (!eligible()) return;
                    setVisit({
                        id: ++sequence.current,
                        kind:
                            document.documentElement.dataset.theme === "dark"
                                ? "ufo"
                                : "reentry",
                        side: Math.random() < 0.5 ? "left" : "right",
                    });
                },
                randomDelay(min, max)
            );
        };
        const reset = (): void => {
            clear();
            setVisit(null);
            // Include the CSS entrance time so the event is visible within 6 s.
            queue(0.5, 1);
        };
        finishRef.current = () => {
            setVisit(null);
            queue(25, 55);
        };

        const observer = new MutationObserver(reset);
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });
        document.addEventListener("visibilitychange", reset);
        reducedMotion.addEventListener("change", reset);
        reset();
        return () => {
            clear();
            observer.disconnect();
            document.removeEventListener("visibilitychange", reset);
            reducedMotion.removeEventListener("change", reset);
            finishRef.current = () => {};
        };
    }, []);

    const finish = useCallback(() => finishRef.current(), []);
    return { visit, finish };
}
