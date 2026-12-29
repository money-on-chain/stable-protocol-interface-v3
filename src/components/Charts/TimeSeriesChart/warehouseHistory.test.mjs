import assert from "node:assert/strict";
import { test } from "node:test";

import { parseWarehouseHistory } from "./warehouseHistory.ts";

const row = (date, btc = "1", usd = "100") => ({
    market_data_date: date,
    bpro_technical_price_btc: btc,
    current_bpro_technical_price_usd: usd,
    ema120_neutral_price_btc: "1.5",
    ema120_neutral_price_usd: "200",
});

for (const currency of ["btc", "usd"]) {
    test(`${currency}: compares the same four-year period independently of earlier history`, () => {
        const beginning = {
            ...row("2022-12-18", "1.2", "120"),
            [`ema120_neutral_price_${currency}`]:
                currency === "btc" ? "1.32" : "132",
        };
        const ending = {
            ...row("2026-12-18", "1.38", "138"),
            [`ema120_neutral_price_${currency}`]:
                currency === "btc" ? "1.449" : "144.9",
        };
        const history = [beginning, ending];
        const comparison = parseWarehouseHistory(history, "neutral", currency);
        assert.ok(Math.abs(comparison.predicted[1].value - 10) < 1e-10);
        assert.ok(Math.abs(comparison.observed[1].value - 15) < 1e-10);
        assert.deepEqual(
            parseWarehouseHistory(
                [row("2021-01-01"), ...history],
                "neutral",
                currency
            ).observed.at(-1),
            comparison.observed.at(-1)
        );
        assert.deepEqual(
            parseWarehouseHistory(
                [row("2021-01-01"), ...history],
                "neutral",
                currency
            ).predicted.at(-1),
            comparison.predicted.at(-1)
        );
        assert.deepEqual(
            parseWarehouseHistory(history, "optimistic", currency).observed,
            comparison.observed
        );
        assert.equal(
            parseWarehouseHistory(history, "optimistic", currency).predicted[1]
                .value,
            null
        );
    });
}

test("missing anniversaries and invalid predictions remain gaps", () => {
    const history = [row("2022-01-01"), row("2026-01-02"), row("2026-01-01")];
    const comparison = parseWarehouseHistory(history, "neutral");
    assert.equal(comparison.observed.at(-1).value, null);
    assert.equal(comparison.predicted.at(-1).value, null);
    history[0].ema120_neutral_price_btc = "NaN";
    assert.equal(
        parseWarehouseHistory(history, "neutral").predicted[1].value,
        null
    );
    assert.equal(
        parseWarehouseHistory(history, "neutral").observed[1].value,
        0
    );
});

test("invalid dates, prices and duplicate observations do not change a period", () => {
    const comparison = parseWarehouseHistory(
        [
            null,
            {},
            row("2026-02-30"),
            row("2022-01-01", "0"),
            row("2022-01-01"),
            row("2022-01-01", "99"),
            row("2026-01-01", "2"),
        ],
        "neutral"
    );
    assert.equal(comparison.observed.at(-1).value, 100);
    assert.equal(comparison.predicted.at(-1).value, 50);
});

test("unusable data and invalid selectors still fail explicitly", () => {
    assert.throws(() =>
        parseWarehouseHistory(
            [row("2026-01-01", "0"), row("2026-01-02", "0")],
            "neutral"
        )
    );
    assert.throws(() =>
        parseWarehouseHistory(
            [row("2026-01-01"), row("2026-01-02")],
            "bad-scenario"
        )
    );
    assert.throws(() =>
        parseWarehouseHistory(
            [row("2026-01-01"), row("2026-01-02")],
            "neutral",
            "EUR"
        )
    );
});
