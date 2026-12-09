import { useQuery } from "@tanstack/react-query";

export const BPRO_SCENARIOS = ["pessimistic", "neutral", "optimistic"] as const;
export type BproScenario = (typeof BPRO_SCENARIOS)[number];

export const BPRO_CURRENCIES = ["btc", "usd"] as const;
export type BproCurrency = (typeof BPRO_CURRENCIES)[number];
export type Forecast = {
    date: string;
    prices: Record<BproCurrency, Record<BproScenario, number | null>>;
    currentUsd: number | null;
    coverage: number | null;
    leverage: number | null;
    costBtc: number | null;
    returns: Record<BproCurrency, Record<BproScenario, number | null>>;
};

function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("Invalid BPRO forecast");
    }
    return value as Record<string, unknown>;
}

function returnValue(value: unknown): number | null {
    if (value === null) return null;
    if (
        typeof value !== "number" &&
        (typeof value !== "string" ||
            !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value))
    ) {
        throw new Error("Invalid BPRO return");
    }
    const result = Number(value);
    if (!Number.isFinite(result) || result < -1)
        throw new Error("Invalid BPRO return");
    return result;
}

export function parseBproForecast(raw: unknown): Forecast {
    const data = record(raw);
    const legacy = "configuration" in data;
    const date = legacy
        ? record(data.inputs).market_data_date
        : data.market_data_date;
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
    const optionalNumber = (value: unknown): number | null =>
        value == null ? null : returnValue(value);
    if (legacy) {
        const config = record(data.configuration);
        if (
            config.ema_window_days !== 120 ||
            config.forecast_years !== 4 ||
            !Array.isArray(data.scenarios)
        )
            throw new Error("Unexpected BPRO forecast configuration");
        const rows = data.scenarios.map(record);
        BPRO_SCENARIOS.forEach((scenario, index) => {
            const matches = rows.filter(
                (row) => Number(row.cooling_factor) === [0, 0.6, 1][index]
            );
            if (matches.length !== 1) throw new Error("Missing BPRO scenario");
            BPRO_CURRENCIES.forEach((currency) => {
                prices[currency][scenario] = optionalNumber(
                    matches[0][`expected_bpro_price_${currency}`]
                );
                returns[currency][scenario] = returnValue(
                    matches[0][`expected_bpro_return_${currency}_4y`]
                );
            });
        });
    } else {
        BPRO_SCENARIOS.forEach((scenario) => {
            BPRO_CURRENCIES.forEach((currency) => {
                prices[currency][scenario] = optionalNumber(
                    data[`ema120_${scenario}_price_${currency}`]
                );
                returns[currency][scenario] = returnValue(
                    data[`ema120_${scenario}_return_${currency}_4y`]
                );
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
        coverage: optionalNumber(
            legacy ? record(data.inputs).coverage : data.coverage
        ),
        leverage: optionalNumber(
            legacy ? record(data.inputs).leverage : data.leverage
        ),
        costBtc: optionalNumber(
            legacy ? undefined : data.total_cost_ratio_4y_btc
        ),
    };
}

export function useBproForecast() {
    const url =
        (import.meta.env.REACT_APP_BPRO_FORECAST_API as string | undefined) ||
        "https://warehouse.moneyonchain.com/api/v1/bpro-estimated-yield?ema_window_days=120&cooling_factors=0,0.6,1&include_annualized=false";
    return useQuery({
        queryKey: ["bproForecast", url],
        staleTime: 300_000,
        refetchInterval: 300_000,
        retry: 1,
        queryFn: async ({ signal }) => {
            const response = await fetch(url, {
                credentials: "omit",
                headers: { Accept: "application/json" },
                signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
            });
            if (!response.ok) throw new Error("BPRO forecast unavailable");
            return parseBproForecast(await response.json());
        },
    });
}
