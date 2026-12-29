import "../CardHeaderMetrics/Styles.scss";

import React, { useCallback, useEffect, useRef, useState } from "react";

import { useWalletContext } from "../../context/Wallet";
import { transformTransitionMs } from "../../helpers/transitionDuration";
import { useProjectTranslation } from "../../helpers/translations";
import {
    BPRO_CURRENCIES,
    BPRO_SCENARIOS,
    type Forecast,
} from "../../hooks/useBproForecast";
import { PrecisionNumbers } from "../PrecisionNumbers";
import Tooltip from "../Tooltip";
import BproHistory from "./BproHistory";
import BproOutlookHelp from "./BproOutlookHelp";
import MetricHelp from "./MetricHelp";

interface Props {
    anchor: HTMLElement;
    origin?: { x: number; y: number };
    index: number;
    onSelect: (index: number) => void;
    onClose: () => void;
    data: Forecast | undefined;
    isPending: boolean;
    isError: boolean;
}

export default function BproPanel({
    anchor,
    origin,
    index,
    onSelect,
    onClose,
    data,
    isPending,
    isError,
}: Props): JSX.Element {
    const ref = useRef<HTMLDialogElement>(null);
    const [entered, setEntered] = useState(false);
    const [closing, setClosing] = useState(false);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    const closeCompleted = useRef(false);
    const finishClose = useCallback(() => {
        if (closeCompleted.current) return;
        closeCompleted.current = true;
        onCloseRef.current();
    }, []);
    useEffect(() => {
        if (!closing) return;
        const surface = ref.current?.querySelector<HTMLElement>(
            ".bpro-panel__surface"
        );
        const style = surface ? getComputedStyle(surface) : null;
        const duration = style
            ? transformTransitionMs(
                  style.transitionProperty,
                  style.transitionDuration,
                  style.transitionDelay
              )
            : 0;
        // transitionend is not guaranteed (hidden tab, CSS changes, reduced motion).
        const timer = window.setTimeout(finishClose, duration + 100);
        const onVisibility = () => {
            if (document.hidden) finishClose();
        };
        document.addEventListener("visibilitychange", onVisibility);
        onVisibility();
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [closing, finishClose]);
    const close = () => {
        if (
            !entered ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
            finishClose();
            return;
        }
        setClosing(true);
        setEntered(false);
    };
    const { t, i18n } = useProjectTranslation();
    const { contractProtocolStatusV1 } = useWalletContext();
    const label = (key: string, fallback: string) =>
        t(`bproForecast.${key}`, { defaultValue: fallback });
    const currency = BPRO_CURRENCIES[Math.floor(index / 3)];
    const scenario = BPRO_SCENARIOS[index % 3];
    const currentBproPrice =
        currency === "btc"
            ? contractProtocolStatusV1.data?.bproTecPrice
            : contractProtocolStatusV1.data?.bproUsdPrice;
    const projectedReturn = data?.returns[currency][scenario];
    const predictionTone =
        projectedReturn == null || projectedReturn === 0
            ? "neutral"
            : projectedReturn > 0
              ? "positive"
              : "negative";
    const locale = i18n.resolvedLanguage || i18n.language;
    const percent = (value: number | null | undefined) =>
        value == null
            ? "—"
            : new Intl.NumberFormat(locale, {
                  style: "percent",
                  maximumFractionDigits: 2,
                  signDisplay: "exceptZero",
              }).format(value);
    const number = (value: number | null | undefined) =>
        value == null
            ? "—"
            : new Intl.NumberFormat(locale, {
                  maximumFractionDigits: 2,
              }).format(value);
    const price = data?.prices[currency][scenario];
    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        const position = () => {
            const rect = anchor.getBoundingClientRect();
            const margin = window.innerWidth < 600 ? 8 : 20;
            const width = Math.min(1440, window.innerWidth - margin * 2);
            const height = window.innerHeight - margin * 2;
            const left = (window.innerWidth - width) / 2;
            dialog.style.left = `${left}px`;
            dialog.style.width = `${width}px`;
            dialog.style.maxHeight = `${height}px`;
            const top = Math.max(
                margin,
                (window.innerHeight - dialog.offsetHeight) / 2
            );
            dialog.style.top = `${top}px`;
            const sourceX = origin?.x ?? rect.left + rect.width / 2;
            const sourceY = origin?.y ?? rect.top + rect.height / 2;
            dialog.style.setProperty(
                "--prediction-origin-x",
                `${sourceX - left}px`
            );
            dialog.style.setProperty(
                "--prediction-origin-y",
                `${sourceY - top}px`
            );
        };
        position();
        dialog.showModal();
        position();
        // Explicit focus after showModal avoids the help trigger receiving initial focus.
        dialog
            .querySelector<HTMLButtonElement>("[data-drawer-close]")
            ?.focus({ preventScroll: true });
        // Paint the complete drawer above its clipping viewport before zooming it in.
        let secondFrame = 0;
        const firstFrame = window.requestAnimationFrame(() => {
            secondFrame = window.requestAnimationFrame(() => setEntered(true));
        });
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("resize", position);
        const observer = new ResizeObserver(position);
        observer.observe(anchor);
        observer.observe(dialog);
        return () => {
            window.cancelAnimationFrame(firstFrame);
            window.cancelAnimationFrame(secondFrame);
            dialog.close();
            document.body.style.overflow = previousOverflow;
            observer.disconnect();
            window.removeEventListener("resize", position);
        };
    }, [anchor, origin]);
    return (
        <dialog
            ref={ref}
            className={`bpro-panel${closing ? " bpro-panel--closing" : ""}`}
            aria-labelledby="bpro-panel-title"
            onCancel={(event) => {
                event.preventDefault();
                close();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    const r = event.currentTarget.getBoundingClientRect();
                    if (
                        event.clientX < r.left ||
                        event.clientX > r.right ||
                        event.clientY < r.top ||
                        event.clientY > r.bottom
                    )
                        close();
                }
            }}
        >
            <div
                className={`bpro-panel__surface${entered ? " bpro-panel__surface--visible" : ""}`}
                onTransitionEnd={(event) => {
                    if (
                        closing &&
                        event.target === event.currentTarget &&
                        event.propertyName === "transform"
                    )
                        finishClose();
                }}
            >
                <div className="bpro-panel__scroll">
                    <header className="bpro-panel__header">
                        <div>
                            <div className="bpro-panel__title-row">
                                <h2 id="bpro-panel-title">
                                    {label("panelTitle", "BPRO 4-Year Outlook")}
                                </h2>
                                <MetricHelp
                                    label={label(
                                        "metricHelp",
                                        "Explain this metric"
                                    )}
                                    text={<BproOutlookHelp />}
                                />
                            </div>
                            <p role="status">
                                {data
                                    ? `${label("snapshot", "Data as of")} ${new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${data.date}T00:00:00Z`))}`
                                    : isPending
                                      ? label("loading", "Loading estimate")
                                      : label(
                                            "unavailable",
                                            "Estimate unavailable"
                                        )}
                            </p>
                            {isError && data && (
                                <p role="status">
                                    {label(
                                        "stale",
                                        "Could not refresh. Showing the last available snapshot."
                                    )}
                                </p>
                            )}
                        </div>
                        <div className="bpro-panel__header-actions">
                            <Tooltip
                                title={
                                    <div className="bpro-panel__help-content">
                                        <strong>
                                            {label(
                                                "assumptions",
                                                "Model assumptions"
                                            )}
                                        </strong>
                                        <p>
                                            {label(
                                                "method",
                                                "The model uses BTC/USD EMA120 cumulative growth over four years, with cooling factors of 0.661, 0.831 and 1.000 for the pessimistic, base case and optimistic scenarios. Balances and rates remain fixed at the starting date, with no new operations, and costs are extrapolated linearly over four years. DOC interest and the MOC fee are deducted. In this first implementation, lending is not active yet and the rate funded by BPRO is zero; the indicator remains valid."
                                            )}
                                        </p>
                                        <p>
                                            {label(
                                                "unitsNote",
                                                "BTC compares BPRO with holding bitcoin. USD shows the change in dollar value. Both readings represent the same estimated final price. The projection starts at the latest available daily close; the live price may differ."
                                            )}
                                        </p>
                                        <p>
                                            {label(
                                                "riskNote",
                                                "Scenarios describe assumptions, not probabilities or a worst case. Returns are cumulative over four years, not an annual rate or a guarantee. BPRO can lose value even in the base case."
                                            )}
                                        </p>
                                        <dl className="bpro-panel__help-metrics">
                                            <div>
                                                <dt>
                                                    {label(
                                                        "coverage",
                                                        "Coverage"
                                                    )}
                                                </dt>
                                                <dd>
                                                    {number(data?.coverage)}×
                                                </dd>
                                            </div>
                                            <div>
                                                <dt>
                                                    {label(
                                                        "leverage",
                                                        "Leverage"
                                                    )}
                                                </dt>
                                                <dd>
                                                    {number(data?.leverage)}×
                                                </dd>
                                            </div>
                                            <div>
                                                <dt>
                                                    {label(
                                                        "cost",
                                                        "Four-year cost in BTC"
                                                    )}
                                                </dt>
                                                <dd>
                                                    {percent(data?.costBtc)}
                                                </dd>
                                            </div>
                                        </dl>
                                    </div>
                                }
                            >
                                <button
                                    type="button"
                                    className="bpro-panel__help-trigger"
                                    aria-label={label(
                                        "assumptions",
                                        "Model assumptions"
                                    )}
                                >
                                    <span
                                        className="app-tooltip-info-icon"
                                        aria-hidden="true"
                                    />
                                </button>
                            </Tooltip>
                            <button
                                type="button"
                                onClick={close}
                                aria-label={label("close", "Close")}
                                data-drawer-close
                                autoFocus
                            >
                                ×
                            </button>
                        </div>
                    </header>
                    <div className="bpro-panel__overview">
                        <div className="bpro-panel__controls">
                            <fieldset>
                                <legend>{label("scenario", "Scenario")}</legend>
                                <div>
                                    {BPRO_SCENARIOS.map((item, itemIndex) => (
                                        <button
                                            type="button"
                                            key={item}
                                            aria-pressed={item === scenario}
                                            data-scenario={item}
                                            onClick={() =>
                                                onSelect(
                                                    Math.floor(index / 3) * 3 +
                                                        itemIndex
                                                )
                                            }
                                        >
                                            {label(
                                                item,
                                                item === "pessimistic"
                                                    ? "Pessimistic"
                                                    : item === "optimistic"
                                                      ? "Optimistic"
                                                      : "Base Case"
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </fieldset>
                            <fieldset>
                                <legend>
                                    {label("currency", "Return currency")}
                                </legend>
                                <div>
                                    {BPRO_CURRENCIES.map((item, itemIndex) => (
                                        <button
                                            type="button"
                                            key={item}
                                            aria-pressed={item === currency}
                                            data-currency={item}
                                            onClick={() =>
                                                onSelect(
                                                    itemIndex * 3 + (index % 3)
                                                )
                                            }
                                        >
                                            {item.toUpperCase()}
                                        </button>
                                    ))}
                                </div>
                            </fieldset>
                        </div>
                        <dl className="bpro-panel__metrics">
                            <div
                                className="layout-card"
                                data-tone={predictionTone}
                            >
                                <dt className="cardHeaderMetrics__label">
                                    {label(
                                        "estimatedReturn",
                                        "Estimated return · 4 years"
                                    )}{" "}
                                    ({currency.toUpperCase()})
                                    <MetricHelp
                                        label={label(
                                            "metricHelp",
                                            "Explain this metric"
                                        )}
                                        text={<BproOutlookHelp />}
                                    />
                                </dt>
                                <dd className="cardHeaderMetrics__value">
                                    {percent(data?.returns[currency][scenario])}
                                </dd>
                            </div>
                            <div
                                className="layout-card"
                                data-tone={predictionTone}
                            >
                                <dt className="cardHeaderMetrics__label">
                                    {label("estimatedPrice", "Estimated price")}{" "}
                                    ({currency.toUpperCase()})
                                    <MetricHelp
                                        label={label(
                                            "metricHelp",
                                            "Explain this metric"
                                        )}
                                        text={label(
                                            "priceHelp",
                                            "Estimated price of one BPRO after four years for the selected scenario and currency. Calculated by the API from its dated snapshot, which may differ from the current price."
                                        )}
                                    />
                                </dt>
                                <dd className="cardHeaderMetrics__value">
                                    {price == null
                                        ? "—"
                                        : new Intl.NumberFormat(locale, {
                                              maximumFractionDigits:
                                                  currency === "btc" ? 6 : 2,
                                          }).format(price)}
                                </dd>
                            </div>
                            <div className="layout-card" data-tone="neutral">
                                <dt className="cardHeaderMetrics__label">
                                    {label("livePrice", "Current BPRO price")} (
                                    {currency.toUpperCase()})
                                    <MetricHelp
                                        label={label(
                                            "metricHelp",
                                            "Explain this metric"
                                        )}
                                        text={label(
                                            currency === "btc"
                                                ? "livePriceBtcHelp"
                                                : "livePriceHelp",
                                            currency === "btc"
                                                ? "Current technical price of one BPRO in BTC, read directly from the protocol. This is a live reference, not a forecast or the older model snapshot."
                                                : "Current technical price of one BPRO in USD, from the same protocol data used by the price strip. This is a live reference, not a forecast or the older model snapshot."
                                        )}
                                    />
                                </dt>
                                <dd className="cardHeaderMetrics__value">
                                    {currentBproPrice != null &&
                                    currentBproPrice > 0n ? (
                                        <PrecisionNumbers
                                            amount={currentBproPrice}
                                            token={{
                                                name: currency.toUpperCase(),
                                                decimals: 18,
                                                visibleDecimals:
                                                    currency === "btc" ? 6 : 2,
                                            }}
                                            decimals={
                                                currency === "btc" ? 6 : 2
                                            }
                                            i18n={i18n}
                                            isUSD
                                        />
                                    ) : (
                                        "—"
                                    )}
                                </dd>
                            </div>
                        </dl>
                    </div>

                    <BproHistory scenario={scenario} currency={currency} />
                </div>
            </div>
        </dialog>
    );
}
