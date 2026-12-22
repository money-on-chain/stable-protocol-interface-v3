import "./Styles.scss";

import { type ButtonHTMLAttributes, useEffect, useRef, useState } from "react";

import { useProjectTranslation } from "../../helpers/translations";
import Tooltip from "../Tooltip";

interface CopyButtonProps
    extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
    value: string;
}

/** Shared clipboard action: confirm successful writes beside the original control. */
export default function CopyButton({
    value,
    children,
    ...props
}: CopyButtonProps) {
    const { t } = useProjectTranslation();
    const [copied, setCopied] = useState(0);
    const timer = useRef<ReturnType<typeof setTimeout>>();
    const request = useRef({ version: 0 });

    useEffect(() => {
        const pending = request.current;
        setCopied(0);
        return () => {
            clearTimeout(timer.current);
            pending.version++;
        };
    }, [value]);

    const copy = async () => {
        const current = ++request.current.version;
        clearTimeout(timer.current);
        setCopied(0);
        try {
            await navigator.clipboard.writeText(value);
            if (current !== request.current.version) return;
            setCopied(current);
            timer.current = setTimeout(() => setCopied(0), 1800);
        } catch (error) {
            console.error("Could not copy to clipboard", error);
        }
    };

    return (
        <Tooltip
            open={Boolean(copied)}
            activationKey={copied}
            title={`${t("feedback.clipboardCopy")}: ${value}`}
        >
            <button
                {...props}
                type="button"
                disabled={props.disabled || !value}
                aria-label={
                    props["aria-label"] ?? t("feedback.clipboardAction")
                }
                onClick={(event) => {
                    event.stopPropagation();
                    void copy();
                }}
            >
                {children ?? <i className="icon-copy" aria-hidden="true" />}
                <span
                    className="copy-button__status"
                    role="status"
                    aria-live="polite"
                >
                    {copied ? `${t("feedback.clipboardCopy")}: ${value}` : ""}
                </span>
            </button>
        </Tooltip>
    );
}
