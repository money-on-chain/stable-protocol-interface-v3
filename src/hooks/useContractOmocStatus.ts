import { useMemo } from "react";
import type { Abi } from "viem";
import { useReadContract } from "wagmi";

import omoc from "../settings/omoc/omoc.json";
import type {
    ContractInfo,
    DContracts,
    MultiCallErrorResult,
    MultiCallInput,
} from "../types/hooks";
import type { ContractStatusOmocResult } from "../types/status";
import { useMultiCall } from "./useMulticall";

// Upper bound on proposalsList entries read (the dapp read indexes 0..10)
const MAX_PROPOSALS_LIST = 11;

// Track when we last logged errors to prevent spam
const lastProposalErrorLog = 0;
const ERROR_LOG_THROTTLE = 30_000; // Log at most once every 30 seconds

const onErrorProposal = (): MultiCallErrorResult => {
    /*const now = Date.now();
    if (now - lastProposalErrorLog > ERROR_LOG_THROTTLE) {
        console.warn("Proposal not exist");
        lastProposalErrorLog = now;
    }*/
    return { value: null };
};

// For VotingMachine reads whose failure must be told apart from a real 0:
// a failed uint256 read becomes 0n, which is also "pre-voting" / round 0.
const onErrorUnknown = (): MultiCallErrorResult => ({ value: null });

/**
 * React hook that wraps useMultiCall3 to fetch contract status data.
 * Builds the call array with useMemo so it remains stable between renders.
 */
