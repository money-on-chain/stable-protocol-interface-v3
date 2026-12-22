import { useState } from "react";

import type { AppNotificationAction } from "./BaseAppNotification";
import type { NotificationCenterItem, NotificationRecord } from "./types";

function relativeTime(date: number, language: string) {
    const seconds = Math.max(0, Math.floor((Date.now() - date) / 1000));
    const formatter = new Intl.RelativeTimeFormat(language, {
        numeric: "auto",
        style: "short",
    });
    if (seconds < 60) return language.startsWith("es") ? "Ahora" : "Now";
    if (seconds < 3600)
        return formatter.format(-Math.floor(seconds / 60), "minute");
    if (seconds < 86400)
        return formatter.format(-Math.floor(seconds / 3600), "hour");
    return formatter.format(-Math.floor(seconds / 86400), "day");
}
function isAction(value: unknown): value is AppNotificationAction {
    return (
        typeof value === "object" &&
        value !== null &&
        "key" in value &&
        "label" in value
    );
}

export function NotificationHistoryRow({
    item,
    live,
    language,
    markRead,
    close,
}: {
    item: NotificationRecord;
    live?: NotificationCenterItem;
    language: string;
    markRead: (id: string) => void;
    close: () => void;
}) {
    const [expanded, setExpanded] = useState(false);
    const es = language.startsWith("es");
    const actions = Array.isArray(live?.actions)
        ? live.actions.filter(isAction)
        : [];
    const route = live?.record?.route;
    const requiresAction = Boolean(
        live && (live.requiresAction || live.record?.requiresAction)
    );
    const path =
        item.operationStatus === "pending"
            ? "M12 7v5l3 2"
            : item.type === "success"
              ? "m7 12 3 3 7-7"
              : item.type === "error"
                ? "m8 8 8 8m0-8-8 8"
                : "M12 7v6m0 3v1";
    return (
        <li
            className="notification-history-row"
            data-unread={!item.read}
            data-type={item.type ?? "neutral"}
            onClickCapture={() => {
                if (!item.read) markRead(item.id);
            }}
        >
            <div className="notification-history-row__body">
                <button
                    className="notification-history-row__summary"
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded((value) => !value)}
                >
                    <span
                        className="notification-history-row__icon"
                        aria-hidden="true"
                    >
                        <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <circle cx="12" cy="12" r="9" />
                            <path d={path} />
                        </svg>
                    </span>
                    <span className="notification-history-row__copy">
                        <span className="notification-history-row__heading">
                            <strong>{item.title}</strong>
                        </span>
                        <span
                            className="notification-history-row__message"
                            data-expanded={expanded}
                        >
                            {item.content}
                        </span>
                        <span className="notification-history-row__meta">
                            <time
                                dateTime={new Date(
                                    item.createdAt
                                ).toISOString()}
                                title={new Date(item.createdAt).toLocaleString(
                                    language
                                )}
                            >
                                {relativeTime(item.createdAt, language)}
                            </time>
                            {requiresAction && (
                                <span className="notification-history-row__action-label">
                                    {es
                                        ? "Requiere tu atención"
                                        : "Needs your attention"}
                                </span>
                            )}
                        </span>
                    </span>
                </button>
                {(actions.length > 0 || route) && (
                    <div className="notification-history-row__actions">
                        {actions.map((action) =>
                            action.href ? (
                                <a
                                    key={action.key}
                                    href={action.href}
                                    target={action.target}
                                    rel={
                                        action.target === "_blank"
                                            ? "noopener noreferrer"
                                            : undefined
                                    }
                                    onClick={() => {
                                        markRead(item.id);
                                        close();
                                    }}
                                >
                                    {action.label}
                                    <span aria-hidden="true"> ↗</span>
                                </a>
                            ) : (
                                <button
                                    key={action.key}
                                    type="button"
                                    disabled={action.disabled || action.loading}
                                    onClick={() => {
                                        action.onClick?.();
                                        markRead(item.id);
                                    }}
                                >
                                    {action.label}
                                </button>
                            )
                        )}
                        {!actions.length && route && (
                            <a
                                href={route}
                                onClick={() => {
                                    markRead(item.id);
                                    close();
                                }}
                            >
                                {es ? "Revisar operación" : "Review operation"}
                                <span aria-hidden="true"> →</span>
                            </a>
                        )}
                    </div>
                )}
            </div>
        </li>
    );
}
