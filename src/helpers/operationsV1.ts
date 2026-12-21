// Pure helpers backing moc-v1's operations history — ported from the old
// dapp's src/helpers/helper.jsx (readJsonTable/TokenName*). moc-v1's legacy
// contracts have no MocQueue/caIndex, so they're served by the SAME backend
// endpoint the old dapp used (webapp/transactions/list/), not v3's
// caIndex-shaped v1/operations/list/ (confirmed: the latter 404s on the host
// moc-v1's .env points at — same host the old dapp used).
import settings from "../settings";
import type { TokenConfig } from "../types/hooks";

export interface RawOperationV1 {
    _id: string;
    createdAt?: string;
    event: string;
    tokenInvolved?: string;
    status?: string;
    confirmingPercent?: number;
    address?: string;
    otherAddress?: string;
    isPositive?: boolean;
    transactionHash?: string;
    RBTCAmount?: string | number;
    amount?: string | number;
    confirmationTime?: string;
    blockNumber?: number;
    rbtcCommission?: string | number;
    mocCommissionValue?: string | number;
    reservePrice?: string | number;
    gasFeeRBTC?: string | number;
    // event "ERROR" only: what the reverted call tried to do, decoded by the
    // indexer from its calldata (absent on rows indexed before that).
    revertedFunction?: string;
    revertReason?: string;
}

export interface RawOperationsListV1 {
    transactions: RawOperationV1[];
    total: number;
}

// Old dapp's TokenNameNewToOld — the legacy backend still expects its
// original token naming for the `token` filter query param.
export function tokenNameNewToOldV1(tokenName: string): string {
    switch (tokenName) {
        case "TP":
            return "STABLE";
        case "TC":
            return "RISKPRO";
        case "TG":
            return "MOC";
        case "all":
            return "all";
        default:
            throw new Error("Invalid token name");
    }
}

export type OperationKindV1 = "mint" | "redeem" | "transfer" | "failed";

export interface OperationSideV1 {
    // null: never happened (the receive side of a reverted operation).
    amount: bigint | null;
    token: TokenConfig;
    tokenId: string; // e.g. "CA_0", "TC_0", "TP_0" — matches existing icon-token-* CSS classes
}

export interface ParsedOperationV1 {
    key: string;
    kind: OperationKindV1;
    createdAtUnix: number;
    confirmationUnix: number | null;
    address: string;
    // Transfers only: true when the connected wallet received the tokens.
    incoming: boolean;
    txHash: string;
    blockNumber: number | string;
    fee: { amount: bigint; token: TokenConfig; tokenId: string } | null;
    reservePriceUSD: bigint;
    statusRaw: string;
    confirmingPercent: number;
    // Reverted txs: the reason the indexer got by replaying the call.
    revertReason: string | null;
    exchange: OperationSideV1;
    receive: OperationSideV1;
}

function toBigInt(value: string | number | undefined): bigint {
    if (value === undefined || value === null || value === "") return 0n;
    try {
        return BigInt(String(value).split(".")[0]);
    } catch {
        return 0n;
    }
}

// tokenInvolved (legacy naming, see the Transfer case) -> token side.
function tokenSideV1(
    tokenInvolved: string | undefined,
    amount: bigint | null
): OperationSideV1 | undefined {
    switch (tokenInvolved) {
        case "RISKPRO":
        case "TC":
            return { amount, token: settings.tokens.TC[0], tokenId: "TC_0" };
        case "STABLE":
        case "TP":
            return { amount, token: settings.tokens.TP[0], tokenId: "TP_0" };
        case "MOC":
        case "TG":
            return { amount, token: settings.tokens.TG[0], tokenId: "TG" };
        default:
            return undefined;
    }
}

function dateToUnix(value: string | undefined): number {
    if (!value) return 0;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : Math.floor(parsed / 1000);
}

