export const BPRO_SCENARIOS = ["pessimistic", "neutral", "optimistic"] as const;
export type BproScenario = (typeof BPRO_SCENARIOS)[number];
// EMA120 scenario parameters from the BPRO model brief (December 23, 2026).
// These are fixed assumptions, not live measurements or scenario probabilities.
export const BPRO_COOLING_FACTORS: Record<BproScenario, number> = {
    pessimistic: 0.661,
    neutral: 0.831,
    optimistic: 1,
};

export const BPRO_CURRENCIES = ["btc", "usd"] as const;
export type BproCurrency = (typeof BPRO_CURRENCIES)[number];
export type Forecast = {
    date: string;
    prices: Record<BproCurrency, Record<BproScenario, number | null>>;
    currentUsd: number | null;
    coverage: number | null;
    leverage: number | null;
    costBtc: number | null;
    model: {
        currentBtc: number | null;
        btcClose: number | null;
        emaCurrent: number | null;
        emaPrevious: number | null;
        historicalGrowth: number | null;
        annualFee: number | null;
        annualRate: number | null;
        rateCost: number | null;
        feeCost: number | null;
    };
    returns: Record<BproCurrency, Record<BproScenario, number | null>>;
};

function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid BPRO forecast");
    }
    return value as Record<string, unknown>;
}

function returnValue(value: unknown): number | null {
    if (value == null) return null;
    if (
        typeof value !== "number" &&
        (typeof value !== "string" || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value))
    ) {
        throw new Error("Invalid BPRO return");
    }
    const result = Number(value);
    if (!Number.isFinite(result) || result < -1) throw new Error("Invalid BPRO return");
    return result;
}

export function parseBproForecast(raw: unknown): Forecast {
    const data = record(raw);
    const legacy = "configuration" in data;
    const date = legacy ? record(data.inputs).market_data_date : data.market_data_date;
    if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date
    ) {
        throw new Error("Invalid BPRO snapshot date");
    }
    const returns: Forecast["returns"] = {
        usd: { pessimistic: null, neutral: null, optimistic: null },
        btc: { pessimistic: null, neutral: null, optimistic: null },
    };
    const prices: Forecast["prices"] = {
        usd: { pessimistic: null, neutral: null, optimistic: null },
        btc: { pessimistic: null, neutral: null, optimistic: null },
    };
    const optionalNumber = (value: unknown): number | null => (value == null ? null : returnValue(value));
    if (legacy) {
        const config = record(data.configuration);
        if (config.ema_window_days !== 120 || config.forecast_years !== 4 || !Array.isArray(data.scenarios))
            throw new Error("Unexpected BPRO forecast configuration");
        const rows = data.scenarios.map(record);
        BPRO_SCENARIOS.forEach((scenario) => {
            const matches = rows.filter((row) => Number(row.cooling_factor) === BPRO_COOLING_FACTORS[scenario]);
            if (matches.length === 0) return;
            if (matches.length !== 1) throw new Error("Duplicate BPRO scenario");
            BPRO_CURRENCIES.forEach((currency) => {
                prices[currency][scenario] = optionalNumber(matches[0][`expected_bpro_price_${currency}`]);
                returns[currency][scenario] = returnValue(matches[0][`expected_bpro_return_${currency}_4y`]);
            });
        });
    } else {
        BPRO_SCENARIOS.forEach((scenario) => {
            BPRO_CURRENCIES.forEach((currency) => {
                prices[currency][scenario] = optionalNumber(data[`ema120_${scenario}_price_${currency}`]);
                returns[currency][scenario] = returnValue(data[`ema120_${scenario}_return_${currency}_4y`]);
            });
        });
    }
    return {
        date,
        returns,
        prices,
        currentUsd: optionalNumber(
            legacy
                ? record(data.common_results).current_bpro_technical_price_usd
                : data.current_bpro_technical_price_usd
        ),
        coverage: optionalNumber(legacy ? record(data.inputs).coverage : data.coverage),
        leverage: optionalNumber(legacy ? record(data.inputs).leverage : data.leverage),
        costBtc: optionalNumber(legacy ? undefined : data.total_cost_ratio_4y_btc),
        // Detailed snapshot fields are supplied by the current Warehouse response.
        // Older responses leave them unavailable rather than borrowing live inputs.
        model: {
            currentBtc: optionalNumber(legacy ? undefined : data.bpro_technical_price_btc),
            btcClose: optionalNumber(legacy ? undefined : data.btc_usd_close),
            emaCurrent: optionalNumber(legacy ? undefined : data.ema_120_current),
            emaPrevious: optionalNumber(legacy ? undefined : data.ema_120_four_years_ago),
            historicalGrowth: optionalNumber(legacy ? undefined : data.historical_btc_return_4y_ema_120),
            annualFee: optionalNumber(legacy ? undefined : data.moc_fee_annual),
            annualRate: optionalNumber(legacy ? undefined : data.effective_bpro_rate_annual),
            rateCost: optionalNumber(legacy ? undefined : data.rate_cost_ratio_4y_btc),
            feeCost: optionalNumber(legacy ? undefined : data.fee_cost_ratio_4y_btc),
        },
    };
}
