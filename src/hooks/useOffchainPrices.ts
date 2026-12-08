import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { parseUnits } from "viem";

import settings from "../settings";
import mapPricesOffchain from "../settings/prices-offchain.json";
import type { ParsedPrices } from "../types/hooks";

/**
 * Hook to fetch and parse prices from an off-chain API, based on provided settings and contract data.
 */
export function useOffchainPrices(
    refetchInterval = 20_000 // 20 seconds
) {
    const priceApi = import.meta.env.REACT_APP_PRICE_OFFCHAIN_API as
        | string
        | undefined;

    const appProject = import.meta.env.REACT_APP_ENVIRONMENT_APP_PROJECT;
    const enabled =
        Boolean(priceApi) && appProject !== "voting" && appProject !== "lendborrow";

    const {
        data: parsedPrices,
        isLoading,
        isFetching,
        error,
        refetch,
    } = useQuery({
        queryKey: ["offchainPrices"],
        enabled,
        refetchInterval,
        queryFn: async () => {
            // Voting and lending-only projects do not use V3 off-chain prices.
            if (
                appProject === "voting" || appProject === "lendborrow"
            )
                return [];

            const mapPrices = mapPricesOffchain.prices;
            const coinpairs: string[] = [];

            for (let ca = 0; ca < settings.tokens.CA.length; ca++) {
                coinpairs.push(mapPrices[ca].CA);
                for (let tp = 0; tp < settings.tokens.TP.length; tp++) {
                    coinpairs.push(mapPrices[ca].TP[tp]);
                }
                coinpairs.push(mapPrices[ca].TF);
                coinpairs.push(mapPrices[ca].COINBASE);
            }

            const requestStartedAt = performance.now();
            try {
                // The API answers with a plain-text report whenever Accept
                // includes text/plain (axios' default), so ask for JSON only.
                // Pairs are deduped since the API caps how many it accepts.
                const response = await axios.get(
                    `${priceApi}api/coinpairs/get_values`,
                    {
                        params: { coinpairs: [...new Set(coinpairs)].join() },
                        timeout: 10000,
                        headers: { Accept: "application/json" },
                    }
                );
                console.info(
                    `[Prices] Off-chain price request returned HTTP ${response.status} after ${Math.round(performance.now() - requestStartedAt)} ms`
                );

                if (response.status === 200) {
                    const parsedPrices: ParsedPrices[] = [];
                    const raw = response.data as unknown;
                    if (
                        typeof raw !== "object" ||
                        raw === null ||
                        typeof (raw as Record<string, unknown>).values !==
                            "object" ||
                        (raw as Record<string, unknown>).values === null
                    ) {
                        throw new Error(
                            "Offchain prices API returned unexpected shape"
                        );
                    }
                    const responseData = raw as {
                        values: Record<string, unknown>;
                    };

                    for (let ca = 0; ca < settings.tokens.CA.length; ca++) {
                        const caParse: ParsedPrices = {
                            CA: [0n, true],
                            TP: [],
                            TF: [0n, true],
                            COINBASE: [0n, true],
                        };
                        const map = mapPrices[ca];

                        const toPrice = (key: string): bigint => {
                            const v = responseData.values[key];
                            const n =
                                typeof v === "number" && isFinite(v) && v >= 0
                                    ? v
                                    : 0;
                            return parseUnits(n.toFixed(18), 18);
                        };

                        caParse.CA = [toPrice(map.CA), true];
                        caParse.TP = map.TP.map((tp: string) => [
                            toPrice(tp),
                            true,
                        ]);
                        caParse.TF = [toPrice(map.TF), true];
                        caParse.COINBASE = [toPrice(map.COINBASE), true];

                        parsedPrices.push(caParse);
                    }

                    return parsedPrices;
                }
                throw new Error("API returned non-200 status");
            } catch (err) {
                console.error(
                    `[Prices] Off-chain price request failed after ${Math.round(performance.now() - requestStartedAt)} ms:`,
                    err
                );
                throw err;
            }
        },
    });

    return { parsedPrices, isLoading, isFetching, refetch, error };
}
