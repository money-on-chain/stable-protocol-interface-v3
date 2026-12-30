import "../CardHeaderMetrics/Styles.scss";

import React, { useCallback, useEffect, useRef, useState } from "react";

import { useWalletContext } from "../../context/Wallet";
import { transformTransitionMs } from "../../helpers/transitionDuration";
import { useProjectTranslation } from "../../helpers/translations";
import { BPRO_CURRENCIES, BPRO_SCENARIOS, type Forecast } from "../../hooks/useBproForecast";
import BproControls from "../BproControls";
import BproMethodologyButton from "../BproMethodology/Button";
import BproMethodologyReading from "../BproMethodology/Reading";
import BproOutlookHelp from "../BproOutlookHelp";
import BproMetricHelp from "../BproOutlookHelp/Metric";
import MetricHelp from "../MetricHelp";
import { PrecisionNumbers } from "../PrecisionNumbers";
import BproHistory from "./BproHistory";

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
    const [showReading, setShowReading] = useState(false);
    const [readingHeight, setReadingHeight] = useState<number>();
    const methodologyButton = useRef<HTMLButtonElement>(null);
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
        const surface = ref.current?.querySelector<HTMLElement>(".bpro-panel__surface");
        const style = surface ? getComputedStyle(surface) : null;
        const duration = style
            ? transformTransitionMs(style.transitionProperty, style.transitionDuration, style.transitionDelay)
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
        if (!entered || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            finishClose();
            return;
        }
        setClosing(true);
        setEntered(false);
    };
    const { t, i18n } = useProjectTranslation();
    const { contractProtocolStatusV1 } = useWalletContext();
    const label = (key: string, fallback: string) => t(`bproForecast.${key}`, { defaultValue: fallback });
    const currency = BPRO_CURRENCIES[Math.floor(index / 3)];
    const scenario = BPRO_SCENARIOS[index % 3];
    const currentBproPrice =
        currency === "btc" ? contractProtocolStatusV1.data?.bproTecPrice : contractProtocolStatusV1.data?.bproUsdPrice;
    const projectedReturn = data?.returns[currency][scenario];
    const predictionTone =
        projectedReturn == null || projectedReturn === 0 ? "neutral" : projectedReturn > 0 ? "positive" : "negative";
    const locale = i18n.resolvedLanguage || i18n.language;
    const percent = (value: number | null | undefined) =>
        value == null
            ? "—"
            : new Intl.NumberFormat(locale, {
                  style: "percent",
                  maximumFractionDigits: 2,
                  signDisplay: "exceptZero",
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
            const top = Math.max(margin, (window.innerHeight - dialog.offsetHeight) / 2);
            dialog.style.top = `${top}px`;
            const sourceX = origin?.x ?? rect.left + rect.width / 2;
            const sourceY = origin?.y ?? rect.top + rect.height / 2;
            dialog.style.setProperty("--prediction-origin-x", `${sourceX - left}px`);
            dialog.style.setProperty("--prediction-origin-y", `${sourceY - top}px`);
        };
        position();
        dialog.showModal();
        position();
        // Explicit focus after showModal avoids the help trigger receiving initial focus.
        dialog.querySelector<HTMLButtonElement>("[data-drawer-close]")?.focus({ preventScroll: true });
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
    useEffect(() => {
        if (showReading) return;
        const dialog = ref.current;
        const surface = dialog?.querySelector<HTMLElement>(".bpro-panel__surface");
        const scroll = dialog?.querySelector<HTMLElement>(".bpro-panel__scroll");
        const history = dialog?.querySelector<HTMLElement>(".bpro-history");
        if (!dialog || !surface || !scroll || !history) return;
        // Reserve the actual heading, controls, navigator and explanatory text height.
        // offsetHeight ignores the opening transform, unlike getBoundingClientRect.
        const fit = () => {
            const plot = history.querySelector<HTMLElement>(".plot");
            if (!plot) return;
            const margin = window.innerWidth < 600 ? 8 : 20;
            const frame = surface.offsetHeight - scroll.clientHeight;
            const overhead = scroll.scrollHeight - plot.offsetHeight;
            const available = Math.max(200, Math.floor(window.innerHeight - margin * 2 - frame - overhead - 4));
            const value = `${available}px`;
            if (dialog.style.getPropertyValue("--bpro-chart-space") !== value) {
                dialog.style.setProperty("--bpro-chart-space", value);
            }
        };
        const observer = new ResizeObserver(fit);
        for (const element of [
            scroll,
            history,
            dialog.querySelector(".bpro-panel__overview"),
            dialog.querySelector(".bpro-panel__header"),
        ]) {
            if (element) observer.observe(element);
        }
        window.addEventListener("resize", fit);
        fit();
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", fit);
        };
    }, [showReading]);
    return (
        <dialog
            ref={ref}
            className={`bpro-panel${closing ? " bpro-panel--closing" : ""}${showReading ? " bpro-panel--reading" : ""}`}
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
                style={showReading ? { height: readingHeight } : undefined}
                onTransitionEnd={(event) => {
                    if (closing && event.target === event.currentTarget && event.propertyName === "transform")
                        finishClose();
                }}
            >
                <div className="bpro-panel__scroll">
                    <header className="bpro-panel__header">
                        <div>
                            <div className="bpro-panel__title-row">
                                <h2 id="bpro-panel-title">{label("panelTitle", "BPRO 4-Year Outlook")}</h2>
                                <MetricHelp
                                    label={label("metricHelp", "Explain this metric")}
                                    text={<BproOutlookHelp />}
                                />
                            </div>
                            {!data && (
                                <p role="status">
                                    {isPending
                                        ? label("loading", "Loading estimate")
                                        : label("unavailable", "Estimate unavailable")}
                                </p>
                            )}
                            {isError && data && (
                                <p role="status">
                                    {label("stale", "Could not refresh. Showing the last available snapshot.")}
                                </p>
                            )}
                        </div>
                        <div className="bpro-panel__header-actions">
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
                    {showReading ? (
                        <div className="bpro-panel__reading">
                            <BproMethodologyReading
                                id="bpro-chart-methodology"
                                backLabel={t("bproForecast.methodology.reading.backChart")}
                                onBack={() => {
                                    setShowReading(false);
                                    window.requestAnimationFrame(() => methodologyButton.current?.focus());
                                }}
                            />
                        </div>
                    ) : (
                        <>
                            <div className="bpro-panel__overview">
                                <BproControls
                                    scenario={scenario}
                                    currency={currency}
                                    onScenarioChange={(next) =>
                                        onSelect(Math.floor(index / 3) * 3 + BPRO_SCENARIOS.indexOf(next))
                                    }
                                    onCurrencyChange={(next) =>
                                        onSelect(BPRO_CURRENCIES.indexOf(next) * 3 + (index % 3))
                                    }
                                />
                                <dl className="bpro-panel__metrics">
                                    <div className="layout-card" data-tone={predictionTone}>
                                        <dt className="cardHeaderMetrics__label">
                                            {label("estimatedReturn", "Estimated return · 4 years")} (
                                            {currency.toUpperCase()})
                                            <BproMetricHelp metric="return" currency={currency} />
                                        </dt>
                                        <dd className="cardHeaderMetrics__value">
                                            {percent(data?.returns[currency][scenario])}
                                        </dd>
                                    </div>
                                    <div className="layout-card" data-tone={predictionTone}>
                                        <dt className="cardHeaderMetrics__label">
                                            {label("estimatedPrice", "Estimated price")} ({currency.toUpperCase()})
                                            <BproMetricHelp metric="estimatedPrice" currency={currency} />
                                        </dt>
                                        <dd className="cardHeaderMetrics__value">
                                            {price == null
                                                ? "—"
                                                : new Intl.NumberFormat(locale, {
                                                      maximumFractionDigits: currency === "btc" ? 6 : 2,
                                                  }).format(price)}
                                        </dd>
                                    </div>
                                    <div className="layout-card" data-tone="neutral">
                                        <dt className="cardHeaderMetrics__label">
                                            {label("livePrice", "Current BPRO price")} ({currency.toUpperCase()})
                                            <BproMetricHelp metric="livePrice" currency={currency} />
                                        </dt>
                                        <dd className="cardHeaderMetrics__value">
                                            {currentBproPrice != null && currentBproPrice > 0n ? (
                                                <PrecisionNumbers
                                                    amount={currentBproPrice}
                                                    token={{
                                                        name: currency.toUpperCase(),
                                                        decimals: 18,
                                                        visibleDecimals: currency === "btc" ? 6 : 2,
                                                    }}
                                                    decimals={currency === "btc" ? 6 : 2}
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
                            <footer className="bpro-method__footer">
                                <BproMethodologyButton
                                    ref={methodologyButton}
                                    onClick={() => {
                                        setReadingHeight(
                                            ref.current?.querySelector<HTMLElement>(".bpro-panel__surface")
                                                ?.offsetHeight
                                        );
                                        setShowReading(true);
                                    }}
                                />
                            </footer>
                        </>
                    )}
                </div>
            </div>
        </dialog>
    );
}
