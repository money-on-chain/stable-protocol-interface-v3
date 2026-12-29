export interface HistoryPoint {
    time: number;
    value: number | null;
}

function decimal(value: unknown): number | null {
    if (
        typeof value !== "number" &&
        (typeof value !== "string" ||
            !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value))
    )
        return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return null;
    return number;
}

export function parseWarehouseHistory(
    raw: unknown,
    scenario: string,
    currency = "btc"
) {
    if (
        !Array.isArray(raw) ||
        raw.length < 2 ||
        !["pessimistic", "neutral", "optimistic"].includes(scenario) ||
        !["usd", "btc"].includes(currency)
    )
        throw new Error("Invalid Warehouse history");
    const observed: HistoryPoint[] = [],
        predicted: HistoryPoint[] = [];
    const dates = new Set<number>();
    for (const row of raw as unknown[]) {
        if (!row || typeof row !== "object" || Array.isArray(row)) continue;
        const snapshot = row as Record<string, unknown>;
        const date = snapshot.market_data_date;
        if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))
            continue;
        const time = Date.parse(`${date}T00:00:00Z`);
        if (
            !Number.isFinite(time) ||
            new Date(time).toISOString().slice(0, 10) !== date ||
            dates.has(time)
        )
            continue;
        const observedPrice = decimal(
            currency === "usd"
                ? snapshot.current_bpro_technical_price_usd
                : snapshot.bpro_technical_price_btc
        );
        if (observedPrice === null) continue;
        dates.add(time);
        observed.push({ time, value: observedPrice });
        const price = snapshot[`ema120_${scenario}_price_${currency}`];
        predicted.push({
            time,
            value: price === null ? null : decimal(price),
        });
    }
    observed.sort((a, b) => a.time - b.time);
    predicted.sort((a, b) => a.time - b.time);
    if (observed.length < 2) throw new Error("No historical predictions");
    // Match calendar periods, never the first visible point or the closing-day forecast.
    // A missing anniversary stays a gap; February 29 maps to February 28.
    const pricesByDate = new Map(
        observed.map((point) => [point.time, point.value!])
    );
    const predictionsByDate = new Map(
        predicted.map((point) => [point.time, point.value])
    );
    const actualReturns: HistoryPoint[] = [];
    const projectedReturns: HistoryPoint[] = [];
    for (const point of observed) {
        const start = new Date(point.time);
        const month = start.getUTCMonth();
        start.setUTCFullYear(start.getUTCFullYear() - 4);
        if (start.getUTCMonth() !== month) start.setUTCDate(0);
        const initialPrice = pricesByDate.get(start.getTime());
        const projection = predictionsByDate.get(start.getTime());
        actualReturns.push({
            time: point.time,
            value:
                initialPrice == null
                    ? null
                    : (point.value! / initialPrice - 1) * 100,
        });
        projectedReturns.push({
            time: point.time,
            value:
                initialPrice == null || projection == null
                    ? null
                    : (projection / initialPrice - 1) * 100,
        });
    }
    return { observed: actualReturns, predicted: projectedReturns };
}
