import type { ReactNode } from "react";
import React, {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import { useAccount } from "wagmi";

import settings from "../../settings";
import { ALLOWED_CHAIN } from "../../wagmiConfig";
import type { AppNotificationVisibilityChangeReason } from "./BaseAppNotification";
import { NotificationAttention } from "./NotificationAttention";
import { NotificationContext } from "./NotificationContext";
import {
    minimizeToastPresentations,
    notificationTimeout,
} from "./notificationPolicy";
import { NotificationToastViewport } from "./NotificationToastViewport";
import { OperationRecovery } from "./OperationRecovery";
import {
    historySnapshot,
    readHistory,
    retainHistory,
    writeHistory,
} from "./storage";
import type { NotificationRecord } from "./types";
import type {
    CreateNotificationOptions,
    NotificationCenterItem,
    NotificationContextValue,
} from "./types";

const NotificationDevTools = import.meta.env.DEV
    ? React.lazy(() => import("./NotificationDevTools"))
    : null;

const generateNotificationId = (): string => {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

interface NotificationProviderProps {
    children: ReactNode;
}

/**
 * NotificationProvider
 *
 * Holds the global notifications state and exposes:
 * - notifications[]
 * - notify()
 * - dismiss()
 * - clearAll()
 */
export const NotificationProvider: React.FC<NotificationProviderProps> = ({
    children,
}) => {
    const { address } = useAccount();
    const [inboxOpen, setInboxOpen] = useState(false);
    const inboxOpenRef = useRef(inboxOpen);
    inboxOpenRef.current = inboxOpen;
    const scope = `notifications:v1:${settings.project}:${ALLOWED_CHAIN.id}:${address?.toLowerCase() ?? "public"}`;
    const [historyState, setHistoryState] = useState<{
        scope: string;
        items: NotificationRecord[];
    }>(() => ({ scope, items: readHistory(scope) }));
    const history =
        historyState.scope === scope ? historyState.items : readHistory(scope);
    useEffect(() => {
        setHistoryState({ scope, items: readHistory(scope) });
    }, [scope]);
    const saveRecord = useCallback(
        (incoming: NotificationRecord) => {
            const record = historySnapshot(incoming);
            setHistoryState((previous) => {
                const items =
                    previous.scope === scope
                        ? previous.items
                        : readHistory(scope);
                const existing = items.find((item) => item.id === record.id);
                const next = retainHistory([
                    ...items.filter((item) => item.id !== record.id),
                    {
                        ...record,
                        read:
                            existing?.operationStatus ===
                                record.operationStatus &&
                            existing?.title === record.title &&
                            existing?.content === record.content
                                ? (existing?.read ?? record.read)
                                : record.read,
                    },
                ]);
                writeHistory(scope, next);
                return { scope, items: next };
            });
        },
        [scope]
    );
    const markRead = useCallback(
        (id?: string) => {
            setHistoryState((previous) => {
                const items =
                    previous.scope === scope
                        ? previous.items
                        : readHistory(scope);
                const next = items.map((item) =>
                    !id || item.id === id ? { ...item, read: true } : item
                );
                writeHistory(scope, next);
                return { scope, items: next };
            });
        },
        [scope]
    );
    const clearHistory = useCallback(() => {
        writeHistory(scope, []);
        setHistoryState({ scope, items: [] });
    }, [scope]);
    const [notifications, setNotifications] = useState<
        NotificationCenterItem[]
    >([]);
    const notificationsRef = useRef<NotificationCenterItem[]>([]);
    const dismissTimersRef = useRef<Map<string, number>>(new Map());

    useEffect(() => {
        notificationsRef.current = notifications;
    }, [notifications]);

    useEffect(() => {
        const timers = dismissTimersRef.current;
        return () => timers.forEach((timerId) => window.clearTimeout(timerId));
    }, []);

    const cancelPendingDismiss = useCallback((id: string) => {
        const timerId = dismissTimersRef.current.get(id);
        if (typeof timerId === "number") {
            window.clearTimeout(timerId);
            dismissTimersRef.current.delete(id);
        }
    }, []);

    const notify = useCallback(
        (options: CreateNotificationOptions): string => {
            const { id: providedId, onDismiss, ...rest } = options;
            const id =
                options.groupId ?? providedId ?? generateNotificationId();

            cancelPendingDismiss(id);
            if (options.record) saveRecord({ ...options.record, id });
            else if (
                options.placement === "toast" &&
                typeof options.title === "string" &&
                typeof options.content === "string"
            ) {
                saveRecord({
                    id,
                    title: options.title,
                    content: options.content,
                    createdAt: Date.now(),
                    read: false,
                    type: options.type,
                    requiresAction: options.requiresAction,
                });
            }

            setNotifications((prev) => {
                const nextNotification: NotificationCenterItem = {
                    id,
                    scope,
                    ...rest,
                    autoCloseAfterMs: notificationTimeout(options),
                    attentionTarget:
                        options.attentionTarget ??
                        (options.attention
                            ? (Array.from(
                                  document.querySelectorAll<HTMLDialogElement>(
                                      ".app-modal-dialog[open]"
                                  )
                              )
                                  .pop()
                                  ?.querySelector<HTMLElement>(
                                      ".app-modal__content"
                                  ) ?? undefined)
                            : undefined),
                    hidden:
                        inboxOpenRef.current && options.placement === "toast",
                    itemOnDismiss: onDismiss,
                };

                const existingIndex = prev.findIndex(
                    (notification) => notification.id === id
                );

                if ((providedId || options.groupId) && existingIndex !== -1) {
                    const next = [...prev];
                    next[existingIndex] = {
                        ...next[existingIndex],
                        ...nextNotification,
                        revision: (next[existingIndex].revision ?? 0) + 1,
                    };
                    return [
                        ...next.filter((item) => item.id !== id),
                        next[existingIndex],
                    ];
                }

                return [...prev, nextNotification];
            });

            return id;
        },
        [cancelPendingDismiss, saveRecord, scope]
    );

    const dismiss = useCallback(
        (id: string, reason?: AppNotificationVisibilityChangeReason) => {
            const notification = notificationsRef.current.find(
                (item) => item.id === id
            );
            const lingerMs =
                reason === undefined ? (notification?.lingerMs ?? 0) : 0;

            cancelPendingDismiss(id);

            if (lingerMs > 0) {
                const timerId = window.setTimeout(() => {
                    dismissTimersRef.current.delete(id);
                    setNotifications((prev) =>
                        prev.filter((item) => item.id !== id)
                    );
                }, lingerMs);

                dismissTimersRef.current.set(id, timerId);
                return;
            }

            setNotifications((prev) =>
                prev.flatMap((notification) =>
                    notification.id !== id
                        ? [notification]
                        : (notification.kind === "state" ||
                                notification.placement === "toast") &&
                            reason
                          ? [{ ...notification, hidden: true }]
                          : []
                )
            );
        },
        [cancelPendingDismiss]
    );

    // Consulting the center consumes the floating presentation, never its actions.
    useEffect(() => {
        if (!inboxOpen) return;
        setNotifications(minimizeToastPresentations);
    }, [inboxOpen]);

    const clearAll = useCallback(() => {
        dismissTimersRef.current.forEach((timerId) => {
            window.clearTimeout(timerId);
        });
        dismissTimersRef.current.clear();
        setNotifications([]);
    }, []);

    const resolve = useCallback(
        (id: string) => {
            cancelPendingDismiss(id);
            setNotifications((items) => items.filter((item) => item.id !== id));
        },
        [cancelPendingDismiss]
    );

    const value: NotificationContextValue = useMemo(
        () => ({
            inboxOpen,
            setInboxOpen,
            notifications: notifications.filter((item) => item.scope === scope),
            history,
            markRead,
            clearHistory,
            resolve,
            notify,
            dismiss,
            clearAll,
        }),
        [
            inboxOpen,
            notifications,
            scope,
            history,
            markRead,
            clearHistory,
            resolve,
            notify,
            dismiss,
            clearAll,
        ]
    );

    return (
        <NotificationContext.Provider value={value}>
            {children}
            {NotificationDevTools && (
                <React.Suspense fallback={null}>
                    <NotificationDevTools />
                </React.Suspense>
            )}
            <OperationRecovery />
            <NotificationAttention notifications={value.notifications} />
            <NotificationToastViewport
                notifications={value.notifications
                    .filter(
                        (item) => item.placement === "toast" && !item.hidden
                    )
                    .reverse()}
                onNotificationDismiss={dismiss}
            />
        </NotificationContext.Provider>
    );
};

/**
 * Hook to access notifications context.
 * Must be used inside a <NotificationProvider>.
 */
export const useNotifications = (): NotificationContextValue => {
    const ctx = useContext(NotificationContext);
    if (!ctx) {
        throw new Error(
            "useNotifications must be used within a NotificationProvider"
        );
    }
    return ctx;
};
export const useOptionalNotifications = (): NotificationContextValue => {
    const ctx = useContext(NotificationContext);

    if (!ctx) {
        // Fallback when there is no NotificationProvider in the tree.
        return {
            inboxOpen: false,
            setInboxOpen: () => {},
            notifications: [],
            history: [],
            markRead: () => {},
            clearHistory: () => {},
            resolve: () => {},
            notify: () => "",
            dismiss: () => {},
            clearAll: () => {},
        };
    }

    return ctx;
};
