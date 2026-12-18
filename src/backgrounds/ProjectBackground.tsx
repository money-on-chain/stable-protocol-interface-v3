import "./mobile.scss";

import type { ReactElement } from "react";
import {
    useEffect,
    useLayoutEffect,
    useState,
    useSyncExternalStore,
} from "react";

import type { BackgroundDefinition, BackgroundTheme } from "./types";

const mobileViewport = window.matchMedia(
    "(max-width: 768px), (hover: none) and (pointer: coarse)"
);

function readMobile(): boolean {
    return mobileViewport.matches;
}

function subscribeMobile(onChange: () => void): () => void {
    mobileViewport.addEventListener("change", onChange);
    return () => mobileViewport.removeEventListener("change", onChange);
}

const project = import.meta.env.REACT_APP_ENVIRONMENT_APP_PROJECT.toLowerCase();

function readTheme(): BackgroundTheme {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribeTheme(onChange: () => void): () => void {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
}

export default function ProjectBackground(): ReactElement | null {
    const theme = useSyncExternalStore(subscribeTheme, readTheme);
    const mobile = useSyncExternalStore(subscribeMobile, readMobile);
    const [definition, setDefinition] = useState<BackgroundDefinition | null>(
        null
    );

    useEffect(() => {
        let cancelled = false;
        void import("@project-background").then(
            (module) => {
                if (!cancelled) setDefinition(module.default);
            },
            (error: unknown) =>
                console.warn("Could not load project background", error)
        );
        return () => {
            cancelled = true;
        };
    }, []);

    const configuredScene = definition?.themes[theme];
    const Scene = mobile ? undefined : configuredScene;

    useLayoutEffect(() => {
        const root = document.documentElement;
        if (Scene) root.dataset.backgroundScene = project;
        if (mobile && configuredScene) root.dataset.backgroundMobile = project;
        return () => {
            if (root.dataset.backgroundScene === project)
                delete root.dataset.backgroundScene;
            if (root.dataset.backgroundMobile === project)
                delete root.dataset.backgroundMobile;
        };
    }, [Scene, configuredScene, mobile]);

    return Scene ? <Scene /> : null;
}
