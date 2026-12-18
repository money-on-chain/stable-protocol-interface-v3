import "./Styles.scss";

import React, { useEffect, useId, useRef } from "react";

import { chartCopy } from "./copy";
import { mountTimeSeriesChart } from "./engine";

interface Props {
    title: string;
    description: string;
    locale: string;
    endpoint: string;
    trace?: string;
    historyEndpoint?: string;
    scenario?: string;
    unit?: string;
    currency?: string;
}

// React shell for the website's native SVG chart and interaction engine.
export default function TimeSeriesChart({
    title,
    description,
    locale,
    endpoint,
    trace = "Difference",
    historyEndpoint,
    scenario = "neutral",
    unit = "%",
    currency = "btc",
}: Props): JSX.Element {
    const ref = useRef<HTMLDivElement>(null);
    const id = `chart-${useId().replace(/:/g, "")}`;
    const es = locale.startsWith("es");
    const copy = chartCopy(es);
    const hasPrediction = Boolean(historyEndpoint);
    const color = "var(--chart-history-color)";
    useEffect(() => {
        if (ref.current) return mountTimeSeriesChart(ref.current);
    }, [
        locale,
        title,
        endpoint,
        trace,
        historyEndpoint,
        scenario,
        unit,
        currency,
    ]);
    return (
        <div
            className="bpro-history"
            key={`${locale}-${title}-${endpoint}-${trace}-${historyEndpoint}-${scenario}-${unit}-${currency}`}
        >
            <div
                ref={ref}
                className="time-chart"
                data-loading="true"
                aria-busy="true"
                data-time-chart
                data-endpoint={endpoint}
                data-trace={trace}
                data-history-endpoint={historyEndpoint}
                data-scenario={scenario}
                data-series={JSON.stringify([
                    {
                        trace,
                        label: es ? "BPRO observado" : "Observed BPRO",
                        compare: hasPrediction,
                        aboveLabel: es
                            ? "Área: BPRO por encima"
                            : "Area: BPRO above prediction",
                        belowLabel: es
                            ? "Área: BPRO por debajo"
                            : "Area: BPRO below prediction",
                        color,
                        lineWidth: 2.75,
                        fillOpacity: 0.32,
                    },
                    ...(hasPrediction
                        ? [
                              {
                                  trace,
                                  label: es
                                      ? "BPRO predicho · 4 años"
                                      : "Predicted BPRO · 4 years",
                                  color: "var(--chart-simulation-color)",
                                  lineWidth: 2.5,
                                  fillOpacity: 0,
                                  prediction: true,
                              },
                          ]
                        : []),
                ])}
                data-unit={unit}
                data-currency={currency}
                data-annotations="[]"
                data-locale={es ? "es" : "en"}
                data-copy={JSON.stringify(copy)}
            >
                <div className="chart-heading">
                    <h4 title={description}>{title}</h4>
                    <details className="export-menu" data-export-menu>
                        <summary aria-label={copy.exports}>⋮</summary>
                        <div className="export-options">
                            <button type="button" data-export="jpg" disabled>
                                {copy.jpg}
                            </button>
                            <button type="button" data-export="svg" disabled>
                                {copy.svg}
                            </button>
                            <button type="button" data-export="csv" disabled>
                                {copy.csv}
                            </button>
                        </div>
                    </details>
                </div>
                <div className="legend" data-legend />
                <div className="toolbar" aria-label={title}>
                    {[1, 3, 6, 12].map((months) => (
                        <button
                            type="button"
                            key={months}
                            data-months={months}
                            aria-pressed="false"
                        >
                            {months === 12 ? (es ? "1A" : "1Y") : `${months}M`}
                        </button>
                    ))}
                    <button type="button" data-all>
                        {es ? "Todo" : "All"}
                    </button>
                    <button type="button" data-zoom-in aria-label={copy.zoomIn}>
                        +
                    </button>
                    <button
                        type="button"
                        data-zoom-out
                        aria-label={copy.zoomOut}
                    >
                        −
                    </button>
                    <button type="button" data-mode aria-pressed="false">
                        {copy.pan}
                    </button>
                    <button type="button" data-reset>
                        {copy.reset}
                    </button>
                    <label className="scale-switch">
                        <input
                            type="checkbox"
                            role="switch"
                            data-auto-scale
                            defaultChecked
                        />
                        <span className="scale-track" aria-hidden="true" />
                        <span>{copy.autoScale}</span>
                    </label>
                    <output data-range />
                </div>
                <button type="button" data-retry hidden>
                    {copy.retry}
                </button>
                <div
                    className="plot"
                    tabIndex={0}
                    role="group"
                    aria-label={title}
                    aria-describedby={`${id}-instructions`}
                >
                    <p role="status" data-status>
                        {copy.loading}
                    </p>
                    <svg
                        viewBox="0 0 1000 360"
                        preserveAspectRatio="xMidYMid meet"
                        role="img"
                        aria-label={title}
                    >
                        <defs>
                            <linearGradient
                                id={`${id}-fill`}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop
                                    offset="0%"
                                    stopColor={color}
                                    stopOpacity="0.32"
                                />
                                <stop
                                    offset="100%"
                                    stopColor={color}
                                    stopOpacity="0"
                                />
                            </linearGradient>
                            <clipPath id={`${id}-clip`}>
                                <rect x="140" y="16" width="838" height="304" />
                            </clipPath>
                        </defs>
                        <g data-grid />
                        <g clipPath={`url(#${id}-clip)`}>
                            <path data-area fill={`url(#${id}-fill)`} />
                            <path
                                data-line
                                fill="none"
                                stroke={color}
                                strokeWidth="2.75"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                                vectorEffect="non-scaling-stroke"
                            />
                            <line
                                data-cursor
                                y1="16"
                                y2="320"
                                stroke="var(--muted)"
                                strokeDasharray="4 4"
                                visibility="hidden"
                            />
                            <circle
                                data-dot
                                r="5"
                                fill={color}
                                stroke="var(--bg)"
                                strokeWidth="3"
                                visibility="hidden"
                            />
                            <rect
                                data-selection
                                y="16"
                                height="304"
                                fill="var(--chart-ui-color)"
                                fillOpacity=".16"
                                visibility="hidden"
                            />
                        </g>
                        <g data-annotations-layer />
                    </svg>
                    <div className="last-value" data-last hidden />
                    <div className="cursor-date" data-cursor-date hidden />
                    <div className="tooltip" data-tooltip hidden />
                </div>
                <div className="navigator" data-navigator hidden>
                    <svg
                        viewBox="0 0 1000 54"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                    >
                        <path
                            data-mini
                            fill="none"
                            stroke={color}
                            strokeWidth="1.5"
                            vectorEffect="non-scaling-stroke"
                        />
                        <rect
                            data-window
                            y="0"
                            height="54"
                            fill="var(--chart-ui-color)"
                            fillOpacity=".12"
                            stroke="var(--chart-ui-color)"
                        />
                    </svg>
                    <div className="nav-window" data-nav-window>
                        <button
                            type="button"
                            className="nav-handle"
                            data-nav-edge="start"
                            aria-label={copy.start}
                        >
                            <span aria-hidden="true">Ⅱ</span>
                        </button>
                        <button
                            type="button"
                            className="nav-center"
                            data-nav-edge="pan"
                            aria-label={copy.panRange}
                        />
                        <button
                            type="button"
                            className="nav-handle"
                            data-nav-edge="end"
                            aria-label={copy.end}
                        >
                            <span aria-hidden="true">Ⅱ</span>
                        </button>
                    </div>
                </div>
                <div className="chart-instructions">
                    <p>{description}</p>
                    <p className="instructions" id={`${id}-instructions`}>
                        {copy.help}
                    </p>
                </div>
            </div>
        </div>
    );
}
