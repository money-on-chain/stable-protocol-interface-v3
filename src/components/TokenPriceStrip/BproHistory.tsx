import React from "react";

import { useProjectTranslation } from "../../helpers/translations";
import TimeSeriesChart from "../Charts/TimeSeriesChart";

const HISTORY_URL =
    (import.meta.env.REACT_APP_BPRO_FORECAST_HISTORY_API as string | undefined) ||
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
                defaultValue: "Projected vs. actual returns · last 4 years · {{currency}} (%)",
            })}
            historyEndpoint={HISTORY_URL}
            scenario={scenario}
            currency={currency}
            locale={i18n.resolvedLanguage || i18n.language}
        />
    );
}
