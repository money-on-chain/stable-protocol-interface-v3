// Shared metric help uses the app's Tooltip and existing information icon.
// Both forecast views use it so help retains the same interaction and appearance.
// Its styles travel with the component instead of relying on the forecast drawer.
// The accessible label describes the metric explained by each trigger.
// Tooltip itself owns keyboard, pointer and top-layer popover behavior.
import "./Styles.scss";

import React from "react";

import Tooltip from "../Tooltip";

export default function MetricHelp({ text, label }: { text: React.ReactNode; label: string }): JSX.Element {
    return (
        <span className="bpro-metric-help">
            <Tooltip title={text}>
                <button type="button" className="bpro-metric-help__trigger" aria-label={label}>
                    <span className="app-tooltip-info-icon" aria-hidden="true" />
                </button>
            </Tooltip>
        </span>
    );
}
