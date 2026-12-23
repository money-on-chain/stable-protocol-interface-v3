// MoC v1 has a fixed RBTC/BPRO/DOC/MOC portfolio and a single DOC/RBTC vault.
import type { UserBalanceV1Result } from "../types/hooks-v1";
import type {
    ContractStatusLending,
    UseBaseCoinBalanceResult,
    UserLendingStatus,
    UserOmocBalance,
    UserVesting,
} from "../types/status";
import { mulPrecision, WAD } from "./precision.ts";
import type { DisplayPricesV1 } from "./pricesV1";

export type PortfolioTickerV1 = "RBTC" | "BPRO" | "DOC" | "MOC";

export type PortfolioPositionKind =
    | "collateral"
    | "lending"
    | "staking"
    | "pendingWithdrawal"
    | "vestingStaking"
    | "vestingWithdrawal";

export type PortfolioPosition = {
    kind: PortfolioPositionKind;
    amount: bigint | undefined;
};

export type PortfolioPositionsV1 = Record<
    PortfolioTickerV1,
    { positions: PortfolioPosition[]; debt: bigint | undefined }
>;

export type PortfolioRowV1 = {
    key: string;
    tokenTicker: PortfolioTickerV1;
    tokenName: string;
    price: bigint;
    priceAvailable: boolean;
    walletBalance: bigint | undefined;
    protocolBalance: bigint | undefined;
    positions: PortfolioPosition[];
    debt: bigint | undefined;
    netBalance: bigint | undefined;
    netValueUSD: bigint | undefined;
    visiblePriceDecimals: number;
    visibleBalanceDecimals: number;
};

export function getActivePortfolioPositions(row: PortfolioRowV1): PortfolioPosition[] {
    return row.positions.filter(({ amount }) => amount !== undefined && amount > 0n);
}

export function hasPortfolioRowDetails(row: PortfolioRowV1): boolean {
    return getActivePortfolioPositions(row).length > 1 || (row.debt !== undefined && row.debt > 0n);
}

type PortfolioPositionSources = {
    lendingEnabled: boolean;
    lending?: UserLendingStatus;
    lendingStatus?: ContractStatusLending;
    staking?: UserOmocBalance;
    vestingEnabled: boolean;
    vesting?: UserVesting;
};

function balanceFromUnits(units: bigint | undefined, unitPrice: bigint | undefined): bigint | undefined {
    if (typeof units !== "bigint") return undefined;
    if (units === 0n) return 0n;
    return typeof unitPrice === "bigint" && unitPrice > 0n ? mulPrecision(units, unitPrice) : undefined;
}

// Count balances held by staking and delay contracts separately, never the
// voting-locked subset of a stake or individual withdrawals on top of it.
export function getPortfolioPositionsV1({
    lendingEnabled,
    lending,
    lendingStatus,
    staking,
    vestingEnabled,
    vesting,
}: PortfolioPositionSources): PortfolioPositionsV1 {
    const pool = lendingStatus?.lendingmanager?.pools?.[0];
    const deposit = lending?.[0];
    const vault = deposit?.[0];
    const mocPositions: PortfolioPosition[] = [
        { kind: "staking", amount: staking?.stakingmachine?.getBalance },
        { kind: "pendingWithdrawal", amount: staking?.delaymachine?.getBalance },
    ];

    if (vestingEnabled) {
        mocPositions.push(
            { kind: "vestingStaking", amount: vesting?.vestingmachine?.staking?.balance },
            { kind: "vestingWithdrawal", amount: vesting?.vestingmachine?.delay?.getBalance }
        );
    }

    return {
        RBTC: {
            positions: lendingEnabled ? [{ kind: "collateral", amount: vault?.getUserVaultACBalance }] : [],
            debt: 0n,
        },
        BPRO: { positions: [], debt: 0n },
        DOC: {
            positions: lendingEnabled
                ? [
                      {
                          kind: "lending",
                          amount: balanceFromUnits(deposit?.getUserDepositBalance, pool?.getPriceDepositUnit),
                      },
                  ]
                : [],
            debt: lendingEnabled ? balanceFromUnits(vault?.getUserVaultCreditBalance, pool?.getPriceCreditUnit) : 0n,
        },
        MOC: { positions: mocPositions, debt: 0n },
    };
}

function sumKnownAmounts(amounts: (bigint | undefined)[]): bigint | undefined {
    let total = 0n;
    for (const amount of amounts) {
        if (typeof amount !== "bigint") return undefined;
        total += amount;
    }
    return total;
}

export function getPortfolioValueUsd(amount: bigint | undefined, price: bigint): bigint | undefined {
    if (typeof amount !== "bigint") return undefined;
    if (amount === 0n) return 0n;
    return price > 0n ? mulPrecision(amount, price) : undefined;
}

export function getPortfolioRowsV1(
    prices: DisplayPricesV1,
    userBalance: UserBalanceV1Result,
    userBaseCoinBalance: UseBaseCoinBalanceResult,
    protocol: PortfolioPositionsV1
): PortfolioRowV1[] {
    const balances = userBalance.data;
    const tokens = [
        {
            key: "COINBASE",
            tokenTicker: "RBTC",
            tokenName: "Smart Bitcoin",
            price: prices.btcUsd,
            walletBalance: userBaseCoinBalance.balance,
            visiblePriceDecimals: 2,
            visibleBalanceDecimals: 8,
        },
        {
            key: "TC",
            tokenTicker: "BPRO",
            tokenName: "BPro",
            price: prices.bproUsd,
            walletBalance: balances?.BPro?.balance,
            visiblePriceDecimals: 2,
            visibleBalanceDecimals: 8,
        },
        {
            key: "TP",
            tokenTicker: "DOC",
            tokenName: "Dollar on Chain",
            price: WAD,
            walletBalance: balances?.DOC?.balance,
            visiblePriceDecimals: 2,
            visibleBalanceDecimals: 2,
        },
        {
            key: "TG",
            tokenTicker: "MOC",
            tokenName: "MOC",
            price: prices.mocUsd,
            walletBalance: balances?.MOC?.balance,
            visiblePriceDecimals: 4,
            visibleBalanceDecimals: 2,
        },
    ] as const;

    return tokens.map((token) => {
        const { positions, debt } = protocol[token.tokenTicker];
        const protocolBalance = sumKnownAmounts(positions.map(({ amount }) => amount));
        const netBalance = sumKnownAmounts([
            token.walletBalance,
            protocolBalance,
            debt === undefined ? undefined : -debt,
        ]);

        return {
            ...token,
            priceAvailable: token.price > 0n,
            positions,
            protocolBalance,
            debt,
            netBalance,
            netValueUSD: getPortfolioValueUsd(netBalance, token.price),
        };
    });
}

// Do not present a partial sum as a complete net worth while balances or prices
// are unavailable. Negative net token balances are valid liabilities.
export function getPortfolioTotalUsdV1(rows: PortfolioRowV1[]): bigint | undefined {
    return sumKnownAmounts(rows.map(({ netValueUSD }) => netValueUSD));
}
