import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { useEffect, useMemo } from "react";
import { formatUnits } from "viem";

import type {
    LendingOperation,
    LendingOperationCategory,
    LendingOperationStatus,
    LendingOperationType,
    OperationAssetMovement,
} from "../components/LendingBorrowing/OperationsTable";
import { getLendingBorrowingTokenMetadata } from "../components/LendingBorrowing/tokenMetadata";
import {
    isQueuedRow,
    type RawLendingUserOperation,
    rowExtra,
    rowStatus,
} from "../helpers/lendingOperationRows";
import {
    removePendingLendingOperations,
    usePendingLendingOperations,
} from "../helpers/pendingLendingOperations";
import type { DContracts } from "../types/hooks";

type RawLendingUserOperationsResponse = {
    rows: RawLendingUserOperation[];
};

const EVENT_MAPPING: Record<string, { category: LendingOperationCategory; type: LendingOperationType }> = {
    Deposit: { category: "lending", type: "deposit" },
    Withdraw: { category: "lending", type: "withdraw" },
    AddACtoVault: { category: "borrowing", type: "deposit-collateral" },
    RemoveACfromVault: { category: "borrowing", type: "withdraw-collateral" },
    Borrow: { category: "borrowing", type: "borrow" },
    Repay: { category: "borrowing", type: "repay" },
    RepayWithAC: { category: "borrowing", type: "repay-with-collateral" },
    Liquidate: { category: "borrowing", type: "liquidation" },
};

