import "./Styles.scss";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Trans } from "react-i18next";

import { useProjectTranslation } from "../../../helpers/translations";
import MetricHelp from "../../MetricHelp";
import { getChartCopy } from "./copy";
import { mountTimeSeriesChart } from "./engine";

interface Props {
    title: string;
    locale: string;
    historyEndpoint: string;
    scenario: string;
    currency: string;
}

export default function TimeSeriesChart({ title, locale, historyEndpoint, scenario, currency }: Props): JSX.Element {
    const ref = useRef<HTMLDivElement>(null);
    const [titleHelp, setTitleHelp] = useState<HTMLElement | null>(null);
    const { t } = useProjectTranslation();
    const copy = useMemo(() => getChartCopy(t), [t]);
    useEffect(() => {
        if (!ref.current) return;
        const unmount = mountTimeSeriesChart(ref.current, {
            title,
            locale,
            historyEndpoint,
            scenario,
            currency,
            copy,
        });
        setTitleHelp(ref.current.querySelector<HTMLElement>("[data-title-help]"));
        return unmount;
    }, [title, locale, historyEndpoint, scenario, currency, copy]);

    // The engine owns the plot; the portal reuses the app tooltip in its heading.
    return (
        <div className="bpro-history">
            <div ref={ref} />
            {titleHelp &&
                createPortal(
                    <MetricHelp
                        label={t("bproForecast.metricHelp", { defaultValue: "Explain this metric" })}
                        text={
                            <span className="app-tooltip-copy">
                                <Trans
                                    t={t}
                                    i18nKey="bproForecast.historyTooltip"
                                    defaults="<paragraph>Each date closes a <bold>four-year period</bold>. Compare both lines on the same date.</paragraph><paragraph><bold>Blue line · projected:</bold> what the model estimated four years earlier, using the data available at the time.</paragraph><paragraph><bold>Orange line · actual:</bold> BPRO’s return over those same four years in the selected currency.</paragraph><paragraph><bold>Green shading:</bold> return exceeded the projection.<break/><bold>Red shading:</bold> return fell short of the projection.</paragraph><paragraph><bold>Example:</bold> a 5% gain appears in red if the projected gain was 8%.</paragraph>"
                                    components={{
                                        paragraph: <p />,
                                        bold: <strong />,
                                        break: <br />,
                                    }}
                                />
                            </span>
                        }
                    />,
                    titleHelp
                )}
        </div>
    );
}
