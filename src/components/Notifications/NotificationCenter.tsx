import React from "react";

import {
    type AppNotificationVisibilityChangeReason,
    BaseAppNotification,
} from "./BaseAppNotification";
import { notificationTimeout } from "./notificationPolicy";
import type { NotificationCenterItem, NotificationCenterProps } from "./types";

/**
 * Basic NotificationCenter component.
 *
 * Responsibility:
 * - Receives a list of notification items.
 * - Renders one AppNotification per item.
 * - Bridges each AppNotification `onDismiss` to a center-level
 *   `onNotificationDismiss(id, reason)` so the parent can remove it.
 *
 * It does NOT:
 * - Manage internal state.
 * - Group notifications.
 * - Decide which notifications are global or local.
 */
export const NotificationCenter: React.FC<NotificationCenterProps> = ({
    notifications,
    paused,
    visibleIds,
    onNotificationDismiss,
    className,
    style,
    renderItem,
}) => {
    if (!notifications || notifications.length === 0) {
        return null;
    }

    const containerClassName = ["notification-center", className || ""]
        .filter(Boolean)
        .join(" ");

    return (
        <div className={containerClassName} style={style}>
            {notifications.map((item: NotificationCenterItem) => {
                const {
                    id,
                    lingerMs: _lingerMs,
                    placement: _placement,
                    itemOnDismiss,
                    scope: _scope,
                    groupId: _groupId,
                    revision,
                    kind: _kind,
                    requiresAction: _requiresAction,
                    attention: _attention,
                    attentionTarget: _attentionTarget,
                    hidden: _hidden,
                    record: _record,
                    // The rest of props will go to BaseAppNotification.
                    ...appNotificationProps
                } = item;

                const handleDismiss = (
                    reason: AppNotificationVisibilityChangeReason
                ) => {
                    // First call per-item handler (if any)
                    itemOnDismiss?.(reason);

                    // Then notify the center parent
                    onNotificationDismiss?.(id, reason);
                };

                const notification = renderItem ? (
                    renderItem({ ...item, itemOnDismiss: handleDismiss })
                ) : (
                    <BaseAppNotification
                        {...appNotificationProps}
                        autoCloseAfterMs={notificationTimeout(item)}
                        paused={paused || appNotificationProps.paused}
                        onDismiss={handleDismiss}
                    />
                );
                return visibleIds ? (
                    <div
                        key={`${id}:${revision ?? 0}`}
                        hidden={!visibleIds.has(id)}
                    >
                        {notification}
                    </div>
                ) : (
                    <React.Fragment key={`${id}:${revision ?? 0}`}>
                        {notification}
                    </React.Fragment>
                );
            })}
        </div>
    );
};
