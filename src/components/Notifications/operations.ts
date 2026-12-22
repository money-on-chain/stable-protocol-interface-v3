import settings from "../../settings";
import { ALLOWED_CHAIN } from "../../wagmiConfig";
import { readLocal, writeLocal } from "./storage";

export interface TrackedApproval {
    id: string;
    hash: `0x${string}`;
    account: string;
    route: string;
    createdAt: number;
    status: "pending" | "confirmed" | "failed";
    token: string;
}
export function approvalKey(account: string) {
    return `approvals:v1:${settings.project}:${ALLOWED_CHAIN.id}:${account.toLowerCase()}`;
}
export function isApproval(value: unknown): value is TrackedApproval {
    if (!value || typeof value !== "object") return false;
    const item = value as TrackedApproval;
    return (
        typeof item.id === "string" &&
        typeof item.hash === "string" &&
        /^0x[0-9a-fA-F]{64}$/.test(item.hash) &&
        typeof item.account === "string" &&
        /^0x[0-9a-fA-F]{40}$/.test(item.account) &&
        typeof item.route === "string" &&
        item.route.startsWith("#/") &&
        typeof item.createdAt === "number" &&
        Number.isFinite(item.createdAt) &&
        typeof item.token === "string" &&
        ["pending", "confirmed", "failed"].includes(item.status)
    );
}
// An in-memory copy keeps recovery functional for this session when storage is unavailable.
const memory = new Map<string, TrackedApproval[]>();
export function readApprovals(account: string) {
    const key = approvalKey(account);
    return (memory.get(key) ?? readLocal(key, isApproval)).filter(
        (item) =>
            item.status === "pending" ||
            Date.now() - item.createdAt < 30 * 86400000
    );
}
export function saveApproval(item: TrackedApproval) {
    const key = approvalKey(item.account);
    const items = [
        ...readApprovals(item.account).filter(
            (previous) => previous.id !== item.id
        ),
        item,
    ];
    memory.set(key, items);
    writeLocal(key, items);
    window.dispatchEvent(new Event("app-approval-updated"));
}
