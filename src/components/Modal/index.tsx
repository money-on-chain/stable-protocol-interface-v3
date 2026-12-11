import "./Styles.scss";

import {
    type CSSProperties,
    type ReactNode,
    type SyntheticEvent,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";

import Button from "../Button";

export interface ModalProps {
    open?: boolean;
    visible?: boolean;
    title?: ReactNode;
    children?: ReactNode;
    footer?: ReactNode;
    width?: number | string;
    className?: string;
    wrapClassName?: string;
    centered?: boolean;
    closable?: boolean;
    closeIcon?: ReactNode;
    keyboard?: boolean;
    maskClosable?: boolean;
    mask?: boolean;
    maskStyle?: CSSProperties;
    style?: CSSProperties;
    bodyStyle?: CSSProperties;
    zIndex?: number;
    destroyOnClose?: boolean;
    forceRender?: boolean;
    focusTriggerAfterClose?: boolean;
    afterClose?: () => void;
    onCancel?: (event: SyntheticEvent | Event) => void;
    onOk?: (event: SyntheticEvent) => void;
    okText?: ReactNode;
    cancelText?: ReactNode;
    confirmLoading?: boolean;
    "data-testid"?: string;
    "aria-label"?: string;
}

const stack: HTMLDialogElement[] = [];
let restoreScroll: (() => void) | undefined;

function lockScroll(dialog: HTMLDialogElement) {
    if (!stack.length) {
        const html = document.documentElement;
        const body = document.body;
        const old = {
            html: html.style.overflow,
            body: body.style.overflow,
            padding: body.style.paddingRight,
        };
        const initialWidth = body.getBoundingClientRect().width;
        const initialPadding =
            parseFloat(getComputedStyle(body).paddingRight) || 0;
        html.style.overflow = "hidden";
        body.style.overflow = "hidden";
        // A stable scrollbar gutter may already reserve the missing scrollbar.
        // Compensate only the space actually gained after locking scroll.
        const gap = Math.max(
            0,
            body.getBoundingClientRect().width - initialWidth
        );
        if (gap > 0) body.style.paddingRight = `${initialPadding + gap}px`;
        restoreScroll = () => {
            html.style.overflow = old.html;
            body.style.overflow = old.body;
            body.style.paddingRight = old.padding;
        };
    }
    stack.push(dialog);
}

function unlockScroll(dialog: HTMLDialogElement) {
    const index = stack.indexOf(dialog);
    if (index >= 0) stack.splice(index, 1);
    if (!stack.length) {
        restoreScroll?.();
        restoreScroll = undefined;
    }
}

/** Ant-compatible props and CSS hooks; native dialog owns modality and focus containment. */
export default function Modal({
    open,
    visible,
    title,
    children,
    footer,
    width = 520,
    className = "",
    wrapClassName = "",
    centered = false,
    closable = true,
    closeIcon = "×",
    keyboard = true,
    maskClosable = true,
    mask = true,
    maskStyle,
    style,
    bodyStyle,
    zIndex = 1000,
    destroyOnClose = false,
    forceRender = false,
    focusTriggerAfterClose = true,
    afterClose,
    onCancel,
    onOk,
    okText = "OK",
    cancelText = "Cancel",
    confirmLoading = false,
    ...attributes
}: ModalProps) {
    const isOpen = open ?? visible ?? false;
    const dialog = useRef<HTMLDialogElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const hasOpened = useRef(false);
    const backdropDown = useRef(false);
    const id = useId();
    const callbacks = useRef({
        afterClose,
        focusTriggerAfterClose,
        keyboard,
        onCancel,
    });
    callbacks.current = {
        afterClose,
        focusTriggerAfterClose,
        keyboard,
        onCancel,
    };
    const [ready, setReady] = useState(false);

    useLayoutEffect(() => {
        if (!isOpen || !dialog.current) return;
        hasOpened.current = true;
        setReady(true);
        const node = dialog.current;
        const trigger =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
        const cancel = (event: Event) => {
            event.preventDefault();
            event.stopPropagation();
            if (callbacks.current.keyboard && stack[stack.length - 1] === node)
                callbacks.current.onCancel?.(event);
        };
        // Escape keys are handled by the dialog's React onKeyDown so nested
        // controls (e.g. an open Select) can consume them first; this native
        // listener covers other close requests such as Android back.
        node.addEventListener("cancel", cancel);
        lockScroll(node);
        node.showModal();
        // A fresh modal must sit below transient errors already on screen.
        document.dispatchEvent(
            new CustomEvent("app-modal-open", {
                detail: stack[stack.length - 1],
            })
        );
        if (!node.querySelector("[autofocus]"))
            content.current?.focus({ preventScroll: true });
        return () => {
            const wasTop = stack[stack.length - 1] === node;
            node.removeEventListener("cancel", cancel);
            node.close();
            unlockScroll(node);
            document.dispatchEvent(
                new CustomEvent("app-modal-open", {
                    detail: stack[stack.length - 1],
                })
            );
            if (
                wasTop &&
                callbacks.current.focusTriggerAfterClose &&
                trigger?.isConnected &&
                (!stack.length || stack[stack.length - 1]?.contains(trigger))
            )
                trigger.focus({ preventScroll: true });
            callbacks.current.afterClose?.();
        };
    }, [isOpen]);

    useLayoutEffect(() => {
        const node = dialog.current;
        if (!node || title || attributes["aria-label"]) return;
        const heading = content.current?.querySelector(
            "h1,h2,h3,[role=heading]"
        );
        if (heading) {
            if (!heading.id) heading.id = `${id}-heading`;
            node.setAttribute("aria-labelledby", heading.id);
        }
    });

    const renderContent =
        isOpen ||
        forceRender ||
        (!destroyOnClose && (ready || hasOpened.current));
    if (typeof document === "undefined") return null;

    return createPortal(
        <dialog
            ref={dialog}
            className="app-modal-dialog"
            aria-labelledby={title ? `${id}-title` : undefined}
            aria-label={
                attributes["aria-label"] ?? (title ? undefined : "Dialog")
            }
            style={{ zIndex }}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
                // React bubbles child-first: controls that handle Escape
                // stop propagation or prevent default before this runs.
                if (
                    event.key !== "Escape" ||
                    event.defaultPrevented ||
                    stack[stack.length - 1] !== dialog.current
                )
                    return;
                // Also suppresses the native close request (cancel event).
                event.preventDefault();
                event.stopPropagation();
                if (keyboard) onCancel?.(event);
            }}
        >
            {renderContent && (
                <>
                    {mask && (
                        <div
                            className="app-modal__mask"
                            style={{ ...maskStyle, zIndex }}
                        />
                    )}
                    <div
                        className={`app-modal__wrap ${centered ? "app-modal__wrap--centered" : ""} ${wrapClassName}`}
                        style={{ zIndex }}
                        onPointerDown={(event) => {
                            backdropDown.current =
                                event.target === event.currentTarget;
                        }}
                        onClick={(event) => {
                            if (
                                mask &&
                                maskClosable &&
                                backdropDown.current &&
                                event.target === event.currentTarget &&
                                stack[stack.length - 1] === dialog.current
                            )
                                onCancel?.(event);
                            backdropDown.current = false;
                        }}
                    >
                        <div
                            ref={content}
                            className={`app-modal ${className}`}
                            style={{ width, ...style }}
                            tabIndex={-1}
                            data-testid={attributes["data-testid"]}
                        >
                            <div className="app-modal__content">
                                {closable && (
                                    <button
                                        type="button"
                                        className="app-modal__close"
                                        aria-label="Close"
                                        onClick={onCancel}
                                    >
                                        <span className="app-modal__close-icon">
                                            {closeIcon}
                                        </span>
                                    </button>
                                )}
                                {title && (
                                    <div className="app-modal__header">
                                        <div
                                            className="app-modal__title"
                                            id={`${id}-title`}
                                        >
                                            {title}
                                        </div>
                                    </div>
                                )}
                                <div
                                    className="app-modal__body"
                                    style={bodyStyle}
                                >
                                    {children}
                                </div>
                                {footer !== null && (
                                    <div className="app-modal__footer">
                                        {footer ?? (
                                            <>
                                                <Button onClick={onCancel}>
                                                    {cancelText}
                                                </Button>
                                                <Button
                                                    type="primary"
                                                    disabled={confirmLoading}
                                                    onClick={onOk}
                                                >
                                                    {okText}
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </dialog>,
        document.body
    );
}
