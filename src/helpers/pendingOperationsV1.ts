// Optimistic rows for moc-v1's operations list. The legacy indexer behind
// webapp/transactions/list/ only processes events a few blocks after they
// are mined, so a just-sent operation is missing from the list for a while.
// Exchange/Send register the transaction here as soon as the wallet returns
// its hash; ListOperationsV1 shows it until the API returns the same hash.
//
// Entries are synthesized RawOperationV1 objects, so the list renders them
// through the same parseOperationV1 path as real API rows.
import { getTransactionReceipt } from "@wagmi/core";
import { useMemo, useSyncExternalStore } from "react";

import type { ExchangeModeV1 } from "../components/Modals/ExchangeOptionsModalV1";
import { config } from "../wagmiConfig";
import type { RawOperationV1 } from "./operationsV1";

// Safety net for rows the API never returns under the same hash (e.g. a
// wallet speed-up replaced the transaction, or the indexer is down).
const PENDING_TTL_MS = 10 * 60 * 1000;

export interface PendingOperationV1 {
    hash: string; // lowercase
    address: string; // lowercase wallet that sent it
    createdAt: number; // ms
    raw: RawOperationV1;
}

let pending: readonly PendingOperationV1[] = [];
const listeners = new Set<() => void>();
let expiryTimer: ReturnType<typeof setTimeout> | undefined;

const isFresh = (op: PendingOperationV1, now: number): boolean =>
    now - op.createdAt < PENDING_TTL_MS;