export function useContractOmocStatus(
    contracts?: DContracts,
    refetchInterval = 30_000
): ContractStatusOmocResult {
    // proposalsList is a plain array on contracts built with Solidity < 0.8:
    // reading past its end hits INVALID, which burns all the gas it's given.
    // Inside a multicall that leaves aggregate3 out of gas, so it returns
    // "0x" and EVERY call batched with it fails (the Voting section went
    // blank). Only read the indexes that exist.
    const proposalsLength = useReadContract({
        address: contracts?.VotingMachine?.address,
        abi: contracts?.VotingMachine?.abi as Abi | undefined,
        functionName: "getProposalsLength",
        query: {
            enabled: !!contracts?.VotingMachine,
            refetchInterval,
        },
    });
    // Unknown until getProposalsLength() has answered: don't read it as 0,
    // which would silently drop the list (and the veto positions useUserVeto
    // reads for it). The status waits for it instead; once loaded, the last
    // value survives later refetch errors.
    const proposalsListLength: number | undefined =
        proposalsLength.data === undefined
            ? undefined
            : Math.min(Number(proposalsLength.data), MAX_PROPOSALS_LIST);

    const callsRequests = useMemo(() => {
        if (!contracts) return [];
        if (contracts.VotingMachine && proposalsListLength === undefined)
            return [];

        const callRequest: MultiCallInput[] = [];

        // OMOC
        if (typeof contracts.IRegistry !== "undefined") {
            if (contracts.StakingMachine) {
                callRequest.push({
                    contract: contracts.StakingMachine,
                    functionName: "getWithdrawLockTime",
                    args: [],
                    resultType: "uint256",
                    keys: ["stakingmachine", "getWithdrawLockTime"],
                });

                callRequest.push({
                    contract: contracts.StakingMachine,
                    functionName: "getSupporters",
                    args: [],
                    resultType: "address",
                    keys: ["stakingmachine", "getSupporters"],
                });

                callRequest.push({
                    contract: contracts.StakingMachine,
                    functionName: "getOracleManager",
                    args: [],
                    resultType: "address",
                    keys: ["stakingmachine", "getOracleManager"],
                });

                callRequest.push({
                    contract: contracts.StakingMachine,
                    functionName: "getDelayMachine",
                    args: [],
                    resultType: "address",
                    keys: ["stakingmachine", "getDelayMachine"],
                });
            }

            if (contracts.OracleManager) {
                callRequest.push({
                    contract: contracts.OracleManager,
                    functionName: "getMinCPSubscriptionStake",
                    args: [],
                    resultType: "uint256",
                    keys: ["oraclemanager", "getMinCPSubscriptionStake"],
                });
            }

            if (contracts.DelayMachine) {
                callRequest.push({
                    contract: contracts.DelayMachine,
                    functionName: "getLastId",
                    args: [],
                    resultType: "uint256",
                    keys: ["delaymachine", "getLastId"],
                });

                callRequest.push({
                    contract: contracts.DelayMachine,
                    functionName: "getSource",
                    args: [],
                    resultType: "address",
                    keys: ["delaymachine", "getSource"],
                });
            }

            if (contracts.Supporters && !Array.isArray(contracts.Supporters)) {
                callRequest.push({
                    contract: contracts.Supporters as ContractInfo,
                    functionName: "isReadyToDistribute",
                    args: [],
                    resultType: "bool",
                    keys: ["supporters", "isReadyToDistribute"],
                });

                callRequest.push({
                    contract: contracts.Supporters as ContractInfo,
                    functionName: "mocToken",
                    args: [],
                    resultType: "address",
                    keys: ["supporters", "mocToken"],
                });

                callRequest.push({
                    contract: contracts.Supporters as ContractInfo,
                    functionName: "period",
                    args: [],
                    resultType: "uint256",
                    keys: ["supporters", "period"],
                });

                callRequest.push({
                    contract: contracts.Supporters as ContractInfo,
                    functionName: "totalMoc",
                    args: [],
                    resultType: "uint256",
                    keys: ["supporters", "totalMoc"],
                });

                callRequest.push({
                    contract: contracts.Supporters as ContractInfo,
                    functionName: "totalToken",
                    args: [],
                    resultType: "uint256",
                    keys: ["supporters", "totalToken"],
                });
            }

            if (contracts.VotingMachine) {
                callRequest.push({
                    contract: contracts.VotingMachine,
                    functionName: "getState",
                    args: [],
                    resultType: "uint256",
                    keys: ["votingmachine", "getState"],
                    onError: onErrorUnknown,
                });

                callRequest.push({
                    contract: contracts.VotingMachine,
                    functionName: "getVotingRound",
                    args: [],
                    resultType: "uint256",
                    keys: ["votingmachine", "getVotingRound"],
                    onError: onErrorUnknown,
                });

                callRequest.push({
                    contract: contracts.VotingMachine,
                    functionName: "getVoteInfo",
                    args: [],
                    resultType: [
                        { type: "address", name: "winnerProposal" },
                        { type: "uint256", name: "inFavorVotes" },
                        { type: "uint256", name: "againstVotes" },
                    ],
                    keys: ["votingmachine", "getVoteInfo"],
                });

                callRequest.push({
                    contract: contracts.VotingMachine,
                    functionName: "readyToPreVoteStep",
                    args: [],
                    resultType: "bool",
                    keys: ["votingmachine", "readyToPreVoteStep"],
                    onError: onErrorUnknown,
                });

                callRequest.push({
                    contract: contracts.VotingMachine,
                    functionName: "readyToVoteStep",
                    args: [],
                    resultType: "bool",
                    keys: ["votingmachine", "readyToVoteStep"],
                    onError: onErrorUnknown,
                });

                callRequest.push({
                    contract: contracts.VotingMachine,
                    functionName: "getProposalCount",
                    args: [],
                    resultType: "uint256",
                    keys: ["votingmachine", "getProposalCount"],
                });

                callRequest.push({
                    contract: contracts.VotingMachine,
                    functionName: "getVotingData",
                    args: [],
                    resultType: [
                        { type: "address", name: "winnerProposal" },
                        { type: "uint256", name: "inFavorVotes" },
                        { type: "uint256", name: "againstVotes" },
                        { type: "uint256", name: "votingExpirationTime" },
                    ],
                    keys: ["votingmachine", "getVotingData"],
                });
            }

            if (contracts.TG) {
                callRequest.push({
                    contract: contracts.TG,
                    functionName: "totalSupply",
                    args: [],
                    resultType: "uint256",
                    keys: ["votingmachine", "totalSupply"],
                });
            }
            if (contracts.VotingMachine) {
                // Proposals
                for (let i = 0; i <= 10; i++) {
                    callRequest.push({
                        contract: contracts.VotingMachine,
                        functionName: "getProposalByIndex",
                        args: [BigInt(i)],
                        resultType: [
                            { type: "address", name: "proposalAddress" },
                            { type: "uint256", name: "votingRound" },
                            { type: "uint256", name: "votes" },
                            { type: "uint256", name: "expirationTimeStamp" },
                        ],
                        keys: [
                            "votingmachine",
                            "getProposalByIndex",
                            Number(i),
                        ],
                        onError: onErrorProposal,
                    });
                }

                for (let i = 0; i < (proposalsListLength ?? 0); i++) {
                    callRequest.push({
                        contract: contracts.VotingMachine,
                        functionName: "proposalsList",
                        args: [BigInt(i)],
                        resultType: "address",
                        keys: ["votingmachine", "proposalsList", Number(i)],
                        onError: onErrorProposal,
                    });
                }
            }

            // OMOC REGISTRY CONSTANT
            if (contracts.IRegistry) {
                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [omoc.RegistryConstants.MOC_VOTING_MACHINE_MIN_STAKE],
                    resultType: "uint256",
                    keys: ["votingmachine", "MIN_STAKE"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants
                            .MOC_VOTING_MACHINE_PRE_VOTE_EXPIRATION_TIME_DELTA,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "PRE_VOTE_EXPIRATION_TIME_DELTA"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants
                            .MOC_VOTING_MACHINE_MAX_PRE_PROPOSALS,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "MAX_PRE_PROPOSALS"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants
                            .MOC_VOTING_MACHINE_PRE_VOTE_MIN_PCT_TO_WIN,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "PRE_VOTE_MIN_PCT_TO_WIN"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants
                            .MOC_VOTING_MACHINE_VOTE_MIN_PCT_TO_VETO,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "VOTE_MIN_PCT_TO_VETO"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants
                            .MOC_VOTING_MACHINE_VOTE_MIN_PCT_FOR_QUORUM,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "MIN_PCT_FOR_QUORUM"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants
                            .MOC_VOTING_MACHINE_VOTE_MIN_PCT_TO_ACCEPT,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "VOTE_MIN_PCT_TO_ACCEPT"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants.MOC_VOTING_MACHINE_PCT_PRECISION,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "PCT_PRECISION"],
                });

                callRequest.push({
                    contract: contracts.IRegistry,
                    functionName: "getUint",
                    args: [
                        omoc.RegistryConstants
                            .MOC_VOTING_MACHINE_VOTING_TIME_DELTA,
                    ],
                    resultType: "uint256",
                    keys: ["votingmachine", "VOTING_TIME_DELTA"],
                });
            }

            if (
                contracts.VetoMachine &&
                contracts.VetoMachine.address != "0x"
            ) {
                callRequest.push({
                    contract: contracts.VetoMachine,
                    functionName: "getVetoPctForWinnerProposal",
                    args: [],
                    resultType: "uint256",
                    keys: ["vetomachine", "getVetoPctForWinnerProposal"],
                });
            }
        }

        return callRequest;
    }, [contracts, proposalsListLength]);

    // Pass callsRequests into your multicall hook (safe: it's a hook calling a hook)
    const multicallState = useMultiCall(callsRequests, {
        batchSize: 256,
        refetchInterval: refetchInterval,
        enabled: callsRequests.length > 0,
        scopeKey: ["contractOmocStatus"].join(":"),
    });

    return multicallState as unknown as ContractStatusOmocResult;
}
