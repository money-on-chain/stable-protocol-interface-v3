import React from "react";

import { useProjectTranslation } from "../../helpers/translations";
import TimeSeriesChart from "../Charts/TimeSeriesChart";

export default function BproHistory({
    isDummy,
}: {
    isDummy: boolean;
}): JSX.Element {
    const { t, i18n } = useProjectTranslation();
    return (
        <TimeSeriesChart
            title={t("bproForecast.chartTitle", {
                defaultValue: "BPRO vs BTC · historical difference",
            })}
            demo={isDummy}
            description={t("bproForecast.chartExplanation", {
                defaultValue:
                    "Percentage difference between the price of one BPRO and one BTC: (BPRO price / BTC price − 1) × 100.",
            })}
            locale={i18n.resolvedLanguage || i18n.language}
            endpoint="https://api.moneyonchain.com/api/report/mocMainnet2/ProVsCollateral1yr?format=plotly"
        />
    );
}
