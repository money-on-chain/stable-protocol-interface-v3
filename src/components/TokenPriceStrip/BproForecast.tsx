import React, { useId, useState } from "react";

import { useProjectTranslation } from "../../helpers/translations";
import { useBproForecast } from "../../hooks/useBproForecast";
import Tooltip from "../Tooltip";
import BproOutlookHelp from "./BproOutlookHelp";
import BproPanel from "./BproPanel";

export default function BproForecast({
    children,
}: {
    children: React.ReactNode;
}): JSX.Element {
    const { t, i18n } = useProjectTranslation();
    const openHintId = useId();
    const [index, setIndex] = useState(1);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [origin, setOrigin] = useState<
        { x: number; y: number } | undefined
    >();
    const { data, isPending, isError } = useBproForecast();
    const scenario = "neutral";
    const currency = "btc";

    const value = data?.returns[currency][scenario];
    const label = (key: string, fallback: string) =>
        t(`bproForecast.${key}`, { defaultValue: fallback });
    const status = isPending
        ? label("loading", "Loading estimate")
        : label("unavailable", "Estimate unavailable");
    const title = (
        <span className="app-tooltip-copy">
            <BproOutlookHelp />
            <p>{data && !isError ? data.date : status}</p>
        </span>
    );

    return (
        <>
            <Tooltip title={title} open={anchor ? false : undefined}>
                <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={Boolean(anchor)}
                    aria-describedby={openHintId}
                    onClick={(event) => {
                        const rect =
                            event.currentTarget.getBoundingClientRect();
                        setOrigin(
                            event.detail > 0
                                ? { x: event.clientX, y: event.clientY }
                                : {
                                      x: rect.left + rect.width / 2,
                                      y: rect.top + rect.height / 2,
                                  }
                        );
                        setAnchor(event.currentTarget);
                    }}
                    className="token-price-strip__bpro-button"
                >
                    {children}
                    <span className="token-price-strip__forecast">
                        <span className="token-price-strip__forecast-window">
                            <span
                                className="token-price-strip__forecast-value"
                                key={`${currency}-${scenario}`}
                            >
                                <strong
                                    className={
                                        value == null
                                            ? ""
                                            : value < 0
                                              ? "is-negative"
                                              : "is-positive"
                                    }
                                >
                                    {value == null
                                        ? "—"
                                        : new Intl.NumberFormat(
                                              i18n.resolvedLanguage ||
                                                  i18n.language,
                                              {
                                                  style: "percent",
                                                  maximumFractionDigits: 1,
                                                  signDisplay: "exceptZero",
                                              }
                                          ).format(value)}
                                    <svg
                                        className="token-price-strip__open-icon"
                                        width="12"
                                        height="12"
                                        viewBox="0 0 12 12"
                                        fill="none"
                                        aria-hidden="true"
                                    >
                                        <path
                                            d="m3 4.5 3 3 3-3"
                                            stroke="currentColor"
                                            strokeWidth="1.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                </strong>
                                <span>
                                    {label("forecast", "BPRO 4-Year Outlook")} ·{" "}
                                    {label("horizonBtc", "4y BTC est.")}
                                </span>
                            </span>
                        </span>
                    </span>
                </button>
            </Tooltip>
            <span id={openHintId} className="token-price-strip__open-hint">
                {label("open", "Open BPRO estimate details")}
            </span>
            {anchor && (
                <BproPanel
                    anchor={anchor}
                    origin={origin}
                    index={index}
                    onSelect={setIndex}
                    onClose={() => {
                        setAnchor(null);
                        setIndex(1);
                    }}
                    data={data}
                    isPending={isPending}
                    isError={isError}
                />
            )}
        </>
    );
}
