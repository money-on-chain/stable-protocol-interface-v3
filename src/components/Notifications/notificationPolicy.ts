/** Actionable messages remain available until explicitly dismissed or resolved. */
export function notificationTimeout(options: {
    requiresAction?: boolean;
    actions?: unknown;
    autoCloseAfterMs?: number;
}) {
    const actionable = Array.isArray(options.actions)
        ? options.actions.length > 0
        : Boolean(options.actions);
    return options.requiresAction || actionable
        ? undefined
        : options.autoCloseAfterMs;
}

/** Retain live actions in the center while retiring floating presentations. */
export function minimizeToastPresentations<
    T extends { placement?: string; hidden?: boolean },
>(items: T[]): T[] {
    return items.map((item) =>
        item.placement === "toast" && !item.hidden
            ? { ...item, hidden: true }
            : item
    );
}
