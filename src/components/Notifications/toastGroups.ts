import type { NotificationCenterItem } from "./types";

/** Overflow never re-enters the toast stack when another toast expires. */
export function selectToastGroups(
    items: NotificationCenterItem[],
    suppressed: Set<string>,
    limit = 3
) {
    const eligible = items.filter(
        (item) => !suppressed.has(`${item.id}:${item.revision ?? 0}`)
    );
    const visible = eligible.slice(0, limit);
    eligible
        .slice(limit)
        .forEach((item) => suppressed.add(`${item.id}:${item.revision ?? 0}`));
    return { visible, overflow: items.length - visible.length };
}
