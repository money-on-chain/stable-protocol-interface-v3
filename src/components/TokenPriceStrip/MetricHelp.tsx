import React from "react";

import Tooltip from "../Tooltip";

export default function MetricHelp({
    text,
    label,
}: {
    text: React.ReactNode;
    label: string;
}): JSX.Element {
    return (
        <span className="bpro-metric-help">
            <Tooltip title={text}>
                <button type="button" aria-label={label}>
                    <span
                        className="app-tooltip-info-icon"
                        aria-hidden="true"
                    />
                </button>
            </Tooltip>
        </span>
    );
}
