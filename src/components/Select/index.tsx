import "./Styles.scss";

import React, { useEffect, useId, useRef, useState } from "react";

export interface SelectProps {
    id?: string;
    className?: string;
    hideLabel?: boolean;
    disabled?: boolean;
    placeholder?: string;
    label: string;
    value: string | null;
    options: readonly { value: string; label: string }[];
    onChange: (value: string) => void;
}

/** Theme-aware single select with keyboard navigation and outside dismissal. */
export default function Select({
    id: providedId,
    className = "",
    hideLabel = false,
    disabled = false,
    placeholder = "",
    label,
    value,
    options,
    onChange,
}: SelectProps): React.ReactElement {
    const generatedId = useId();
    const id = providedId ?? generatedId;
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const selected = options.findIndex((option) => option.value === value);
    const activeIndex = Math.min(
        Math.max(0, active),
        Math.max(0, options.length - 1)
    );
    const canOpen = !disabled && options.length > 0;

    useEffect(() => {
        if (!open || !canOpen) return;
        list.current?.focus();
        const dismiss = (event: PointerEvent) => {
            if (
                event.target instanceof Node &&
                !root.current?.contains(event.target)
            )
                setOpen(false);
        };
        document.addEventListener("pointerdown", dismiss);
        return () => document.removeEventListener("pointerdown", dismiss);
    }, [open, canOpen]);

    useEffect(() => {
        if (open)
            list.current?.children[activeIndex]?.scrollIntoView({
                block: "nearest",
            });
    }, [activeIndex, open]);

    const close = () => {
        setOpen(false);
        trigger.current?.focus();
    };
    const choose = (index: number) => {
        if (!canOpen || !options[index]) return;
        onChange(options[index].value);
        close();
    };

    return (
        <div
            ref={root}
            className={`app-select ${className}`}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                    setOpen(false);
            }}
        >
            <span
                id={`${id}-label`}
                className={hideLabel ? "app-select__label--hidden" : undefined}
            >
                {label}
            </span>
            <div className="app-select__field">
                <button
                    ref={trigger}
                    type="button"
                    id={id}
                    disabled={!canOpen}
                    aria-haspopup="listbox"
                    aria-expanded={open && canOpen}
                    aria-labelledby={`${id}-label ${id}-value`}
                    aria-controls={
                        open && canOpen ? `${id}-options` : undefined
                    }
                    onClick={() => {
                        setActive(Math.max(0, selected));
                        if (canOpen) setOpen(!open);
                    }}
                    onKeyDown={(event) => {
                        if (
                            canOpen &&
                            (event.key === "ArrowDown" ||
                                event.key === "ArrowUp")
                        ) {
                            event.preventDefault();
                            setActive(Math.max(0, selected));
                            setOpen(true);
                        }
                    }}
                >
                    <span id={`${id}-value`}>
                        {options[selected]?.label ?? placeholder}
                    </span>
                    <svg
                        aria-hidden="true"
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                    >
                        <path d="m6 9 6 6 6-6" />
                    </svg>
                </button>
                {open && canOpen ? (
                    <div
                        ref={list}
                        id={`${id}-options`}
                        role="listbox"
                        tabIndex={-1}
                        aria-labelledby={`${id}-label`}
                        aria-activedescendant={`${id}-option-${activeIndex}`}
                        className="app-select__menu"
                        onKeyDown={(event) => {
                            switch (event.key) {
                                case "ArrowDown":
                                    event.preventDefault();
                                    setActive(
                                        (index) => (index + 1) % options.length
                                    );
                                    break;
                                case "ArrowUp":
                                    event.preventDefault();
                                    setActive(
                                        (index) =>
                                            (index - 1 + options.length) %
                                            options.length
                                    );
                                    break;
                                case "Home":
                                    event.preventDefault();
                                    setActive(0);
                                    break;
                                case "End":
                                    event.preventDefault();
                                    setActive(options.length - 1);
                                    break;
                                case "Enter":
                                case " ":
                                    event.preventDefault();
                                    choose(activeIndex);
                                    break;
                                case "Escape":
                                    event.preventDefault();
                                    event.stopPropagation();
                                    close();
                                    break;
                            }
                        }}
                    >
                        {options.map((option, index) => (
                            <div
                                key={option.value}
                                id={`${id}-option-${index}`}
                                role="option"
                                aria-selected={option.value === value}
                                className={
                                    activeIndex === index
                                        ? "app-select__option--active"
                                        : undefined
                                }
                                onMouseEnter={() => setActive(index)}
                                onClick={() => choose(index)}
                            >
                                <span>{option.label}</span>
                                <span aria-hidden="true">
                                    {option.value === value ? "✓" : ""}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : null}
            </div>
        </div>
    );
}