function fmtAmount(raw: string, decimals: number): string {
    const n = parseFloat(formatUnits(BigInt(raw), 18));
    return n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function extraString(extra: Record<string, unknown>, key: string): string | undefined {
    const value = extra[key];
    return typeof value === "string" ? value : undefined;
}

function buildMovements(
    eventName: string,
    extra: Record<string, unknown>,
    tpTicker: string,
    tpDecimals: number,
    collateralTicker: string | undefined,
    collateralDecimals: number,
): OperationAssetMovement[] | null {
    switch (eventName) {
        case "Deposit":
        case "Borrow": {
            const tpAmount = extraString(extra, "tpAmount");
            return tpAmount ? [{ amount: fmtAmount(tpAmount, tpDecimals), ticker: tpTicker, direction: "in" }] : null;
        }
        case "Withdraw":
        case "Repay": {
            const tpAmount = extraString(extra, "tpAmount");
            return tpAmount ? [{ amount: fmtAmount(tpAmount, tpDecimals), ticker: tpTicker, direction: "out" }] : null;
        }
        case "AddACtoVault": {
            const acAmount = extraString(extra, "acAmount");
            return acAmount && collateralTicker
                ? [{ amount: fmtAmount(acAmount, collateralDecimals), ticker: collateralTicker, direction: "in" }]
                : null;
        }
        case "RemoveACfromVault": {
            const acAmount = extraString(extra, "acAmount");
            return acAmount && collateralTicker
                ? [{ amount: fmtAmount(acAmount, collateralDecimals), ticker: collateralTicker, direction: "out" }]
                : null;
        }
        case "RepayWithAC": {
            // A just-sent repay only knows the estimated TP repaid, not the AC sold.
            const acSold = extraString(extra, "acSold");
            const tpAmount = extraString(extra, "tpAmount");
            const movements: OperationAssetMovement[] = [];
            if (acSold && collateralTicker)
                movements.push({ amount: fmtAmount(acSold, collateralDecimals), ticker: collateralTicker, direction: "out" });
            if (tpAmount) movements.push({ amount: fmtAmount(tpAmount, tpDecimals), ticker: tpTicker, direction: "out" });
            return movements.length ? movements : null;
        }
        case "Liquidate": {
            const acSwapped = extraString(extra, "acSwapped");
            const tpPaid = extraString(extra, "tpPaid");
            return acSwapped && tpPaid && collateralTicker
                ? [
                      { amount: fmtAmount(acSwapped, collateralDecimals), ticker: collateralTicker, direction: "out" },
                      { amount: fmtAmount(tpPaid, tpDecimals), ticker: tpTicker, direction: "out" },
                  ]
                : null;
        }
        default:
            return null;
    }
}

export interface LendingOperationsResult {
    isLoading: boolean;
    operations: LendingOperation[];
}

export function useLendingOperations(
    userAddress: string | undefined,
    contractsAddress: DContracts | null | undefined,
): LendingOperationsResult {
    const apiBase = import.meta.env.REACT_APP_ENVIRONMENT_API_OPERATIONS as string | undefined;

    // Just-sent operations the indexer has not returned yet (it processes
    // events a few blocks late) — see helpers/pendingLendingOperations.
    const pending = usePendingLendingOperations(userAddress);
    const hasLocalPending = pending.length > 0;

    const { data: rows, isLoading } = useQuery({
        queryKey: ["lendingUserOperations", userAddress],
        enabled: !!userAddress && !!apiBase,
        // Poll faster while a row is still waiting for the indexer or the queue.
        refetchInterval: (query) =>
            hasLocalPending || query.state.data?.some(isQueuedRow) ? 10_000 : 60_000,
        queryFn: async () => {
            const url = new URL(String(apiBase));
            url.pathname = "/api/v1/lending/user_operations/";
            url.searchParams.set("user", userAddress!);
            url.searchParams.set("limit", "1000");
            const response = await axios.get<RawLendingUserOperationsResponse>(url.toString(), { timeout: 10_000 });
            if (response.status !== 200) throw new Error("API error");
            return response.data.rows;
        },
    });

    const apiHashes = useMemo(
        () =>
            new Set(
                (rows ?? [])
                    .map((row) => row.hash?.toLowerCase())
                    .filter((hash): hash is string => !!hash)
            ),
        [rows]
    );
    const matchedHashes = pending
        .filter((op) => apiHashes.has(op.hash))
        .map((op) => op.hash)
        .join(",");
    useEffect(() => {
        // The API row has arrived: the placeholder is no longer needed.
        if (matchedHashes) removePendingLendingOperations(matchedHashes.split(","));
    }, [matchedHashes]);

    // tpToken/mocBucket come back as raw addresses; map them to the same
    // ticker metadata the rest of the lending & borrowing UI uses, keyed by
    // their position in the contracts bag (TP_<index> / CA_<index>).
    const tpTokenByAddress = useMemo(() => {
        const map = new Map<string, { ticker: string; decimals: number }>();
        (contractsAddress?.TP ?? []).forEach((tp, index) => {
            const meta = getLendingBorrowingTokenMetadata(`TP_${index}`);
            map.set(tp.address.toLowerCase(), { ticker: meta.ticker, decimals: meta.visibleDecimals });
        });
        return map;
    }, [contractsAddress]);

    const mocBucketByAddress = useMemo(() => {
        const map = new Map<string, { ticker: string; decimals: number }>();
        (contractsAddress?.Moc ?? []).forEach((moc, index) => {
            const meta = getLendingBorrowingTokenMetadata(`CA_${index}`);
            map.set(moc.address.toLowerCase(), { ticker: meta.ticker, decimals: meta.visibleDecimals });
        });
        return map;
    }, [contractsAddress]);

    const operations = useMemo((): LendingOperation[] => {
        const entries: { row: RawLendingUserOperation; status: LendingOperationStatus }[] = [
            ...pending
                .filter((op) => !apiHashes.has(op.hash))
                .map((op) => ({ row: op.raw, status: op.status })),
            ...(rows ?? []).map((row) => ({ row, status: rowStatus(row) })),
        ];

        const result: LendingOperation[] = [];
        for (const { row, status } of entries) {
            if (!row.id_event || !row.eventName || !row.hash || !row.tpToken) continue;
            const mapping = EVENT_MAPPING[row.eventName];
            const tp = tpTokenByAddress.get(row.tpToken.toLowerCase());
            if (!mapping || !tp) continue;

            const extra = rowExtra(row);
            const mocBucket = extraString(extra, "mocBucket");
            const ca = mocBucket ? mocBucketByAddress.get(mocBucket.toLowerCase()) : undefined;

            const movements = buildMovements(row.eventName, extra, tp.ticker, tp.decimals, ca?.ticker, ca?.decimals ?? 2);
            // A confirmed row always carries its amounts; a pending or failed
            // one may not know them yet (queued repay with collateral).
            if (!movements && status === "confirmed") continue;

            result.push({
                id: row.id_event,
                category: mapping.category,
                type: mapping.type,
                status,
                timestamp: String(row.createdAt ?? row.lastUpdatedAt ?? ""),
                tpTicker: tp.ticker,
                collateralTicker: ca?.ticker,
                movements: movements ?? [],
                transactionHash: row.hash,
            });
        }

        result.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        return result;
    }, [rows, pending, apiHashes, tpTokenByAddress, mocBucketByAddress]);

    return { isLoading, operations };
}
