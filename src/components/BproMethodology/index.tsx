// The outlook explanation connects model assumptions to its dated API snapshot.
// Scenario selection is shared with the parent so returning keeps the same estimate.
// Snapshot prices are intentionally separate from the parent's live protocol price.
// Only assumed BTC growth is derived here; forecast results come from Warehouse.
// Historical factor calibration stays in expandable reading, not the live dashboard.
import "./Styles.scss";
import "../CardHeaderMetrics/Styles.scss";

import { useId, useRef, useState } from "react";

import { BPRO_COOLING_FACTORS, type BproCurrency, type BproScenario, type Forecast } from "../../helpers/bproForecast";
import { useProjectTranslation } from "../../helpers/translations";
import BproControls from "../BproControls";
import BproOutlookHelp from "../BproOutlookHelp";
import BproMetricHelp from "../BproOutlookHelp/Metric";
import MetricHelp from "../MetricHelp";
import BproMethodologyButton from "./Button";
import BproMethodologyReading from "./Reading";

export default function BproMethodology({
    id,
    headingId,
    data,
    scenario,
    currency,
    onScenarioChange,
    onCurrencyChange,
    isPending,
    isError,
}: {
    id?: string;
    /** Reuse the host heading when embedded; standalone renders its own outlook title. */
    headingId?: string;
    data: Forecast | undefined;
    scenario: BproScenario;
    currency: BproCurrency;
    onScenarioChange: (scenario: BproScenario) => void;
    onCurrencyChange: (currency: BproCurrency) => void;
    isPending: boolean;
    isError: boolean;
}): JSX.Element {
    const generatedId = useId();
    const articleId = id ?? generatedId;
    const { t, i18n } = useProjectTranslation();
    const [showReading, setShowReading] = useState(false);
    const methodologyButton = useRef<HTMLButtonElement>(null);
    const copy = (key: string) => t(`bproForecast.methodology.dashboard.${key}`);
    const locale = i18n.resolvedLanguage || i18n.language;
    const format = (value: number | null | undefined, unit: "percent" | "number" = "number", digits = 2) =>
        value == null
            ? "—"
            : new Intl.NumberFormat(locale, {
                  style: unit === "percent" ? "percent" : "decimal",
                  maximumFractionDigits: digits,
              }).format(value);
    const assumedGrowth =
        data?.model.historicalGrowth == null ? null : data.model.historicalGrowth * BPRO_COOLING_FACTORS[scenario];
    const selectedReturn = data?.returns[currency][scenario];

    if (showReading) {
        return (
            <BproMethodologyReading
                id={articleId}
                onBack={() => {
                    setShowReading(false);
                    window.requestAnimationFrame(() => methodologyButton.current?.focus());
                }}
            />
        );
    }

    return (
        <article id={articleId} className="bpro-methodology" aria-labelledby={headingId ?? `${articleId}-title`}>
            <header className="bpro-method__heading">
                {!headingId && (
                    <h2 id={`${articleId}-title`} className="bpro-method__title">
                        {t("bproForecast.panelTitle")}
                        <MetricHelp label={t("bproForecast.metricHelp")} text={<BproOutlookHelp />} />
                    </h2>
                )}
            </header>
            {(!data || isError) && (
                <p role="status">{t(`bproForecast.${data ? "stale" : isPending ? "loading" : "unavailable"}`)}</p>
            )}

            <section className="bpro-method__result" aria-labelledby={headingId ?? `${articleId}-title`}>
                <BproControls
                    scenario={scenario}
                    currency={currency}
                    onScenarioChange={onScenarioChange}
                    onCurrencyChange={onCurrencyChange}
                />
                <dl className="bpro-method__metrics">
                    <div className="layout-card">
                        <dt className="cardHeaderMetrics__label">
                            {t("bproForecast.estimatedReturn")} ({currency.toUpperCase()})
                            <BproMetricHelp metric="return" currency={currency} />
                        </dt>
                        <dd
                            className="cardHeaderMetrics__value"
                            data-tone={
                                selectedReturn == null || selectedReturn === 0
                                    ? "neutral"
                                    : selectedReturn > 0
                                      ? "positive"
                                      : "negative"
                            }
                        >
                            {format(selectedReturn, "percent")}
                        </dd>
                    </div>
                    <div className="layout-card">
                        <dt className="cardHeaderMetrics__label">
                            {copy("startingPrice")} ({currency.toUpperCase()})
                            <BproMetricHelp metric="startingPrice" currency={currency} />
                        </dt>
                        <dd className="cardHeaderMetrics__value">
                            {format(
                                currency === "btc" ? data?.model.currentBtc : data?.currentUsd,
                                "number",
                                currency === "btc" ? 6 : 2
                            )}
                        </dd>
                    </div>
                    <div className="layout-card">
                        <dt className="cardHeaderMetrics__label">
                            {t("bproForecast.estimatedPrice")} ({currency.toUpperCase()})
                            <BproMetricHelp metric="estimatedPrice" currency={currency} />
                        </dt>
                        <dd className="cardHeaderMetrics__value">
                            {format(data?.prices[currency][scenario], "number", currency === "btc" ? 6 : 2)}
                        </dd>
                    </div>
                </dl>
            </section>

            <h3>{copy("stepsTitle")}</h3>
            <ol className="bpro-method__steps">
                <li className="layout-card">
                    <h4>
                        {copy("trend")}
                        <MetricHelp
                            label={copy("trendDetails")}
                            text={
                                <span className="app-tooltip-copy">
                                    <dl className="bpro-method__inputs">
                                        <div>
                                            <dt>{copy("btcClose")}</dt>
                                            <dd>{format(data?.model.btcClose)} USD</dd>
                                        </div>
                                        <div>
                                            <dt>{copy("emaPrevious")}</dt>
                                            <dd>{format(data?.model.emaPrevious)} USD</dd>
                                        </div>
                                        <div>
                                            <dt>{copy("emaCurrent")}</dt>
                                            <dd>{format(data?.model.emaCurrent)} USD</dd>
                                        </div>
                                        <div>
                                            <dt>{copy("historicalGrowth")}</dt>
                                            <dd>{format(data?.model.historicalGrowth, "percent")}</dd>
                                        </div>
                                    </dl>
                                    <div className="bpro-method__equation">
                                        <span>{format(data?.model.historicalGrowth, "percent")}</span>
                                        <span aria-hidden="true">×</span>
                                        <span>{format(BPRO_COOLING_FACTORS[scenario], "number", 3)}</span>
                                        <span aria-hidden="true">=</span>
                                        <strong>{format(assumedGrowth, "percent")}</strong>
                                    </div>
                                    <p className="bpro-method__caption">{copy("assumedGrowth")}</p>
                                </span>
                            }
                        />
                    </h4>
                    <strong className="bpro-method__headline cardHeaderMetrics__value">
                        {format(assumedGrowth, "percent")}
                    </strong>
                    <span className="bpro-method__metric-label cardHeaderMetrics__label">{copy("growthLabel")}</span>
                    <p>{copy("trendHelp")}</p>
                </li>
                <li className="layout-card">
                    <h4>
                        {copy("leverage")}
                        <MetricHelp
                            label={copy("leverageDetails")}
                            text={
                                <span className="app-tooltip-copy">
                                    <dl className="bpro-method__inputs">
                                        <div>
                                            <dt>{t("bproForecast.leverage")}</dt>
                                            <dd>{format(data?.leverage, "number", 3)}×</dd>
                                        </div>
                                        <div>
                                            <dt>{t("bproForecast.coverage")}</dt>
                                            <dd>{format(data?.coverage, "number", 3)}×</dd>
                                        </div>
                                    </dl>
                                    <p className="bpro-method__caption">{copy("leverageNote")}</p>
                                </span>
                            }
                        />
                    </h4>
                    <strong className="bpro-method__headline cardHeaderMetrics__value">
                        {format(data?.leverage, "number", 3)}×
                    </strong>
                    <span className="bpro-method__metric-label cardHeaderMetrics__label">{copy("leverageLabel")}</span>
                    <p>{copy("leverageHelp")}</p>
                </li>
                <li className="layout-card">
                    <h4>
                        {copy("costs")}
                        <MetricHelp
                            label={copy("costDetails")}
                            text={
                                <span className="app-tooltip-copy">
                                    <dl className="bpro-method__inputs">
                                        <div>
                                            <dt>{copy("annualFee")}</dt>
                                            <dd>{format(data?.model.annualFee, "percent", 3)}</dd>
                                        </div>
                                        <div>
                                            <dt>{copy("annualRate")}</dt>
                                            <dd>{format(data?.model.annualRate, "percent", 3)}</dd>
                                        </div>
                                        <div>
                                            <dt>{copy("feeCost")}</dt>
                                            <dd>{format(data?.model.feeCost, "percent")}</dd>
                                        </div>
                                        <div>
                                            <dt>{copy("rateCost")}</dt>
                                            <dd>{format(data?.model.rateCost, "percent")}</dd>
                                        </div>
                                        <div className="bpro-method__total">
                                            <dt>{copy("totalCost")}</dt>
                                            <dd>{format(data?.costBtc, "percent")}</dd>
                                        </div>
                                    </dl>
                                    <p className="bpro-method__caption">{copy("costNote")}</p>
                                    {data?.model.annualRate === 0 && (
                                        <p className="bpro-method__takeaway">{copy("zeroRate")}</p>
                                    )}
                                </span>
                            }
                        />
                    </h4>
                    <strong className="bpro-method__headline cardHeaderMetrics__value">
                        {format(data?.costBtc, "percent")}
                    </strong>
                    <span className="bpro-method__metric-label cardHeaderMetrics__label">{copy("costLabel")}</span>
                    <p>{copy("costsHelp")}</p>
                </li>
            </ol>
            <footer className="bpro-method__footer">
                <BproMethodologyButton ref={methodologyButton} onClick={() => setShowReading(true)} />
            </footer>
        </article>
    );
}
