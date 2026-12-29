import "./Styles.scss";

import type { ReactNode } from "react";

import Popover from "../Popover";

interface DetailLensProps {
    title: string;
    closeLabel: string;
    summaryLabel?: string;
    trigger: ReactNode;
    summary: ReactNode;
    children: ReactNode;
    getAnchorRect: (trigger: HTMLButtonElement) => DOMRect | undefined;
    triggerClassName?: string;
    width?: number;
}

/** A non-modal overlay which keeps the selected summary aligned when space permits. */
export default function DetailLens({ title, closeLabel, summaryLabel, trigger, summary, children, getAnchorRect, triggerClassName, width = 280 }: DetailLensProps): JSX.Element {
    return (
        <Popover
            label={title}
            trigger={trigger}
            triggerClassName={`detail-lens-trigger${triggerClassName ? ` ${triggerClassName}` : ""}`}
            panelClassName="detail-lens-panel"
            overlayAnchor={getAnchorRect}
            overlayWidth={width}
        >
            {(close) => (
                <div className="detail-lens">
                    <div className="detail-lens__header" data-overlay-header="true">
                        <div className="detail-lens__title">{title}</div>
                        <button type="button" className="detail-lens__close" aria-label={closeLabel} onClick={close}>
                            <span aria-hidden="true" />
                        </button>
                    </div>
                    <div className="detail-lens__summary" data-overlay-summary="true">
                        {summaryLabel && <span className="detail-lens__summary-label">{summaryLabel}</span>}
                        <div className="detail-lens__summary-value">{summary}</div>
                    </div>
                    <div className="detail-lens__details">{children}</div>
                </div>
            )}
        </Popover>
    );
}
