import type { ChartCopy } from "./copy";

export interface ChartMountOptions {
    title: string;
    description: string;
    locale: string;
    historyEndpoint: string;
    scenario: string;
    currency: string;
    copy: ChartCopy;
}
let nextChartId = 0;
const escapeHtml = (value: string) =>
    value.replace(
        /[&<>"']/g,
        (char) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[char]!
    );

/** The engine owns the chart DOM; React portals the shared tooltip into data-title-help. */
export function createChartRoot(options: ChartMountOptions): HTMLElement {
    const root = document.createElement("div");
    const { copy } = options;
    const id = `bpro-chart-${++nextChartId}`;
    const title = escapeHtml(options.title),
        description = escapeHtml(options.description);
    const text = (key: keyof ChartCopy) => escapeHtml(copy[key]);
    const color = "var(--chart-history-color)";
    root.className = "time-chart";
    root.dataset.timeChart = "";
    root.dataset.loading = "true";
    root.setAttribute("aria-busy", "true");
    root.dataset.historyEndpoint = options.historyEndpoint;
    root.dataset.scenario = options.scenario;
    root.dataset.currency = options.currency;
    root.dataset.unit = "%";
    root.dataset.locale = options.locale;
    root.dataset.annotations = "[]";
    root.dataset.series = JSON.stringify([
        {
            label: copy.observed,
            compare: true,
            aboveLabel: copy.above,
            belowLabel: copy.below,
            color,
            lineWidth: 2.75,
            fillOpacity: 0.32,
        },
        {
            label: copy.predicted,
            prediction: true,
            color: "var(--chart-prediction-color)",
            lineWidth: 2.5,
            fillOpacity: 0,
        },
    ]);
    root.innerHTML = `
        <div class="chart-heading"><div class="chart-heading__title"><h4>${title}</h4><span data-title-help></span></div>
            <details class="export-menu" data-export-menu><summary aria-label="${text("exports")}">⋮</summary>
                <div class="export-options"><button type="button" data-export="jpg" disabled>${text("jpg")}</button><button type="button" data-export="svg" disabled>${text("svg")}</button><button type="button" data-export="csv" disabled>${text("csv")}</button></div>
            </details>
        </div>
        <div class="legend" data-legend></div>
        <p class="history-note" data-history-note role="status" hidden></p>
        <p class="history-note" data-availability-note hidden></p>
        <div class="toolbar" aria-label="${title}">
            ${[1, 3, 6, 12].map((months) => `<button type="button" data-months="${months}" aria-pressed="false">${months === 12 ? text("oneYear") : text("month").replace("{{months}}", String(months))}</button>`).join("")}
            <button type="button" data-all>${text("all")}</button>
            <button type="button" data-zoom-in aria-label="${text("zoomIn")}">+</button><button type="button" data-zoom-out aria-label="${text("zoomOut")}">−</button>
            <button type="button" data-mode aria-pressed="false">${text("pan")}</button><button type="button" data-reset>${text("reset")}</button>
            <label class="scale-switch"><input type="checkbox" role="switch" data-auto-scale checked><span class="scale-track" aria-hidden="true"></span><span>${text("autoScale")}</span></label><output data-range></output>
        </div>
        <button type="button" data-retry hidden>${text("retry")}</button>
        <div class="plot" tabindex="0" role="group" aria-label="${title}" aria-describedby="${id}-instructions">
            <p role="status" data-status>${text("loading")}</p>
            <svg viewBox="0 0 1000 360" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${title}">
                <defs><linearGradient id="${id}-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${color}" stop-opacity=".32"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient><pattern id="${id}-unavailable" data-gap-pattern patternUnits="userSpaceOnUse" width="12" height="12"><path d="M-3,3 L3,-3 M0,12 L12,0 M9,15 L15,9" stroke="var(--muted)" stroke-opacity=".1" stroke-width="1"/></pattern><clipPath id="${id}-clip"><rect x="140" y="16" width="838" height="304"/></clipPath></defs>
                <g data-grid></g>
                <g clip-path="url(#${id}-clip)"><path data-area fill="url(#${id}-fill)"/><path data-line fill="none" stroke="${color}" stroke-width="2.75" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><line data-cursor y1="16" y2="320" stroke="var(--muted)" stroke-dasharray="4 4" visibility="hidden"/><circle data-dot r="5" fill="${color}" stroke="var(--bg)" stroke-width="3" visibility="hidden"/><rect data-selection y="16" height="304" fill="var(--chart-ui-color)" fill-opacity=".16" visibility="hidden"/></g><g data-annotations-layer></g>
            </svg>
            <div class="history-gap-cards" data-gap-cards></div>
            <div class="last-value" data-last hidden></div><div class="cursor-date" data-cursor-date hidden></div><div class="tooltip" data-tooltip hidden></div>
        </div>
        <div class="navigator" data-navigator hidden>
            <svg viewBox="0 0 1000 54" preserveAspectRatio="none" aria-hidden="true"><path data-mini fill="none" stroke="${color}" stroke-width="1.5" vector-effect="non-scaling-stroke"/><rect data-window y="0" height="54" fill="var(--chart-ui-color)" fill-opacity=".12" stroke="var(--chart-ui-color)"/></svg>
            <div class="nav-window" data-nav-window><button type="button" class="nav-handle" data-nav-edge="start" aria-label="${text("start")}"><span aria-hidden="true">Ⅱ</span></button><button type="button" class="nav-center" data-nav-edge="pan" aria-label="${text("panRange")}"></button><button type="button" class="nav-handle" data-nav-edge="end" aria-label="${text("end")}"><span aria-hidden="true">Ⅱ</span></button></div>
        </div>
        <div class="chart-instructions"><p>${description}</p><p class="instructions" id="${id}-instructions">${text("help")}</p></div>`;
    return root;
}