function setPending(next: readonly PendingOperationV1[]): void {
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

const getSnapshot = (): readonly PendingOperationV1[] => pending;

export function addPendingOperationV1(
    hash: string,
    address: string,
    raw: Omit<
        RawOperationV1,
        "_id" | "transactionHash" | "address" | "createdAt"
    >
): void {
    if (!hash || !address) return;
    const key = hash.toLowerCase();
    const now = Date.now();
    const op: PendingOperationV1 = {
        hash: key,
        address: address.toLowerCase(),
        createdAt: now,
        raw: {
            ...raw,
            _id: `pending-${key}`,
            transactionHash: hash,
            address,
            createdAt: new Date(now).toISOString(),
        },
    };
    setPending([op, ...pending.filter((item) => item.hash !== key)]);
}

/** Mined: "Confirming" (the indexer is waiting for its confirmations) or "Failed". */
export function settlePendingOperationV1(hash: string, receipt: unknown): void {
    const key = hash.toLowerCase();
    if (!pending.some((op) => op.hash === key)) return;
    const status =
        receipt && typeof receipt === "object" && "status" in receipt
            ? receipt.status
            : undefined;
    const blockNumber =
        receipt && typeof receipt === "object" && "blockNumber" in receipt
            ? Number(receipt.blockNumber)
            : undefined;
    setPending(
        pending.map((op) =>
            op.hash !== key
                ? op
                : {
                      ...op,
                      raw: {
                          ...op.raw,
                          ...(status === "success"
                              ? { status: "confirming", confirmingPercent: 50 }
                              : revertedRawV1(op.raw)),
                          ...(blockNumber !== undefined &&
                          Number.isFinite(blockNumber)
                              ? { blockNumber }
                              : {}),
                      },
                  }
        )
    );
}

/**
 * For the catch of a sent tx. wagmi's waitForTransactionReceipt throws when
 * the tx reverted, but also when the RPC fails while the tx is still fine, so
 * the outcome is read from the chain. Without a receipt the row stays Queued.
 */
export async function settlePendingAfterErrorV1(hash: string): Promise<void> {
    if (!hash) return; // rejected in the wallet: never sent
    try {
        settlePendingOperationV1(
            hash,
            await getTransactionReceipt(config, {
                hash: hash as `0x${string}`,
            })
        );
    } catch (error) {
        console.error("settlePendingAfterErrorV1:", error);
    }
}

// Function each placeholder event stands for (what the dapp calls).
const REVERTED_FUNCTION: Record<string, string> = {
    RiskProMint: "mintBProVendors",
    StableTokenMint: "mintDocVendors",
    RiskProRedeem: "redeemBProVendors",
    FreeStableTokenRedeem: "redeemFreeDocVendors",
    Transfer: "transfer",
};

/**
 * The row the indexer saves for a reverted tx (event "ERROR" plus the decoded
 * call): keeps what the user sent, drops the estimated amount received and
 * the commissions, which were never charged.
 */
function revertedRawV1(raw: RawOperationV1): Partial<RawOperationV1> {
    const isMint = raw.event.endsWith("Mint");
    return {
        event: "ERROR",
        revertedFunction: REVERTED_FUNCTION[raw.event],
        status: "reverted",
        confirmingPercent: 0,
        amount: isMint ? undefined : raw.amount,
        RBTCAmount: isMint ? raw.RBTCAmount : undefined,
        mocCommissionValue: undefined,
        rbtcCommission: undefined,
    };
}

/** Drop entries the API now returns (or whose send failed before mining). */
export function removePendingOperationsV1(hashes: readonly string[]): void {
    const keys = new Set(hashes.map((hash) => hash.toLowerCase()));
    if (!pending.some((op) => keys.has(op.hash))) return;
    setPending(pending.filter((op) => !keys.has(op.hash)));
}

/** Fresh pending operations sent by `address`, newest first. */
export function usePendingOperationsV1(
    address: string | undefined
): PendingOperationV1[] {
    const all = useSyncExternalStore(subscribe, getSnapshot);
    // The store drops expired entries itself (see setPending).
    return useMemo(() => {
        if (!address) return [];
        const wallet = address.toLowerCase();
        return all.filter((op) => op.address === wallet);
    }, [all, address]);
}

// ---- Builders: what each moc-v1 operation looks like in the legacy API ----

const EXCHANGE_EVENT: Record<ExchangeModeV1, string> = {
    mintBPro: "RiskProMint",
    mintDoc: "StableTokenMint",
    redeemBPro: "RiskProRedeem",
    redeemDoc: "FreeStableTokenRedeem",
};

/**
 * Mint: RBTCAmount is what the user pays, amount what they receive.
 * Redeem: amount is the BPro/DOC redeemed, RBTCAmount the RBTC received.
 * Amounts are the confirm-modal estimates; the API row replaces them.
 */
export function pendingExchangeRawV1(data: {
    mode: ExchangeModeV1;
    amount: bigint;
    receiveAmount: bigint;
    feeAmount: bigint;
    feeToken: string;
}): Omit<RawOperationV1, "_id" | "transactionHash" | "address" | "createdAt"> {
    const isMint = data.mode === "mintBPro" || data.mode === "mintDoc";
    return {
        event: EXCHANGE_EVENT[data.mode],
        tokenInvolved:
            data.mode === "mintBPro" || data.mode === "redeemBPro"
                ? "RISKPRO"
                : "STABLE",
        status: "",
        confirmingPercent: 0,
        amount: (isMint ? data.receiveAmount : data.amount).toString(),
        RBTCAmount: (isMint ? data.amount : data.receiveAmount).toString(),
        ...(data.feeToken === "TG"
            ? { mocCommissionValue: data.feeAmount.toString() }
            : { rbtcCommission: data.feeAmount.toString() }),
    };
}

// Legacy tokenInvolved naming (see parseOperationV1's Transfer case).
const TRANSFER_TOKEN: Record<string, string> = {
    TC_0: "RISKPRO",
    TP_0: "STABLE",
    TG: "MOC",
};

/**
 * Outgoing BPro/DOC/MOC transfer. Returns undefined for RBTC sends: the
 * legacy API does not list them, so a pending row would never be replaced.
 */
export function pendingTransferRawV1(data: {
    token: string;
    amount: bigint;
    destination: string;
}):
    | Omit<RawOperationV1, "_id" | "transactionHash" | "address" | "createdAt">
    | undefined {
    const tokenInvolved = TRANSFER_TOKEN[data.token];
    if (!tokenInvolved) return undefined;
    return {
        event: "Transfer",
        status: "",
        confirmingPercent: 0,
        tokenInvolved,
        amount: data.amount.toString(),
        otherAddress: data.destination,
        isPositive: false,
    };
}

/** The ListOperationsV1 `token` filter value a pending operation belongs to. */
export function pendingOperationTokenV1(raw: RawOperationV1): string {
    if (raw.tokenInvolved === "RISKPRO") return "TC";
    if (raw.tokenInvolved === "MOC") return "TG";
    return "TP";
}
