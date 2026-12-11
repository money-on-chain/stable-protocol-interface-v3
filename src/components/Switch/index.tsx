import "./Styles.scss";

import type { ButtonHTMLAttributes, ReactElement } from "react";

interface SwitchProps
    extends Omit<
        ButtonHTMLAttributes<HTMLButtonElement>,
        "onChange" | "onClick" | "role" | "aria-checked" | "type" | "children"
    > {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
}

export default function Switch({
    checked,
    onChange,
    label,
    disabled = false,
    className = "",
    ...props
}: SwitchProps): ReactElement {
    return (
        <button
            {...props}
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            className={`app-switch ${className}`}
            disabled={disabled}
            onClick={() => {
                if (!disabled) onChange(!checked);
            }}
        >
            <span className="app-switch__thumb" aria-hidden="true" />
        </button>
    );
}
