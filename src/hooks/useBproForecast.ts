import { useQuery } from "@tanstack/react-query";

import { parseBproForecast } from "../helpers/bproForecast";
import { createRequestSignal } from "../helpers/requestSignal";

export type {
    BproCurrency,
    BproScenario,
    Forecast,
} from "../helpers/bproForecast";
export {
    BPRO_CURRENCIES,
    BPRO_SCENARIOS,
    parseBproForecast,
} from "../helpers/bproForecast";

export function useBproForecast() {
    const url =
        (import.meta.env.REACT_APP_BPRO_FORECAST_API as string | undefined) ||
        "https://warehouse.moneyonchain.com/api/v1/bpro-estimated-yield?ema_window_days=120&cooling_factors=0.661,0.831,1&include_annualized=false";
    return useQuery({
        queryKey: ["bproForecast", url],
        staleTime: 300_000,
        refetchInterval: 300_000,
        retry: 1,
        queryFn: async ({ signal }) => {
            const request = createRequestSignal(signal);
            try {
                const response = await fetch(url, {
                    credentials: "omit",
                    headers: { Accept: "application/json" },
                    signal: request.signal,
                });
                if (!response.ok) throw new Error("BPRO forecast unavailable");
                return parseBproForecast(await response.json());
            } finally {
                request.dispose();
            }
        },
    });
}