// Dispatches a raw v1 transaction into a two-sided exchange/receive shape,
// mirroring v3's LastOperations tokenExchange but for moc-v1's much simpler
// event set. moc-v1 has no TX (BTCX/leverage) bucket in settings at all (see
// settings/projects/moc-v1/settings.json), so leverage-related legacy events
// (RiskProxMint/Redeem, SettlementDeleveraging, RedeemRequestAlter,
// BucketLiquidation) can't be rendered here — same as v3's own tokenExchange,
// unrecognized rows are dropped rather than rendered broken.
export function parseOperationV1(
    raw: RawOperationV1
): ParsedOperationV1 | undefined {
    const ca = settings.tokens.CA[0];
    const tc = settings.tokens.TC[0];
    const tp = settings.tokens.TP[0];

    const amount = toBigInt(raw.amount);
    const rbtcAmount = toBigInt(raw.RBTCAmount);

    let kind: OperationKindV1;
    let exchange: OperationSideV1;
    let receive: OperationSideV1;

    switch (raw.event) {
        case "RiskProMint":
            kind = "mint";
            exchange = { amount: rbtcAmount, token: ca, tokenId: "CA_0" };
            receive = { amount, token: tc, tokenId: "TC_0" };
            break;
        case "RiskProRedeem":
            kind = "redeem";
            exchange = { amount, token: tc, tokenId: "TC_0" };
            receive = { amount: rbtcAmount, token: ca, tokenId: "CA_0" };
            break;
        case "StableTokenMint":
            kind = "mint";
            exchange = { amount: rbtcAmount, token: ca, tokenId: "CA_0" };
            receive = { amount, token: tp, tokenId: "TP_0" };
            break;
        case "StableTokenRedeem":
        case "FreeStableTokenRedeem":
            kind = "redeem";
            exchange = { amount, token: tp, tokenId: "TP_0" };
            receive = { amount: rbtcAmount, token: ca, tokenId: "CA_0" };
            break;
        case "Transfer": {
            kind = "transfer";
            // raw.tokenInvolved comes straight off the legacy backend, which
            // mixes naming: RISKPRO/STABLE for BPRO/DOC but "TG" for MOC
            // (verified against the live API) — accept both old and new
            // names, like the old dapp's TokenNameOldToNew.
            let transferSide: OperationSideV1;
            switch (raw.tokenInvolved) {
                case "RISKPRO":
                case "TC":
                    transferSide = { amount, token: tc, tokenId: "TC_0" };
                    break;
                case "MOC":
                case "TG":
                    transferSide = {
                        amount,
                        token: settings.tokens.TG[0],
                        tokenId: "TG",
                    };
                    break;
                default:
                    transferSide = { amount, token: tp, tokenId: "TP_0" };
            }
            exchange = transferSide;
            receive = transferSide;
            break;
        }
        // The legacy backend logs reverted/failed txs with event:"ERROR" and
        // every other field null (no tokenInvolved/amount to build a real
        // exchange/receive side from). It still counts toward the API's
        // `total`/pagination though, so this must render a row — dropping it
        // (like the true default case below) would desync the visible row
        // count from the pagination total.
        //
        // Newer indexer rows also carry what the call tried to do
        // (revertedFunction + tokenInvolved + the amount sent): render those
        // as the attempted operation, with "--" for what was never received.
        case "ERROR": {
            const fn = raw.revertedFunction ?? "";
            const sent = (value: string | number | undefined) =>
                value === undefined || value === null || value === ""
                    ? null
                    : toBigInt(value);
            const tokenSent = tokenSideV1(raw.tokenInvolved, sent(raw.amount));
            const tokenNone = tokenSideV1(raw.tokenInvolved, null);
            if (fn.startsWith("mint") && tokenNone) {
                kind = "mint";
                exchange = {
                    amount: sent(raw.RBTCAmount),
                    token: ca,
                    tokenId: "CA_0",
                };
                receive = tokenNone;
            } else if (fn.startsWith("redeem") && tokenSent) {
                kind = "redeem";
                exchange = tokenSent;
                receive = { amount: null, token: ca, tokenId: "CA_0" };
            } else if (fn === "transfer" && tokenSent) {
                kind = "transfer";
                exchange = tokenSent;
                receive = tokenSent;
            } else {
                kind = "failed";
                exchange = { amount: 0n, token: ca, tokenId: "CA_0" };
                receive = { amount: 0n, token: ca, tokenId: "CA_0" };
            }
            break;
        }
        default:
            return undefined;
    }

    const mocCommission = toBigInt(raw.mocCommissionValue);
    const rbtcCommission = toBigInt(raw.rbtcCommission);
    const fee =
        mocCommission > 0n
            ? {
                  amount: mocCommission,
                  token: settings.tokens.TG[0],
                  tokenId: "TG",
              }
            : rbtcCommission > 0n
              ? { amount: rbtcCommission, token: ca, tokenId: "CA_0" }
              : null;

    return {
        key: raw._id,
        kind,
        createdAtUnix: dateToUnix(raw.createdAt),
        confirmationUnix: raw.confirmationTime
            ? dateToUnix(raw.confirmationTime)
            : null,
        // `address` is always the queried (connected) wallet; for transfers
        // the counterparty — sender when incoming, recipient when outgoing —
        // is in `otherAddress`.
        address: (kind === "transfer" ? raw.otherAddress : raw.address) || "",
        incoming: raw.isPositive === true,
        txHash: raw.transactionHash || "",
        blockNumber: raw.blockNumber ?? "--",
        fee,
        reservePriceUSD: toBigInt(raw.reservePrice),
        // event:"ERROR" rows always come back with status:null from the
        // legacy backend — force the "failed" label rather than falling
        // through to the "" -> statusQueued default below.
        statusRaw: raw.event === "ERROR" ? "error" : raw.status || "",
        revertReason: raw.revertReason || null,
        confirmingPercent: raw.confirmingPercent ?? 0,
        exchange,
        receive,
    };
}

