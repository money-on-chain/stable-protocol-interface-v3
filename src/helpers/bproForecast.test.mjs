import assert from "node:assert/strict";
import { test } from "node:test";

import { parseBproForecast } from "./bproForecast.ts";
import { transformTransitionMs } from "./transitionDuration.ts";

const snapshot = () => {
    const data = { market_data_date: "2026-12-02" };
    for (const scenario of ["pessimistic", "neutral", "optimistic"]) {
        for (const currency of ["btc", "usd"]) {
            data[`ema120_${scenario}_return_${currency}_4y`] = "0.05";
            data[`ema120_${scenario}_price_${currency}`] = "1.2";
        }
    }
    return data;
};

test("a missing scenario field leaves other estimates available", () => {
    const data = snapshot();
    delete data.ema120_optimistic_return_usd_4y;
    const result = parseBproForecast(data);
    assert.equal(result.returns.usd.optimistic, null);
    assert.equal(result.returns.btc.optimistic, 0.05);
    assert.equal(result.returns.usd.neutral, 0.05);
    assert.equal(result.prices.usd.optimistic, 1.2);
});

test("null estimates remain unavailable without replacing them", () => {
    const data = snapshot();
    data.ema120_neutral_return_btc_4y = null;
    data.ema120_neutral_price_btc = null;
    const result = parseBproForecast(data);
    assert.equal(result.returns.btc.neutral, null);
    assert.equal(result.prices.btc.neutral, null);
});

test("bad snapshot dates and malformed numeric values are rejected", () => {
    assert.throws(() =>
        parseBproForecast({ ...snapshot(), market_data_date: "2026-02-30" })
    );
    assert.throws(() =>
        parseBproForecast({
            ...snapshot(),
            ema120_neutral_return_btc_4y: "NaN",
        })
    );
});

test("missing legacy scenarios do not hide the remaining scenarios", () => {
    const result = parseBproForecast({
        configuration: { ema_window_days: 120, forecast_years: 4 },
        inputs: { market_data_date: "2026-12-02" },
        common_results: {},
        scenarios: [
            { cooling_factor: 0.831, expected_bpro_return_btc_4y: "0.05" },
        ],
    });
    assert.equal(result.returns.btc.neutral, 0.05);
    assert.equal(result.returns.btc.pessimistic, null);
});

test("current cooling factors preserve all legacy scenarios, including zero returns and costs", () => {
    const result = parseBproForecast({
        configuration: { ema_window_days: 120, forecast_years: 4 },
        inputs: { market_data_date: "2026-12-23" },
        common_results: {},
        scenarios: [0.661, 0.831, 1].map((cooling_factor) => ({
            cooling_factor,
            expected_bpro_return_btc_4y: 0,
            expected_bpro_return_usd_4y: cooling_factor,
        })),
    });
    for (const [index, scenario] of [
        "pessimistic",
        "neutral",
        "optimistic",
    ].entries()) {
        assert.equal(result.returns.btc[scenario], 0);
        assert.equal(result.returns.usd[scenario], [0.661, 0.831, 1][index]);
    }
    assert.equal(
        parseBproForecast({ ...snapshot(), total_cost_ratio_4y_btc: 0 })
            .costBtc,
        0
    );
});

test("close fallback follows the transform duration, delay, and CSS list repetition", () => {
    assert.equal(
        transformTransitionMs("transform, opacity", "440ms, .3s", "20ms"),
        460
    );
    assert.equal(
        transformTransitionMs("opacity, transform", ".2s, .6s", "0s, .1s"),
        700
    );
    assert.equal(transformTransitionMs("none", "0s", "0s"), 0);
    assert.equal(transformTransitionMs("all", "0s", "0s"), 0);
});
