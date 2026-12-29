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
                defaultValue:
                    "Projected vs. actual returns · last 4 years · {{currency}} (%)",
            })}
            historyEndpoint={HISTORY_URL}
            scenario={scenario}
            currency={currency}
            description={t("bproForecast.percentHistoryExplanation", {
                currency: currency.toUpperCase(),
                defaultValue:
                    "Each date marks the end of a four-year period. The blue line shows the return the model projected four years earlier for the selected scenario, using the data available at the time. The orange line shows BPRO’s actual return over those same four years in the selected currency. Compare both lines on the same date. Green shading means BPRO beat the projection. Red means it fell short. For example, a 5% gain appears in red if the projected gain was 8%.",
            })}
            locale={i18n.resolvedLanguage || i18n.language}
        />
    );
}