// Revert reasons MoC v1 returns (MoC.sol require/revert strings) that have a
// friendlier translated message; anything else is shown as-is.
const REVERT_REASON_KEYS_V1: Record<string, string> = {
    "gas price is above the max allowed":
        "operations.revertReasonsV1.gasPriceAboveMax",
    "amount is not enough": "operations.revertReasonsV1.amountNotEnough",
    "Function cannot be called at protection mode.":
        "operations.revertReasonsV1.protectionMode",
    "Function cannot be called at this state.":
        "operations.revertReasonsV1.invalidState",
    "ERC20: transfer amount exceeds balance":
        "operations.revertReasonsV1.notEnoughBalance",
    contract_is_paused: "operations.revertReasonsV1.contractPaused",
};

export function revertReasonKeyV1(
    reason: string,
    kind: OperationKindV1
): string | undefined {
    const text = reason.trim();
    // Generic math error: it only means "not enough balance" on a transfer
    // (how the older DOC/BPro tokens reject it).
    if (kind === "transfer" && text === "SafeMath: subtraction overflow") {
        return "operations.revertReasonsV1.notEnoughBalance";
    }
    return REVERT_REASON_KEYS_V1[text];
}

// Best-effort status mapping: the legacy backend doesn't expose the same
// block-confirmation-count model v3's LastOperations uses (see its
// getStatus) — it returns a coarse status string plus a confirmingPercent
// instead. There's no live sample data available to enumerate every raw
// status value, so this treats "confirmed" (or 100% progress) as done,
// partial progress as confirming, obvious failure markers as failed, and
// falls back to queued.
export function statusLabelKeyV1(statusRaw: string, percent: number): string {
    const s = statusRaw.toLowerCase();
    if (s.includes("fail") || s.includes("error") || s.includes("revert")) {
        return "operations.actions.statusFailed";
    }
    if (s === "confirmed" || percent >= 100) {
        return "operations.actions.statusConfirmed";
    }
    if (percent > 0 || s.includes("confirm")) {
        return "operations.actions.statusConfirming";
    }
    return "operations.actions.statusQueued";
}

export function statusIconV1(labelKey: string): string {
    switch (labelKey) {
        case "operations.actions.statusQueued":
            return "QUEUED";
        case "operations.actions.statusConfirming":
            return "CONFIRMING";
        case "operations.actions.statusConfirmed":
            return "CONFIRMED";
        case "operations.actions.statusFailed":
            return "FAILED";
        default:
            return "QUEUING";
    }
}

export function truncateAddressV1(value: string, length = 6): string {
    if (!value) return "";
    if (value.length <= length * 2 + 2) return value;

    return `${value.substring(0, length + 2)}…${value.substring(value.length - length)}`;
}

// Matches v3's LastOperations getAsset — same icon-token-* CSS classes are
// already used across moc-v1 (ExchangeV1, PortfolioV1, etc.) for these
// exact CA_0/TC_0/TP_0 identifiers.
export function getAssetV1(tokenId: string): { iconClass: string } {
    const match = tokenId.match(/^(CA|TC|TP)_(\d+)$/);
    if (match) {
        const [, prefix, index] = match;
        return { iconClass: `icon-token-${prefix.toLowerCase()}_${index}` };
    }

    return { iconClass: "icon-token-MOC" };
}

// PrecisionNumbers always truncates (never rounds) so balances never look
// bigger than they really are — fine for live balances, but it makes a
// historical operation amount that's a hair under a round number (e.g.
// 1.9997 DOC) look odd/imprecise in this read-only list. Round the raw
// bigint to the token's own visibleDecimals first so the (still-truncating)
// display renders the already-rounded value cleanly, e.g. "2.00 DOC".
export function roundToVisibleDecimalsV1(
    amount: bigint,
    tokenDecimals: number,
    visibleDecimals: number
): bigint {
    if (visibleDecimals >= tokenDecimals) return amount;

    const scale = 10n ** BigInt(tokenDecimals - visibleDecimals);
    const half = scale / 2n;

    return amount >= 0n
        ? ((amount + half) / scale) * scale
        : ((amount - half) / scale) * scale;
}
