import { useMemo } from "react";
import { checksumAddress } from "viem";

import { normalizeToBigInt } from "../helpers/precision";
import { isPriceValidationEnabled } from "../helpers/priceValidation";
import settings from "../settings";
import type {
    ContractInfo,
    DContracts,
    ExternalData,
    ExternalPrice,
    MultiCallErrorResult,
    MultiCallInput,
    ParsedPrices,
} from "../types/hooks";
import type { ContractProtocolStatusResult } from "../types/status";
import { useMultiCall } from "./useMulticall";

const onErrorGetPTCac = (): MultiCallErrorResult => {
    return { value: 0n };
};

const onErrorGetZeroUint256 = (): MultiCallErrorResult => {
    return { value: 0n };
};

// peek() calls revert outright when a price provider rejects the caller
// (e.g. an access-controlled feed that only whitelists the real Moc bucket
// contract) — that's a permanent revert, not a transient error, so every
// consumer must still get the [price, valid] tuple shape it expects rather
// than the generic `null` fallback for non-scalar resultTypes.
const onErrorGetInvalidPeek = (): MultiCallErrorResult => {
    return { value: [0n, false] };
};

const mocQueuePriceUpdatesCostAbi = [
    {
        inputs: [],
        name: "priceUpdatesCost",
        outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
        stateMutability: "view",
        type: "function",
    },
] as const;

/**
 * Checks if parsedPrices is empty (either empty array or empty object)
 */
const isEmptyParsedPrices = (
    parsedPrices: ParsedPrices[] | undefined
): boolean => {
    if (!parsedPrices) return true;
    if (Array.isArray(parsedPrices)) {
        return parsedPrices.length === 0;
    }
    // Check if it's an empty object (but not null, which is also typeof 'object')
    if (typeof parsedPrices === "object" && parsedPrices !== null) {
        return Object.keys(parsedPrices).length === 0;
    }
    return true;
};

/**
 * Picks each price from the off-chain API when it is valid and from the
 * on-chain peek() otherwise, so a pair the API cannot price (reported as
 * invalid) does not reach contract calls as a zero price. The on-chain
 * fallback may be stale (valid=false) but must be non-zero: a reverted or
 * unloaded peek() yields no prices, so callers wait for a usable one.
 */
const selectPrices = (
    offChainPrices: ParsedPrices[] | undefined,
    onChainPrices: ParsedPrices[] | undefined
): ParsedPrices[] => {
    if (isEmptyParsedPrices(offChainPrices)) {
        return isEmptyParsedPrices(onChainPrices) ? [] : onChainPrices!;
    }
    const pick = (offChain: [bigint, boolean] | undefined, onChain: [bigint, boolean] | undefined) =>
        offChain?.[1] ? offChain : onChain && onChain[0] > 0n ? onChain : undefined;
    const selected: ParsedPrices[] = [];
    for (const [ca, offChain] of offChainPrices!.entries()) {
        const onChain = onChainPrices?.[ca];
        const prices = {
            CA: pick(offChain.CA, onChain?.CA),
            TP: offChain.TP.map((tp, index) => pick(tp, onChain?.TP[index])),
            TF: pick(offChain.TF, onChain?.TF),
            COINBASE: pick(offChain.COINBASE, onChain?.COINBASE),
        };
        // COINBASE is read here from its own PP_COINBASE peek(), so it is not required.
        if (!prices.CA || !prices.TF || prices.TP.some((tp) => !tp)) return [];
        selected.push(prices as ParsedPrices);
    }
    return selected;
};

/**
 * React hook that wraps useMultiCall3 to fetch contract status data.
 * Builds the call array with useMemo so it remains stable between renders.
 */
