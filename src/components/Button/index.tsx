import "./Styles.scss";

import { type ButtonHTMLAttributes, forwardRef } from "react";

export interface ButtonProps
    extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
    /** Visual variant. Use htmlType for native form submission. */
    type?: "default" | "primary";
    htmlType?: ButtonHTMLAttributes<HTMLButtonElement>["type"];
    size?: "small" | "middle" | "large";
}

/** Native button using the same theme classes as existing app buttons. */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
    {
        type = "default",
        htmlType = "button",
        size = "middle",
        className = "",
        children,
        ...props
    },
    ref
) {
    const classes = ["app-button", `app-button--${size}`, className];
    if (type === "primary" && !className.split(/\s+/).includes("button"))
        classes.push("button");

    return (
        <button
            {...props}
            ref={ref}
            type={htmlType}
            className={classes.filter(Boolean).join(" ")}
        >
            <span>{children}</span>
        </button>
    );
});

export default Button;
