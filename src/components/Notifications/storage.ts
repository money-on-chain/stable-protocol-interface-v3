import type { NotificationRecord } from "./types";

const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
export function readLocal<T>(
    key: string,
    validate: (item: unknown) => item is T
): T[] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
        return Array.isArray(value) ? value.filter(validate) : [];
    } catch {
        return [];
    }
}
export function writeLocal(key: string, value: unknown) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* Memory remains usable. */
    }
}
export function isRecord(value: unknown): value is NotificationRecord {
    if (!value || typeof value !== "object") return false;
    const item = value as NotificationRecord;
    return (
        typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.content === "string" &&
        typeof item.read === "boolean" &&
        typeof item.createdAt === "number" &&
        Number.isFinite(item.createdAt) &&
        item.createdAt <= Date.now() &&
        Date.now() - item.createdAt < MAX_AGE &&
        (item.route === undefined ||
            (typeof item.route === "string" && item.route.startsWith("#/")))
    );
}
export function retainHistory(items: NotificationRecord[]) {
    return items.filter(isRecord).slice(-100);
}

/** A historical fact, never a resumable instruction or pending UI action. */
export function historySnapshot(item: NotificationRecord): NotificationRecord {
    return {
        id: item.id,
        title: item.title,
        content: item.content,
        createdAt: item.createdAt,
        read: item.read,
        ...(item.type === undefined ? {} : { type: item.type }),
        ...(item.operationStatus === undefined
            ? {}
            : { operationStatus: item.operationStatus }),
    };
}

export function readHistory(key: string) {
    return retainHistory(readLocal(key, isRecord)).map(historySnapshot);
}

export function writeHistory(key: string, items: NotificationRecord[]) {
    writeLocal(key, retainHistory(items).map(historySnapshot));
}
