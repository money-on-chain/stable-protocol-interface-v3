import assert from "node:assert/strict";
import { test } from "node:test";

import { getActivePortfolioPositions, getPortfolioPositionsV1, getPortfolioRowsV1, getPortfolioTotalUsdV1 } from "./portfolioV1.ts";
import { WAD } from "./precision.ts";

const units = (value) => BigInt(value) * WAD;
const prices = { btcUsd: units(45000), bproUsd: units(50000), mocUsd: WAD / 25n };
const wallet = {
    data: {
        BPro: { balance: 0n },
        DOC: { balance: units(500) },
        MOC: { balance: units(2000) },
    },
};
const bitcoin = { balance: WAD / 10n };
const sources = {
    lendingEnabled: true,
    lending: {
        0: {
            getUserDepositBalance: units(200),
            0: {
                getUserVaultACBalance: WAD / 10n,
                getUserVaultCreditBalance: units(300),
            },
        },
    },
    lendingStatus: {
        lendingmanager: {
            pools: [
                {
                    getPriceDepositUnit: (WAD * 3n) / 2n,
                    getPriceCreditUnit: WAD * 2n,
                },
            ],
        },
    },
    staking: {
        stakingmachine: { getBalance: units(7000), getLockedBalance: units(1000) },
        delaymachine: { getBalance: units(1000) },
    },
    vestingEnabled: false,
};

function rowsFor(overrides = {}, walletOverride = wallet, priceOverride = prices) {
    return getPortfolioRowsV1(
        priceOverride,
        walletOverride,
        bitcoin,
        getPortfolioPositionsV1({ ...sources, ...overrides })
    );
}

test("consolidates the wallet, lending interest, collateral, staking and debt", () => {
    const [rbtc, bpro, doc, moc] = rowsFor();
    assert.equal(rbtc.protocolBalance, WAD / 10n);
    assert.equal(rbtc.netBalance, WAD / 5n);
    assert.equal(bpro.protocolBalance, 0n);
    assert.equal(doc.protocolBalance, units(300));
    assert.equal(doc.debt, units(600));
    assert.equal(doc.netBalance, units(200));
    assert.equal(moc.protocolBalance, units(8000));
    assert.equal(moc.netBalance, units(10000));
    assert.equal(getPortfolioTotalUsdV1([rbtc, bpro, doc, moc]), units(9600));
});

test("retains a negative token net balance as a liability", () => {
    const changedWallet = { data: { ...wallet.data, DOC: { balance: 0n } } };
    const rows = rowsFor({}, changedWallet);
    assert.equal(rows[2].netBalance, -units(300));
    assert.equal(rows[2].netValueUSD, -units(300));
    assert.equal(getPortfolioTotalUsdV1(rows), units(9100));
});

test("selects only positive, known protocol positions for the details lens", () => {
    const [rbtc, bpro, doc, moc] = rowsFor();
    assert.equal(getActivePortfolioPositions(rbtc).length, 1);
    assert.equal(getActivePortfolioPositions(bpro).length, 0);
    assert.equal(getActivePortfolioPositions(doc).length, 1);
    assert.equal(getActivePortfolioPositions(moc).length, 2);
    assert.equal(getActivePortfolioPositions({ ...moc, positions: [
        { kind: "staking", amount: 0n },
        { kind: "pendingWithdrawal", amount: undefined },
    ] }).length, 0);
});

test("includes both wallet and linked vesting stake and pending withdrawals without counting locked stake twice", () => {
    const rows = rowsFor({
        vestingEnabled: true,
        vesting: {
            vestingmachine: {
                staking: { balance: units(200), getBalance: units(200) },
                delay: { getBalance: units(100) },
            },
        },
    });
    assert.equal(rows[3].positions.length, 4);
    assert.equal(rows[3].protocolBalance, units(8300));
    assert.equal(rows[3].netBalance, units(10300));
});

test("does not report a complete net worth with unread lending, staking or price data", () => {
    assert.equal(getPortfolioTotalUsdV1(rowsFor({ lending: undefined })), undefined);
    assert.equal(getPortfolioTotalUsdV1(rowsFor({ staking: undefined })), undefined);
    assert.equal(getPortfolioTotalUsdV1(rowsFor({ lendingStatus: undefined })), undefined);
    assert.equal(getPortfolioTotalUsdV1(rowsFor({}, wallet, { ...prices, btcUsd: 0n })), undefined);
});

test("supports deployments without lending and does not require prices for zero positions", () => {
    const rows = rowsFor({ lendingEnabled: false, lending: undefined, lendingStatus: undefined }, wallet, {
        ...prices,
        bproUsd: 0n,
    });
    assert.equal(rows[0].protocolBalance, 0n);
    assert.equal(rows[1].netValueUSD, 0n);
    assert.equal(rows[2].protocolBalance, 0n);
    assert.equal(rows[2].debt, 0n);
    assert.equal(getPortfolioTotalUsdV1(rows), units(5400));
});

test("does not require a unit price for a zero deposit or debt", () => {
    const rows = rowsFor({
        lendingStatus: undefined,
        lending: { 0: { getUserDepositBalance: 0n, 0: { getUserVaultACBalance: 0n, getUserVaultCreditBalance: 0n } } },
    });
    assert.equal(rows[2].protocolBalance, 0n);
    assert.equal(rows[2].debt, 0n);
});
