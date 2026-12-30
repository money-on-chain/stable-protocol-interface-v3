import React, { useId, useRef, useState } from "react";

import { useProjectTranslation } from "../../helpers/translations";
import { BPRO_CURRENCIES, BPRO_SCENARIOS, useBproForecast } from "../../hooks/useBproForecast";
import ActionMenu from "../ActionMenu";
import BproAnalysisModal from "../BproMethodology/Modal";
import BproOutlookHelp from "../BproOutlookHelp";
import Tooltip from "../Tooltip";
import BproPanel from "./BproPanel";

export default function BproForecast({ children }: { children: React.ReactNode }): JSX.Element {
    const { t, i18n } = useProjectTranslation();
    const openHintId = useId();
    const trigger = useRef<HTMLButtonElement>(null);
    const [view, setView] = useState<"chart" | "analysis">("chart");
    const [index, setIndex] = useState(1);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [origin, setOrigin] = useState<{ x: number; y: number } | undefined>();
    const { data, isPending, isError } = useBproForecast();
    const scenario = "neutral";
    const currency = "btc";

    const value = data?.returns[currency][scenario];
    const label = (key: string, fallback: string) => t(`bproForecast.${key}`, { defaultValue: fallback });
    const status = isPending ? label("loading", "Loading estimate") : label("unavailable", "Estimate unavailable");
    const title = (
        <span className="app-tooltip-copy">
            <BproOutlookHelp />
            {(!data || isError) && <p>{status}</p>}
        </span>
    );

    const openView = (next: "chart" | "analysis", point?: { x: number; y: number }) => {
        if (!trigger.current) return;
        setView(next);
        setOrigin(point);
        setAnchor(trigger.current);
    };
    const closeView = () => {
        setAnchor(null);
        setIndex(1);
    };

    return (
        <>
            <Tooltip title={title} open={anchor ? false : undefined}>
                <button
                    ref={trigger}
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={Boolean(anchor)}
                    aria-describedby={openHintId}
                    onClick={(event) => {
                        const rect = event.currentTarget.getBoundingClientRect();
                        openView(
                            event.shiftKey ? "analysis" : "chart",
                            event.detail > 0
                                ? { x: event.clientX, y: event.clientY }
                                : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
                        );
                    }}
                    className="token-price-strip__bpro-button"
                >
                    {children}
                    <span className="token-price-strip__forecast">
                        <span className="token-price-strip__forecast-window">
                            <span className="token-price-strip__forecast-value" key={`${currency}-${scenario}`}>
                                <strong className={value == null ? "" : value < 0 ? "is-negative" : "is-positive"}>
                                    {value == null
                                        ? "—"
                                        : new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language, {
                                              style: "percent",
                                              maximumFractionDigits: 1,
                                              signDisplay: "exceptZero",
                                          }).format(value)}
                                </strong>
                                <span>
                                    {label("forecast", "BPRO 4-Year Outlook")} · {label("horizonBtc", "4y BTC est.")}
                                </span>
                            </span>
                        </span>
                    </span>
                </button>
            </Tooltip>
            <ActionMenu
                label={label("views.choose", "Open BPRO view")}
                actions={[
                    {
                        id: "chart",
                        label: label("views.chart", "Chart and history"),
                        onSelect: () => openView("chart"),
                    },
                    {
                        id: "analysis",
                        label: label("views.analysis", "Scenario analysis"),
                        onSelect: () => openView("analysis"),
                    },
                ]}
            />
            <span id={openHintId} className="token-price-strip__open-hint">
                {label(
                    "views.hint",
                    "Click to open chart and history. Shift+click or use the menu for scenario analysis."
                )}
            </span>
            {anchor && view === "chart" && (
                <BproPanel
                    anchor={anchor}
                    origin={origin}
                    index={index}
                    onSelect={setIndex}
                    onClose={closeView}
                    data={data}
                    isPending={isPending}
                    isError={isError}
                />
            )}
            {anchor && view === "analysis" && (
                <BproAnalysisModal
                    data={data}
                    scenario={BPRO_SCENARIOS[index % 3]}
                    currency={BPRO_CURRENCIES[Math.floor(index / 3)]}
                    onScenarioChange={(next) => setIndex(Math.floor(index / 3) * 3 + BPRO_SCENARIOS.indexOf(next))}
                    onCurrencyChange={(next) => setIndex(BPRO_CURRENCIES.indexOf(next) * 3 + (index % 3))}
                    onClose={closeView}
                    isPending={isPending}
                    isError={isError}
                />
            )}
        </>
    );
}
