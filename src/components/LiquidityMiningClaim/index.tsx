import "./Styles.scss";

import { useQueryClient } from "@tanstack/react-query";
import React, { Fragment, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { isAddress, zeroAddress } from "viem";

import { useWalletContext } from "../../context/Wallet";
import { TokenSettings } from "../../helpers/currencies";
import {
    AGENT_SIGNAL_VALUE_WEI,
    hasClaimedToday,
    truncateHash,
} from "../../helpers/incentives";
import { useProjectTranslation } from "../../helpers/translations";
import {
    useIncentivesAgent,
    useIncentivesBalance,
    useIncentivesClaims,
} from "../../hooks/useIncentives";
import Button from "../Button";
import { PrecisionNumbers } from "../PrecisionNumbers";
import PerformanceChart from "../Staking/performanceChart";
import LiquidityMiningClaims from "../Tables/LiquidityMiningClaims";

type ClaimStatus = "idle" | "sign" | "pending" | "success" | "error";

export default function LiquidityMiningClaim(): React.ReactElement {
    const { address, isConnected } = useWalletContext();
    // Clear transaction feedback when switching wallets or disconnecting.
    return (
        <LiquidityMiningClaimContent
            key={isConnected ? address : "disconnected"}
        />
    );
}

function LiquidityMiningClaimContent(): React.ReactElement {
    const { t, i18n } = useProjectTranslation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const {
        address,
        isConnected,
        isOnCorrectChain,
        interfaceTransferCoinbase,
        userBaseCoinBalance,
    } = useWalletContext();
    const wallet = isConnected ? address : undefined;
    const {
        data: agent,
        isLoading: agentLoading,
        error: agentError,
    } = useIncentivesAgent();
    const {
        data: balance,
        isLoading: balanceLoading,
        error: balanceError,
    } = useIncentivesBalance(wallet);
    const {
        claims,
        isLoading: claimsLoading,
        error: claimsError,
    } = useIncentivesClaims(wallet, 1, 20);
    const [status, setStatus] = useState<ClaimStatus>("idle");
    const [txHash, setTxHash] = useState("");
    const submitting = useRef(false);
    const dataError = !!(agentError || balanceError || claimsError);
    const validAgent =
        !!agent &&
        isAddress(agent.agentAddress) &&
        agent.agentAddress.toLowerCase() !== zeroAddress;
    const claimDisabled =
        !wallet ||
        !isOnCorrectChain ||
        !validAgent ||
        !balance ||
        balance.mocBalance <= 0n ||
        agentLoading ||
        balanceLoading ||
        claimsLoading ||
        dataError ||
        hasClaimedToday(claims) ||
        status === "sign" ||
        status === "pending" ||
        status === "success";

    const onClaim = async (): Promise<void> => {
        if (claimDisabled || submitting.current || !agent) return;
        submitting.current = true;
        setStatus("sign");
        setTxHash("");
        try {
            await interfaceTransferCoinbase(
                AGENT_SIGNAL_VALUE_WEI,
                agent.agentAddress,
                (hash) => {
                    setTxHash(hash);
                    setStatus("pending");
                },
                (receipt) => {
                    if (
                        !receipt ||
                        typeof receipt !== "object" ||
                        !("status" in receipt) ||
                        receipt.status !== "success"
                    ) {
                        throw new Error("Claim request transaction failed");
                    }
                    setStatus("success");
                    void queryClient.invalidateQueries({
                        queryKey: ["incentivesBalance", wallet],
                    });
                    void queryClient.invalidateQueries({
                        queryKey: ["incentivesClaims", wallet],
                    });
                    void userBaseCoinBalance.refetch();
                }
            );
        } catch (error: unknown) {
            console.error("LiquidityMiningClaim claim error:", error);
            setStatus("error");
        } finally {
            submitting.current = false;
        }
    };
    const statusLabels: Record<Exclude<ClaimStatus, "idle">, string> = {
        sign: t("staking.modal.StatusModal_Modal_TxStatus_sign"),
        pending: t("staking.modal.StatusModal_Modal_TxStatus_pending"),
        success: t("liquidityMining.cta.requestConfirmed"),
        error: t("staking.modal.StatusModal_Modal_TxStatus_failed"),
    };
    const explorerUrl = String(
        import.meta.env.REACT_APP_ENVIRONMENT_EXPLORER_URL || ""
    );
    const space = "\u00A0";

    return (
        <Fragment>
            <div className="section row-section">
                <div className="firstCardsGroup">
                    <div id="claimCard" className="layout-card">
                        <div className="layout-card-title">
                            <h1>{t("liquidityMining.cardTitle")}</h1>
                        </div>

                        <div className="cta-container">
                            <div className="cta-info-group">
                                <div className="cta-info-detail">
                                    {t("liquidityMining.cta.infoDetail")}
                                </div>
                                <div className="cta-info-summary">
                                    {wallet && balance && !balanceError
                                        ? PrecisionNumbers({
                                              amount: balance.mocBalance,
                                              token: TokenSettings("TG"),
                                              decimals: 6,
                                              i18n,
                                              compact: true,
                                              useNoLimit: true,
                                          })
                                        : "--"}
                                    {space}
                                    {t("liquidityMining.cta.infoSummary")}
                                </div>
                            </div>
                            <div className="cta-options-group">
                                <Button
                                    type="primary"
                                    className="button"
                                    disabled={claimDisabled}
                                    onClick={() => void onClaim()}
                                >
                                    {t("liquidityMining.cta.button")}
                                </Button>
                            </div>
                            {dataError && wallet ? (
                                <p role="alert">
                                    {t("liquidityMining.cta.loadError")}
                                </p>
                            ) : null}
                            {status !== "idle" ? (
                                <div
                                    className="cta-info-group"
                                    role="status"
                                    aria-live="polite"
                                >
                                    <div className="cta-info-summary">
                                        {statusLabels[status]}
                                    </div>
                                    {txHash ? (
                                        <div className="claimStatus__hash">
                                            {explorerUrl ? (
                                                <a
                                                    href={`${explorerUrl}/tx/${txHash}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    {truncateHash(txHash)}
                                                </a>
                                            ) : (
                                                truncateHash(txHash)
                                            )}
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                    </div>
                    <div id="performanceCard" className="layout-card">
                        <div className="layout-card-title">
                            <h1>{t("staking.performance.title")}</h1>
                        </div>
                        <div className="tab-content">
                            <div className="stakeCTA">
                                {t("liquidityMining.stakingCTA.explanation")}
                                <button
                                    className="button secondary"
                                    onClick={() => navigate("/staking")}
                                >
                                    {t("liquidityMining.stakingCTA.button")}
                                </button>
                            </div>
                            <PerformanceChart />
                        </div>
                    </div>
                </div>
                <div className="secondCardsGroup">
                    <LiquidityMiningClaims />
                </div>
            </div>
        </Fragment>
    );
}
