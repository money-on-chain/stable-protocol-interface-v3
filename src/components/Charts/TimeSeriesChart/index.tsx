import "./Styles.scss";

import React, { useEffect, useMemo, useRef } from "react";

import { useProjectTranslation } from "../../../helpers/translations";
import { getChartCopy } from "./copy";
import { mountTimeSeriesChart } from "./engine";

interface Props {
    title: string;
    description: string;
    locale: string;
    historyEndpoint: string;
    scenario: string;
    currency: string;
}

export default function TimeSeriesChart({
    title,
    description,
    locale,
    historyEndpoint,
    scenario,
    currency,
}: Props): JSX.Element {
    const ref = useRef<HTMLDivElement>(null);
    const { t } = useProjectTranslation();
    const copy = useMemo(() => getChartCopy(t), [t]);
    useEffect(() => {
        if (!ref.current) return;
        return mountTimeSeriesChart(ref.current, {
            title,
            description,
            locale,
            historyEndpoint,
            scenario,
            currency,
            copy,
        });
    }, [title, description, locale, historyEndpoint, scenario, currency, copy]);

    // React owns only the empty host. The engine creates and removes its own subtree,
    // so StrictMode cleanup and future prop updates cannot invalidate React's nodes.
    return (
        <div className="bpro-history">
            <div ref={ref} />
        </div>
    );
}
