// Both BPRO views open the same methodology through this compact secondary action.
// The document icon and muted theme colors belong to the action, not either modal.
// Forward the trigger ref so returning from reading restores keyboard focus.
// The caller owns navigation and keeps its current scenario and currency.
// The label is shared with the full document title in both languages.
import "./Button.scss";

import { forwardRef } from "react";

import { useProjectTranslation } from "../../helpers/translations";
import Button from "../Button";

const BproMethodologyButton = forwardRef<HTMLButtonElement, { onClick: () => void }>(function BproMethodologyButton(
    { onClick },
    ref
) {
    const { t } = useProjectTranslation();
    return (
        <Button
            ref={ref}
            className="button--compact button--compact--secondary bpro-method__method-link"
            onClick={onClick}
        >
            <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6M8 13h8M8 17h5" />
            </svg>
            {t("bproForecast.methodology.reading.title")}
        </Button>
    );
});

export default BproMethodologyButton;
