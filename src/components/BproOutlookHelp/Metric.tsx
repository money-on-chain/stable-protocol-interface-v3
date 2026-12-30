// Metric explanations are shared between the chart and factor-analysis views.
// Both use the same tooltip trigger, paragraph formatting and localized copy.
// Snapshot starting price and live protocol price remain different concepts.
// Currency changes the return interpretation without changing tooltip behavior.
// Model-wide assumptions stay in the outlook title help instead of every metric.
import { Trans } from "react-i18next";

import type { BproCurrency } from "../../helpers/bproForecast";
import { useProjectTranslation } from "../../helpers/translations";
import MetricHelp from "../MetricHelp";

export default function BproMetricHelp({
    metric,
    currency,
}: {
    metric: "return" | "startingPrice" | "estimatedPrice" | "livePrice";
    currency: BproCurrency;
}): JSX.Element {
    const { t } = useProjectTranslation();
    const labels = {
        return: "bproForecast.estimatedReturn",
        startingPrice: "bproForecast.methodology.dashboard.startingPrice",
        estimatedPrice: "bproForecast.estimatedPrice",
        livePrice: "bproForecast.livePrice",
    };
    const copy = {
        return: currency === "btc" ? "btcReading" : "usdReading",
        startingPrice: "snapshotNote",
        estimatedPrice: "priceNote",
        livePrice: "livePriceNote",
    };
    return (
        <MetricHelp
            label={`${t("bproForecast.metricHelp")}: ${t(labels[metric])}`}
            text={
                <span className="app-tooltip-copy">
                    <Trans
                        t={t}
                        i18nKey={`bproForecast.methodology.dashboard.${copy[metric]}`}
                        values={{ currency: currency.toUpperCase() }}
                        components={{ paragraph: <p /> }}
                    />
                </span>
            }
        />
    );
}
