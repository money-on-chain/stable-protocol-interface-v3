// Optimistic rows for the lending & borrowing Activity table. The indexer
// behind lending/user_operations/ processes events a few blocks after they
// are mined, so a just-sent operation is missing from the list for a while.
// useLendingBorrowingActions registers each lending transaction here as soon
// as the wallet returns its hash; useLendingOperations shows it until the API
// returns a row with the same hash.
//
// Entries are synthesized API rows, so they are rendered through the same
// parsing path (tickers, decimals, movements) as real ones.
//
// Queued operations (borrow, remove collateral, repay with collateral when
// the queue is on) are handed over in two steps: the indexer first writes a
// "queued" row under the user's hash (which replaces the entry here), then
// swaps it for the final event row, under the executor's hash, once the
// queue runs it.
import { getTransactionReceipt } from "@wagmi/core";
import { useMemo, useSyncExternalStore } from "react";

import { config } from "../wagmiConfig";
import type { RawLendingUserOperation } from "./lendingOperationRows";

// Safety net for rows the API never returns under the same hash (a reverted
// transaction, which the indexer does not record; a wallet speed-up that
// replaced the transaction; or the indexer being down).
const PENDING_TTL_MS = 10 * 60 * 1000;

export type PendingLendingStatus = "pending" | "failed";

export interface PendingLendingOperation {
    hash: string; // lowercase
    address: string; // lowercase wallet that sent it
    createdAt: number; // ms
    status: PendingLendingStatus;
    raw: RawLendingUserOperation;
}

export type PendingLendingRaw = Required<
    Pick<RawLendingUserOperation, "eventName" | "tpToken" | "extra">
>;

let pending: readonly PendingLendingOperation[] = [];
const listeners = new Set<() => void>();
let expiryTimer: ReturnType<typeof setTimeout> | undefined;

const isFresh = (op: PendingLendingOperation, now: number): boolean =>
    now - op.createdAt < PENDING_TTL_MS;

function setPending(next: readonly PendingLendingOperation[]): void {
    const now = Date.now();
    pending = next.filter((op) => isFresh(op, now));
    // Re-run when the oldest entry expires so its row disappears on time.
    clearTimeout(expiryTimer);
    if (pending.length) {
        const oldest = Math.min(...pending.map((op) => op.createdAt));
        expiryTimer = setTimeout(
            () => setPending(pending),
            oldest + PENDING_TTL_MS - now + 50
        );
    }
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

const getSnapshot = (): readonly PendingLendingOperation[] => pending;

export function addPendingLendingOperation(
    hash: string,
    address: string,
    raw: PendingLendingRaw
): void {
    if (!hash || !address) return;
    const key = hash.toLowerCase();
    const now = Date.now();
    const op: PendingLendingOperation = {
        hash: key,
        address: address.toLowerCase(),
        createdAt: now,
        status: "pending",
        raw: {
            ...raw,
            id_event: `pending-${key}`,
            hash,
            user: address.toLowerCase(),
            createdAt: new Date(now).toISOString(),
        },
    };
    setPending([op, ...pending.filter((item) => item.hash !== key)]);
}

/**
 * Mined: a successful transaction stays "pending" until the indexer lists
 * it; a reverted one becomes "failed" (the indexer never lists it, so the
 * row stays until it expires).
 */
export function settlePendingLendingOperation(
    hash: string,
    receipt: unknown
): void {
    const key = hash.toLowerCase();
    const status =
        receipt && typeof receipt === "object" && "status" in receipt
            ? receipt.status
            : undefined;
    if (status !== "reverted") return;
    if (!pending.some((op) => op.hash === key && op.status !== "failed"))
        return;
    setPending(
        pending.map((op) =>
            op.hash === key ? { ...op, status: "failed" } : op
        )
    );
}

/**
 * For the catch of a lending action. The backend throws when a transaction
 * reverted, but also when the RPC fails while the transaction is still
 * fine, so the outcome is read from the chain. Without a receipt the row
 * stays pending.
 */
export async function settlePendingLendingAfterError(
    hash: string
): Promise<void> {
    if (!hash) return;
    try {
        settlePendingLendingOperation(
            hash,
            await getTransactionReceipt(config, {
                hash: hash as `0x${string}`,
            })
        );
    } catch (error) {
        console.error("settlePendingLendingAfterError:", error);
    }
}

/** Drop entries the API now returns. */
export function removePendingLendingOperations(
    hashes: readonly string[]
): void {
    const keys = new Set(hashes.map((hash) => hash.toLowerCase()));
    if (!pending.some((op) => keys.has(op.hash))) return;
    setPending(pending.filter((op) => !keys.has(op.hash)));
}

/** Fresh pending lending operations sent by `address`, newest first. */
export function usePendingLendingOperations(
    address: string | undefined
): PendingLendingOperation[] {
    const all = useSyncExternalStore(subscribe, getSnapshot);
    // The store drops expired entries itself (see setPending).
    return useMemo(() => {
        if (!address) return [];
        const wallet = address.toLowerCase();
        return all.filter((op) => op.address === wallet);
    }, [all, address]);
}

/**
 * Tracks the lending transactions one action sends (an action can send
 * several, e.g. add collateral then borrow), so its catch can settle
 * whichever of them reverted.
 */
export function createPendingLendingTracker(address: string | undefined): {
    sent: (hash: string, raw: PendingLendingRaw) => void;
    failed: () => void;
} {
    const hashes: string[] = [];
    return {
        sent: (hash, raw) => {
            if (!address || !hash) return;
            hashes.push(hash);
            addPendingLendingOperation(hash, address, raw);
        },
        failed: () => {
            hashes.forEach(
                (hash) => void settlePendingLendingAfterError(hash)
            );
        },
    };
}
