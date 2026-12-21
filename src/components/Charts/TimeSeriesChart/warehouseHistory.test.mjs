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

test("bad rows are skipped, valid duplicates do not replace the first valid observation", () => {
    const data = [
        null,
        {},
        row("invalid"),
        row("2026-02-30"),
        row("2026-01-01", null),
        row("2026-01-01", "0"),
        row("2026-01-01", "1"),
        row("2026-01-01", "99"),
        row("2026-01-02", "2"),
    ];
    const { observed, predicted } = parseWarehouseHistory(
        data,
        "neutral",
        "btc"
    );
    assert.deepEqual(
        observed.map((point) => point.value),
        [0, 100]
    );
    assert.deepEqual(
        predicted.map((point) => point.value),
        [50, 50]
    );
    assert.deepEqual(
        observed.map((point) => point.time),
        predicted.map((point) => point.time)
    );
});

test("a bad prediction produces a gap without deleting its observation", () => {
    const data = [
        row("2026-01-01"),
        { ...row("2026-01-02"), ema120_neutral_price_btc: "NaN" },
        row("2026-01-03"),
    ];
    const result = parseWarehouseHistory(data, "neutral", "btc");
    assert.equal(result.observed.length, 3);
    assert.equal(result.predicted[1].value, null);
});

test("currency changes use different prices but share a baseline between both curves", () => {
    const data = [
        row("2026-01-02", "1.2", "120"),
        row("2026-01-01", "1", "100"),
    ];
    assert.equal(
        parseWarehouseHistory(data, "neutral", "btc").predicted[0].value,
        50
    );
    assert.equal(
        parseWarehouseHistory(data, "neutral", "usd").predicted[0].value,
        100
    );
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