export function useContractProtocolStatus(
    contracts?: DContracts,
    currentBlockNumber?: number,
    offChainPrices?: ParsedPrices[],
    onChainPrices?: ParsedPrices[],
    refetchInterval = 30_000
): ContractProtocolStatusResult {
    // Memoize external data to prevent unnecessary refetches
    const externalData: ExternalData = useMemo(() => {
        const parsedPrices = selectPrices(offChainPrices, onChainPrices);

        if (isEmptyParsedPrices(parsedPrices)) return {};

        // Off-chain prices are valid whenever they are used. With price
        // validation enabled, only override the price and keep the on-chain
        // peek() valid flag so the invalid-price alert can still fire.
        const validate = isPriceValidationEnabled();
        const toExternal = (price: [bigint, boolean]): ExternalPrice =>
            validate && price ? { 0: price[0] } : price;

        const data: ExternalData = {};
        if (parsedPrices && !isEmptyParsedPrices(parsedPrices)) {
            for (let ca = 0; ca < settings.tokens.CA.length; ca++) {
                data[ca] = {
                    PP_CA: toExternal(parsedPrices[ca]?.CA),
                    PP_TP: {},
                    PP_FeeToken: toExternal(parsedPrices[ca]?.TF),
                };
                for (let tp = 0; tp < settings.tokens.TP.length; tp++) {
                    data[ca].PP_TP[tp] = toExternal(parsedPrices[ca]?.TP[tp]);
                }
            }
        }
        return data;
    }, [offChainPrices, onChainPrices]);

    const callsRequests = useMemo(() => {
        if (!contracts) return [];

        if (!currentBlockNumber) return [];

        // Voting and lending-only projects do not expose MoC V3 bucket status.
        if (
            ["voting", "lendborrow"].includes(import.meta.env.REACT_APP_ENVIRONMENT_APP_PROJECT)
        )
            return [];

        const parsedPrices = selectPrices(offChainPrices, onChainPrices);

        if (isEmptyParsedPrices(parsedPrices)) return [];

        /*if (
            typeof import.meta.env.REACT_APP_PRICE_OFFCHAIN_API !==
                "undefined" &&
            !parsedPrices
        )
            return [];*/

        if (
            typeof import.meta.env.REACT_APP_CONTRACT_MULTICOLLATERAL_GUARD ===
            "undefined"
        )
            return [];

        const callRequest: MultiCallInput[] = [];
        if (contracts.PP_COINBASE) {
            callRequest.push({
                contract: contracts.PP_COINBASE,
                functionName: "peek",
                args: [],
                resultType: [
                    {
                        internalType: "bytes32",
                        name: "",
                        type: "bytes32",
                    },
                    {
                        internalType: "bool",
                        name: "",
                        type: "bool",
                    },
                ],
                keys: ["PP_COINBASE"],
                transform: (result: unknown) => {
                    const tuple = result as [bigint, boolean];
                    return [normalizeToBigInt(tuple[0]), tuple[1]];
                },
                onError: onErrorGetInvalidPeek,
            });
        }

        const vendorAddress = checksumAddress(
            import.meta.env
                .REACT_APP_ENVIRONMENT_VENDOR_ADDRESS as `0x${string}`
        );
        let contractMocType: string | undefined;
        let Moc: ContractInfo | undefined;
        let MocVendors: ContractInfo | undefined;
        let MocQueue: ContractInfo | undefined;
        let PP_FeeToken: ContractInfo | undefined;
        let FC_MAX_ABSOLUTE_OP_PROVIDER: ContractInfo | undefined;
        let FC_MAX_OP_DIFFERENCE_PROVIDER: ContractInfo | undefined;
        let PP_TP: ContractInfo | undefined;

        let priceOfflineTPs: bigint[] | undefined;
        const bucketsPACtps: bigint[][] = [];
        const tpAddresses: string[] = [];
        if (parsedPrices && !isEmptyParsedPrices(parsedPrices)) {
            for (let ca = 0; ca < settings.tokens.CA.length; ca++) {
                priceOfflineTPs = parsedPrices[ca]?.TP.map((tp) => tp?.[0]);
                bucketsPACtps.push(priceOfflineTPs);
            }

            for (let tp = 0; tp < settings.tokens.TP.length; tp++) {
                const tpAddress = contracts.TP?.[tp];
                if (tpAddress) {
                    tpAddresses.push(tpAddress.address);
                }
            }
        }

        for (let ca = 0; ca < settings.tokens.CA.length; ca++) {
            const caToken = settings.tokens.CA[ca] as {
                collateralType: string;
            };
            contractMocType = caToken.collateralType;
            Moc = contracts.Moc?.[ca];
            MocVendors = contracts.MocVendors?.[ca];
            MocQueue = contracts.MocQueue?.[ca];
            PP_FeeToken = contracts.PP_FeeToken?.[ca];
            FC_MAX_ABSOLUTE_OP_PROVIDER =
                contracts.FC_MAX_ABSOLUTE_OP_PROVIDER?.[ca];
            FC_MAX_OP_DIFFERENCE_PROVIDER =
                contracts.FC_MAX_OP_DIFFERENCE_PROVIDER?.[ca];
            priceOfflineTPs = parsedPrices?.[ca]?.TP.map((tp) => tp?.[0]);

            if (
                !Moc ||
                !MocVendors ||
                !MocQueue ||
                !PP_FeeToken ||
                !FC_MAX_ABSOLUTE_OP_PROVIDER ||
                !FC_MAX_OP_DIFFERENCE_PROVIDER /*||
                !priceOfflineTPs*/
            ) {
                continue;
            }

            callRequest.push({
                contract: Moc,
                functionName: "protThrld",
                args: [],
                resultType: "uint256",
                keys: [ca, "protThrld"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "liqThrld",
                args: [],
                resultType: "uint256",
                keys: [ca, "liqThrld"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "liquidated",
                args: [],
                resultType: "bool",
                keys: [ca, "liquidated"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "nACcb",
                args: [],
                resultType: "uint256",
                keys: [ca, "nACcb"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "nTCcb",
                args: [],
                resultType: "uint256",
                keys: [ca, "nTCcb"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "tcMintFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "tcMintFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "tcMintFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "tcMintFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "tcRedeemFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "tcRedeemFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "swapTPforTPFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "swapTPforTPFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "swapTPforTCFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "swapTPforTCFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "swapTCforTPFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "swapTCforTPFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "redeemTCandTPFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "redeemTCandTPFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "mintTCandTPFee",
                args: [],
                resultType: "uint256",
                keys: [ca, "mintTCandTPFee"],
            });

            callRequest.push({
                contract: Moc,
                functionName: parsedPrices ? "calcPTCac" : "getPTCac",
                args: parsedPrices ? [priceOfflineTPs] : [],
                resultType: "int256",
                keys: [ca, "getPTCac"],
                onError: onErrorGetPTCac,
            });

            callRequest.push({
                contract: Moc,
                functionName: parsedPrices ? "calcCglb" : "getCglb",
                args: parsedPrices ? [priceOfflineTPs] : [],
                resultType: "uint256",
                keys: [ca, "getCglb"],
            });

            callRequest.push({
                contract: Moc,
                functionName: parsedPrices ? "calcLckAC" : "getLckAC",
                args: parsedPrices ? [priceOfflineTPs] : [],
                resultType: "uint256",
                keys: [ca, "getLckAC"],
            });

            callRequest.push({
                contract: Moc,
                functionName: parsedPrices
                    ? "calcTCAvailableToRedeem"
                    : "getTCAvailableToRedeem",
                args: parsedPrices ? [priceOfflineTPs] : [],
                resultType: "uint256",
                keys: [ca, "getTCAvailableToRedeem"],
            });

            callRequest.push({
                contract: Moc,
                functionName: parsedPrices ? "nACcb" : "getTotalACavailable",
                args: [],
                resultType: "uint256",
                keys: [ca, "getTotalACavailable"],
            });

            callRequest.push({
                contract: Moc,
                functionName: parsedPrices ? "calcCtargemaCA" : "getCtargemaCA",
                args: parsedPrices ? [priceOfflineTPs] : [],
                resultType: "uint256",
                keys: [ca, "getCtargemaCA"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "feeTokenPct",
                args: [],
                resultType: "uint256",
                keys: [ca, "feeTokenPct"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "feeToken",
                args: [],
                resultType: "address",
                keys: [ca, "feeToken"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "feeToken",
                args: [],
                resultType: "address",
                keys: [ca, "feeToken"],
            });

            callRequest.push({
                contract: PP_FeeToken,
                functionName: "peek",
                args: [],
                resultType: [
                    {
                        internalType: "bytes32",
                        name: "",
                        type: "bytes32",
                    },
                    {
                        internalType: "bool",
                        name: "",
                        type: "bool",
                    },
                ],
                keys: [ca, "PP_FeeToken"],
                transform: (result: unknown) => {
                    const tuple = result as [bigint, boolean];
                    return [normalizeToBigInt(tuple[0]), tuple[1]];
                },
                onError: onErrorGetInvalidPeek,
            });

            callRequest.push({
                contract: MocVendors,
                functionName: "vendorMarkup",
                args: [vendorAddress],
                resultType: "uint256",
                keys: [ca, "vendorMarkup"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [1],
                resultType: "uint256",
                keys: [ca, "tcMintExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [2],
                resultType: "uint256",
                keys: [ca, "tcRedeemExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [3],
                resultType: "uint256",
                keys: [ca, "tpMintExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [4],
                resultType: "uint256",
                keys: [ca, "tpRedeemExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [9],
                resultType: "uint256",
                keys: [ca, "swapTPforTPExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [8],
                resultType: "uint256",
                keys: [ca, "swapTPforTCExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [7],
                resultType: "uint256",
                keys: [ca, "swapTCforTPExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [6],
                resultType: "uint256",
                keys: [ca, "redeemTCandTPExecCost"],
            });

            callRequest.push({
                contract: MocQueue,
                functionName: "execCost",
                args: [5],
                resultType: "uint256",
                keys: [ca, "mintTCandTPExecCost"],
            });

            callRequest.push({
                contract: {
                    address: MocQueue.address,
                    abi: mocQueuePriceUpdatesCostAbi,
                },
                functionName: "priceUpdatesCost",
                args: [],
                resultType: "uint256",
                keys: [ca, "priceUpdatesCost"],
                onError: onErrorGetZeroUint256,
            });

            callRequest.push({
                contract: Moc,
                functionName: "maxQACToMintTP",
                args: [0],
                resultType: "uint256",
                keys: [ca, "maxQACToMintTP"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "maxQACToRedeemTP",
                args: [0],
                resultType: "uint256",
                keys: [ca, "maxQACToRedeemTP"],
            });

            callRequest.push({
                contract: Moc,
                functionName: "paused",
                args: [],
                resultType: "bool",
                keys: [ca, "paused"],
            });

            if (contracts.MocMultiCollateralGuard) {
                callRequest.push({
                    contract: contracts.MocMultiCollateralGuard,
                    functionName: parsedPrices
                        ? "calcRealTCAvailableToRedeemWithPrices"
                        : "getRealTCAvailableToRedeem",
                    args: parsedPrices
                        ? [Moc.address, bucketsPACtps]
                        : [Moc.address],
                    resultType: "uint256",
                    keys: [ca, "getRealTCAvailableToRedeem"],
                });
            }

            let tpAddress: string;
            for (let tp = 0; tp < settings.tokens.TP.length; tp++) {
                const tpContract = contracts.TP?.[tp];
                const ppTpContract = contracts.PP_TP?.[ca]?.[tp];
                if (!tpContract || !ppTpContract) continue;

                tpAddress = tpContract.address;
                PP_TP = ppTpContract;

                callRequest.push({
                    contract: PP_TP,
                    functionName: "peek",
                    args: [],
                    resultType: [
                        {
                            internalType: "bytes32",
                            name: "",
                            type: "bytes32",
                        },
                        {
                            internalType: "bool",
                            name: "",
                            type: "bool",
                        },
                    ],
                    keys: [ca, "PP_TP", tp],
                    transform: (result: unknown) => {
                        const tuple = result as [bigint, boolean];
                        return [normalizeToBigInt(tuple[0]), tuple[1]];
                    },
                    onError: onErrorGetInvalidPeek,
                });

                callRequest.push({
                    contract: Moc,
                    functionName: "tpMintFees",
                    args: [tpAddress],
                    resultType: "uint256",
                    keys: [ca, "tpMintFees", tp],
                });

                callRequest.push({
                    contract: Moc,
                    functionName: "tpRedeemFees",
                    args: [tpAddress],
                    resultType: "uint256",
                    keys: [ca, "tpRedeemFees", tp],
                });

                callRequest.push({
                    contract: Moc,
                    functionName: "tpCtarg",
                    args: [tp],
                    resultType: "uint256",
                    keys: [ca, "tpCtarg", tp],
                });

                callRequest.push({
                    contract: Moc,
                    functionName: "getLckACByTP",
                    args: [tp],
                    resultType: "uint256",
                    keys: [ca, "getLckACByTP", tp],
                });

                callRequest.push({
                    contract: Moc,
                    functionName: "pegContainer",
                    args: [tp],
                    // Returns the (nTP, priceProvider) tuple, not a scalar:
                    // a "uint256" resultType makes useMulticall coerce the
                    // array with BigInt(), which throws and collapses it to 0n
                    resultType: [
                        {
                            internalType: "uint256",
                            name: "nTP",
                            type: "uint256",
                        },
                        {
                            internalType: "contract IPriceProvider",
                            name: "priceProvider",
                            type: "address",
                        },
                    ],
                    keys: [ca, "pegContainer", tp],
                });

                callRequest.push({
                    contract: Moc,
                    functionName: parsedPrices
                        ? "calcTPAvailableToMint"
                        : "getTPAvailableToMint",
                    args: parsedPrices
                        ? [tpAddresses[tp], priceOfflineTPs]
                        : [tpAddress],
                    resultType: "int256",
                    keys: [ca, "getTPAvailableToMint", tp],
                });

                callRequest.push({
                    contract: Moc,
                    functionName: parsedPrices
                        ? "calcCtargemaTP"
                        : "getCtargemaTP",
                    args: parsedPrices
                        ? [tpAddresses[tp], priceOfflineTPs[tp]]
                        : [tpAddress],
                    resultType: "uint256",
                    keys: [ca, "getCtargemaTP", tp],
                });

                callRequest.push({
                    contract: Moc,
                    functionName: "tpEma",
                    args: [tp],
                    // (ema, sf) tuple — see pegContainer above
                    resultType: [
                        {
                            internalType: "uint256",
                            name: "ema",
                            type: "uint256",
                        },
                        {
                            internalType: "uint256",
                            name: "sf",
                            type: "uint256",
                        },
                    ],
                    keys: [ca, "tpEma", tp],
                });

                if (contracts.MocMultiCollateralGuard) {
                    callRequest.push({
                        contract: contracts.MocMultiCollateralGuard,
                        functionName: parsedPrices
                            ? "calcRealTPAvailableToMintWithPrices"
                            : "getRealTPAvailableToMint",
                        args: parsedPrices
                            ? [Moc.address, tpAddresses[tp], bucketsPACtps]
                            : [Moc.address, tpAddress],
                        resultType: "uint256",
                        keys: [ca, "getRealTPAvailableToMint", tp],
                    });
                }
            }
        }

        if (contracts.MocMultiCollateralGuard) {
            callRequest.push({
                contract: contracts.MocMultiCollateralGuard,
                functionName: parsedPrices
                    ? "calcCombinedCglbWithPrices"
                    : "getCombinedCglb",
                args: parsedPrices ? [bucketsPACtps] : [],
                resultType: "uint256",
                keys: ["getCombinedCglb"],
            });

            callRequest.push({
                contract: contracts.MocMultiCollateralGuard,
                functionName: parsedPrices
                    ? "calcCombinedCtargemaCAWithPrices"
                    : "getCombinedCtargemaCA",
                args: parsedPrices ? [bucketsPACtps] : [],
                resultType: "uint256",
                keys: ["getCombinedCtargemaCA"],
            });

            callRequest.push({
                contract: contracts.MocMultiCollateralGuard,
                functionName: parsedPrices
                    ? "calcNormalizationFactorsWithPrices"
                    : "getNormalizationFactors",
                args: parsedPrices ? [bucketsPACtps] : [],
                resultType: "uint256[]",
                keys: ["getNormalizationFactors"],
            });
        }

        let PP_CA: ContractInfo | undefined;
        let CA: ContractInfo | undefined;
        let countRC20 = 0;
        for (let ca = 0; ca < settings.tokens.CA.length; ca++) {
            PP_CA = contracts.PP_CA?.[ca];
            Moc = contracts.Moc?.[ca];
            contractMocType = (
                settings.tokens.CA[ca] as { collateralType: string }
            ).collateralType;

            if (!PP_CA || !Moc) continue;

            if (contractMocType === "coinbase") {
                callRequest.push({
                    contract: Moc,
                    functionName: "getBalance",
                    args: [Moc.address],
                    resultType: "uint256",
                    keys: [ca, "getACBalance"],
                });
            } else {
                CA = contracts.CA?.[countRC20];
                if (CA) {
                    callRequest.push({
                        contract: CA,
                        functionName: "balanceOf",
                        args: [Moc.address],
                        resultType: "uint256",
                        keys: [ca, "getACBalance"],
                    });
                    countRC20++;
                }
            }
            callRequest.push({
                contract: PP_CA,
                functionName: "peek",
                args: [],
                resultType: [
                    {
                        internalType: "bytes32",
                        name: "",
                        type: "bytes32",
                    },
                    {
                        internalType: "bool",
                        name: "",
                        type: "bool",
                    },
                ],
                keys: [ca, "PP_CA"],
                transform: (result: unknown) => {
                    const tuple = result as [bigint, boolean];
                    return [normalizeToBigInt(tuple[0]), tuple[1]];
                },
                onError: onErrorGetInvalidPeek,
            });
        }

        return callRequest;
    }, [contracts, currentBlockNumber, offChainPrices, onChainPrices]);

    // Pass calls into your multicall hook (safe: it's a hook calling a hook)
    const multicallState = useMultiCall(callsRequests, {
        refetchInterval: refetchInterval,
        enabled: callsRequests.length > 0,
        externalData: externalData,
        scopeKey: ["contractProtocolStatus"].join(":"),
    });

    return multicallState as unknown as ContractProtocolStatusResult;
}
