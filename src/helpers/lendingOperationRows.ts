// Pure helpers for rows of the API's lending/user_operations/ feed (and the
// pending rows that stand in for them, see pendingLendingOperations). Kept
// free of runtime imports so node --test can load them directly.
import type { LendingOperationStatus } from "../components/LendingBorrowing/OperationsTable";

export type RawLendingUserOperation = {
    id_event?: string | null;
    hash?: string | null;
    eventName?: string | null;
    user?: string | null;
    tpToken?: string | null;
    extra?: Record<string, unknown> | null;
    createdAt?: string | null;
    lastUpdatedAt?: string | null;
    // Indexer status (only queued operations ever leave the "executed" state):
    // 1 executed, 0 waiting in the queue, -1 the queue failed to execute it.
    status?: number | null;
};

const STATUS_QUEUE_ERROR = -1;
const STATUS_QUEUED = 0;

// Rows of queued operations carry extra.operType (final event rows don't).
// Older API builds don't return `status`, so a queued row is told apart by that.
export function isQueuedRow(row: RawLendingUserOperation): boolean {
    if (row.status === STATUS_QUEUED) return true;
    return row.status == null && row.extra?.operType !== undefined;
}

export function rowStatus(row: RawLendingUserOperation): LendingOperationStatus {
    if (row.status === STATUS_QUEUE_ERROR) return "failed";
    return isQueuedRow(row) ? "pending" : "confirmed";
}

// A queued row only has the amount the user asked for (extra.amount), whose
// meaning depends on the operation; give it the field the final event uses.
const QUEUED_AMOUNT_FIELD: Record<string, string> = {
    Borrow: "tpAmount",
    RemoveACfromVault: "acAmount",
    RepayWithAC: "creditUnits", // not shown: the TP repaid is only known once executed
};

export function rowExtra(row: RawLendingUserOperation): Record<string, unknown> {
    const extra = row.extra ?? {};
    const field = row.eventName ? QUEUED_AMOUNT_FIELD[row.eventName] : undefined;
    if (!field || extra[field] !== undefined || extra.amount === undefined) return extra;
    return { ...extra, [field]: extra.amount };
}
