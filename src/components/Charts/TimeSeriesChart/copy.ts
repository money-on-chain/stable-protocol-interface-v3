import type { TFunction } from "i18next";

const defaults = {
    exports: "Download chart",
    jpg: "Download JPG",
    svg: "Download SVG",
    csv: "Download CSV",
    exportError: "The chart could not be downloaded. Please try again.",
    leftAxis: "Left axis · solid grid",
    rightAxis: "Right axis · dashed grid",
    autoScale: "Auto vertical scale",
    limitedHistory:
        "Only one complete four-year comparison is available. Dots show that comparison; a curve needs more dates with observations from four years earlier.",
    noComparisons:
        "The available history has no complete four-year periods to compare.",
    unavailableHistory: "Not enough history yet",
    unavailableHistoryDetail:
        "Each comparison needs prices from four years earlier.",
    availableFrom: "Four-year comparisons available from {{date}}",
    unavailableHistoryNote: "Hatched sections have no four-year return data.",
    loading: "Loading historical data…",
    error: "Historical data could not be loaded.",
    retry: "Retry",
    reset: "Reset view",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    pan: "Pan",
    select: "Select range",
    help: "Drag to zoom into a period. Space + drag to pan (or use Pan). Wheel or pinch to zoom. Keyboard: +, −, arrows and Home.",
    panRange: "Pan selected period",
    start: "Period start",
    end: "Period end",
    all: "All",
    oneYear: "1Y",
    month: "{{months}}M",
    difference: "Actual minus projected (percentage points)",
    observed: "Actual return",
    predicted: "Projected return",
    above: "Area: BPRO above prediction",
    below: "Area: BPRO below prediction",
};

export type ChartCopy = typeof defaults;

export function getChartCopy(t: TFunction): ChartCopy {
    return Object.fromEntries(
        Object.entries(defaults).map(([key, value]) => [
            key,
            t(`bproForecast.chart.${key}`, { defaultValue: value }),
        ])
    ) as ChartCopy;
}
