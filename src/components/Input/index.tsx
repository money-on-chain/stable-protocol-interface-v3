import "./Styles.scss";

import {
    forwardRef,
    type InputHTMLAttributes,
    type TextareaHTMLAttributes,
} from "react";

export type InputProps = InputHTMLAttributes<HTMLInputElement>;
export type TextAreaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
    function TextArea({ className = "", ...props }, ref) {
        return (
            <textarea
                {...props}
                ref={ref}
                className={`app-input ${className}`}
            />
        );
    }
);

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
    { className = "", type = "text", ...props },
    ref
) {
    return (
        <input
            {...props}
            ref={ref}
            type={type}
            className={`app-input ${className}`}
        />
    );
});

export default Object.assign(Input, { TextArea });
