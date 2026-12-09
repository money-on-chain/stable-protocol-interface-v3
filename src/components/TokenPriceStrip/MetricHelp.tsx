import React, { useId, useState } from "react";

export default function MetricHelp({
    text,
    label,
}: {
    text: string;
    label: string;
}): JSX.Element {
    const [open, setOpen] = useState(false);
    const id = useId();
    return (
        <span
            className="bpro-metric-help"
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(event) => {
                if (event.key === "Escape" && open) {
                    event.stopPropagation();
                    setOpen(false);
                }
            }}
        >
            <button
                type="button"
                aria-label={label}
                aria-describedby={open ? id : undefined}
                onClick={() => setOpen(true)}
            >
                ⓘ
            </button>
            <span id={id} role="tooltip" hidden={!open}>
                {text}
            </span>
        </span>
    );
}
