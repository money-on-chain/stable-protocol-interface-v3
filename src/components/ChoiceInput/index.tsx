import "./Styles.scss";

import type { InputHTMLAttributes, ReactElement } from "react";

export interface ChoiceInputProps
    extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
    type: "radio" | "checkbox";
}

/** Shared native input and themed indicator for radio and checkbox controls. */
export default function ChoiceInput({
    type,
    children,
    className = "",
    ...props
}: ChoiceInputProps): ReactElement {
    return (
        <label className={`choice-input choice-input--${type} ${className}`}>
            <input {...props} className="choice-input__native" type={type} />
            <span className="choice-input__indicator" aria-hidden="true" />
            {children != null ? (
                <span className="choice-input__label">{children}</span>
            ) : null}
        </label>
    );
}
