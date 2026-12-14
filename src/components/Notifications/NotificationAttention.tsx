import "./NotificationAttention.scss";

import { useEffect, useRef } from "react";

import type { NotificationCenterItem } from "./types";

interface SurfaceGlow {
    target: HTMLElement;
    stop: () => void;
}

function glowSurface(
    target: HTMLElement,
    reduced: boolean,
    finished: () => void
): SurfaceGlow {
    const originalPosition = target.style.position;
    const positioned = getComputedStyle(target).position === "static";
    if (positioned) target.style.position = "relative";
    const edge = document.createElement("span");
    edge.className = "notification-surface-glow";
    edge.setAttribute("aria-hidden", "true");
    target.appendChild(edge);
    // Animate a dedicated decoration: application shadows and opaque children
    // cannot cover the ring, and the surface's own styling stays intact.
    const animation = edge.animate(
        reduced
            ? [{ opacity: 0.8 }, { opacity: 0.8 }]
            : [
                  { opacity: 0.35, offset: 0 },
                  { opacity: 1, offset: 0.2 },
                  { opacity: 0.8, offset: 0.6 },
                  { opacity: 0, offset: 1 },
              ],
        {
            duration: reduced ? 1200 : 1800,
            iterations: reduced ? 1 : 2,
            easing: "ease-in-out",
        }
    );
    const stop = () => {
        animation.onfinish = null;
        animation.cancel();
        edge.remove();
        if (positioned && target.style.position === "relative")
            target.style.position = originalPosition;
    };
    animation.onfinish = () => {
        stop();
        finished();
    };
    return { target, stop };
}

/** A decorative edge on the requesting card/modal; never a screen-wide layer. */
export function NotificationAttention({
    notifications,
}: {
    notifications: NotificationCenterItem[];
}) {
    const seen = useRef(new Set<string>());
    const running = useRef(new Map<string, SurfaceGlow>());
    useEffect(() => {
        const active = new Set(
            notifications
                .filter((item) => item.attention && item.requiresAction)
                .map((item) => `${item.id}:${item.revision ?? 0}`)
        );
        for (const [key, glow] of running.current) {
            if (!active.has(key)) {
                glow.stop();
                running.current.delete(key);
            }
        }
        for (const item of notifications) {
            const key = `${item.id}:${item.revision ?? 0}`;
            if (!active.has(key) || seen.current.has(key)) continue;
            const target = item.attentionTarget;
            if (!target?.isConnected) continue;
            seen.current.add(key);
            // Repeated requests on one surface restart one ring, without stacking.
            for (const [previous, glow] of running.current) {
                if (glow.target === target) {
                    glow.stop();
                    running.current.delete(previous);
                }
            }
            const reduced = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;
            running.current.set(
                key,
                glowSurface(target, reduced, () => running.current.delete(key))
            );
        }
    }, [notifications]);
    useEffect(() => {
        const glows = running.current;
        const seenKeys = seen.current;
        return () => {
            glows.forEach((glow, key) => {
                glow.stop();
                seenKeys.delete(key);
            });
            glows.clear();
        };
    }, []);
    return null;
}
