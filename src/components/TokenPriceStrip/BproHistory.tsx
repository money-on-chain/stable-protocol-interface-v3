import React from "react";

import { useProjectTranslation } from "../../helpers/translations";
import TimeSeriesChart from "../Charts/TimeSeriesChart";

const HISTORY_URL =
    (import.meta.env.REACT_APP_BPRO_FORECAST_HISTORY_API as
        | string
        | undefined) ||
    "https://warehouse.moneyonchain.com/api/v1/bpro-estimated-yield-history";

export default function BproHistory({
    scenario,
    currency,
}: {
    scenario: string;
    currency: "usd" | "btc";
}): JSX.Element {
    const { t, i18n } = useProjectTranslation();
    return (
        <TimeSeriesChart
            title={t("bproForecast.returnChartTitle", {
                currency: currency.toUpperCase(),
                defaultValue: "BPRO performance · {{currency}} (%)",
            })}
            historyEndpoint={HISTORY_URL}
            scenario={scenario}
            unit="%"
            currency={currency}
            description={t("bproForecast.percentHistoryExplanation", {
                currency: currency.toUpperCase(),
                defaultValue:
                    "Observed and four-year projected BPRO value in {{currency}}, expressed as percentage changes from the first observed price in the history. Both curves share the same baseline and snapshot dates.",
            })}
            locale={i18n.resolvedLanguage || i18n.language}
            endpoint="https://api.moneyonchain.com/api/report/mocMainnet2/ProVsCollateral1yr?format=plotly"
        />
    );
}
