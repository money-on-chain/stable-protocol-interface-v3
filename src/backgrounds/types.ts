import type { ComponentType } from "react";

export type BackgroundTheme = "light" | "dark";

export interface BackgroundDefinition {
    // Omit a theme to keep that project's existing background for that theme.
    themes: Partial<Record<BackgroundTheme, ComponentType>>;
}
