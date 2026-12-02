import React, { useEffect, useState } from "react";

import { useProjectTranslation } from "../../helpers/translations";
import {
    BPRO_CURRENCIES,
    BPRO_SCENARIOS,
    useBproForecast,
} from "../../hooks/useBproForecast";
import BproPanel from "./BproPanel";

// Temporary preview fallback; live API values always take precedence.
const DUMMY_RETURNS = {
    usd: { pessimistic: -0.0343846, neutral: 1.5936364, optimistic: 2.6789837 },
    btc: { pessimistic: -0.0343846, neutral: 0.0524618, optimistic: 0.0692896 },
};
const OPTIONS = BPRO_CURRENCIES.flatMap((currency) =>
    BPRO_SCENARIOS.map((scenario) => ({ currency, scenario }))
);
const DUMMY_ENABLED = import.meta.env.REACT_APP_BPRO_FORECAST_DUMMY !== "false";

export default function BproForecast({
    children,
}: {
    children: React.ReactNode;
}): JSX.Element {
    const { t, i18n } = useProjectTranslation();
    const [index, setIndex] = useState(1);
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const [origin, setOrigin] = useState<
        { x: number; y: number } | undefined
    >();
    const [paused, setPaused] = useState(false);
    const [visible, setVisible] = useState(!document.hidden);
    useEffect(() => {
        const update = () => setVisible(!document.hidden);
        document.addEventListener("visibilitychange", update);
        return () => document.removeEventListener("visibilitychange", update);
    }, []);
    useEffect(() => {
        if (anchor || paused || !visible) return;
        const timer = window.setInterval(
            () => setIndex((current) => (current + 1) % OPTIONS.length),
            5000
        );
        return () => window.clearInterval(timer);
    }, [anchor, paused, visible]);
    const { data, isPending, isError } = useBproForecast();
    const { scenario, currency } = OPTIONS[index];

    const isDummy = DUMMY_ENABLED && !data;
    const value = isDummy
        ? DUMMY_RETURNS[currency][scenario]
        : data?.returns[currency][scenario];
    const label = (key: string, fallback: string) =>
        t(`bproForecast.${key}`, { defaultValue: fallback });
    const names = {
        pessimistic: label("pessimistic", "Pessimistic"),
        neutral: label("neutral", "Neutral"),
        optimistic: label("optimistic", "Optimistic"),
    };
    const status = isPending
        ? label("loading", "Loading estimate")
        : label("unavailable", "Estimate unavailable");
    const title = `${isDummy ? `${label("dummy", "Demo data")} · ` : ""}${label(currency === "usd" ? "description" : "descriptionBtc", currency === "usd" ? "Estimated USD return over 4 years · EMA120" : "Estimated BTC return over 4 years · EMA120")}${data && !isError ? ` · ${data.date}` : ` · ${status}`}`;

    return (
        <>
            <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={Boolean(anchor)}
                aria-label={label("open", "Open BPRO estimate details")}
                onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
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
                title={title}
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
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
                                {names[scenario]} ·{" "}
                                {label(
                                    currency === "usd"
                                        ? "horizon"
                                        : "horizonBtc",
                                    currency === "usd"
                                        ? "4y USD est."
                                        : "4y BTC est."
                                )}
                            </span>
                        </span>
                    </span>
                </span>
            </button>
            {anchor && (
                <BproPanel
                    anchor={anchor}
                    origin={origin}
                    index={index}
                    onSelect={setIndex}
                    onClose={() => setAnchor(null)}
                    data={data}
                    returns={
                        isDummy
                            ? DUMMY_RETURNS
                            : (data?.returns ?? {
                                  usd: {
                                      pessimistic: null,
                                      neutral: null,
                                      optimistic: null,
                                  },
                                  btc: {
                                      pessimistic: null,
                                      neutral: null,
                                      optimistic: null,
                                  },
                              })
                    }
                    isDummy={isDummy}
                    isError={isError}
                />
            )}
        </>
    );
}
