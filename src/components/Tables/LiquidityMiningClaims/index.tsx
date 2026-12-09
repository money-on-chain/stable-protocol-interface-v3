import "./Styles.scss";

import React, { useState } from "react";
import Moment from "react-moment";

import { useWalletContext } from "../../../context/Wallet";
import { TokenSettings } from "../../../helpers/currencies";
import date from "../../../helpers/date";
import type { IncentiveClaimStatus } from "../../../helpers/incentives";
import { claimStatus } from "../../../helpers/incentives";
import { useProjectTranslation } from "../../../helpers/translations";
import { useIncentivesClaims } from "../../../hooks/useIncentives";
import { API_INCENTIVES_BASE } from "../../../services/apiConfig";
import { PrecisionNumbers } from "../../PrecisionNumbers";
import DataTable from "../DataTable";

const PAGE_SIZE = 10;

export default function LiquidityMiningClaims(): React.ReactElement {
    const { t, i18n } = useProjectTranslation();
    const { address, isConnected } = useWalletContext();
    const wallet = isConnected ? address : undefined;
    const [selection, setSelection] = useState({ wallet, page: 1 });
    const page = selection.wallet === wallet ? selection.page : 1;
    const { claims, hasNextPage, isLoading, error } = useIncentivesClaims(
        wallet,
        page,
        PAGE_SIZE
    );
    const statusKeys: Record<IncentiveClaimStatus, string> = {
        sent: "statusReceived",
        confirming: "statusConfirming",
        processing: "statusInProgress",
        failed: "statusFailed",
        unknown: "statusUnknown",
    };
    // The API supplies no total; a full page may have a following page.
    const total = hasNextPage
        ? page * PAGE_SIZE + 1
        : (page - 1) * PAGE_SIZE + Math.max(claims.length, page > 1 ? 1 : 0);
    const tableData = claims.map((claim, index) => ({
        key: `${claim.creationUnix}-${claim.hash ?? claim.sentHash ?? index}`,
        renderRow: (
            <div className="renderRow">
                <div className="date">
                    <Moment
                        unix
                        format={
                            i18n.language === "en" ? date.DATE_EN : date.DATE_ES
                        }
                    >
                        {claim.creationUnix}
                    </Moment>
                </div>
                <div className="amount">
                    {PrecisionNumbers({
                        amount: claim.mocs,
                        token: TokenSettings("TG"),
                        decimals: 6,
                        i18n,
                        compact: true,
                        useNoLimit: true,
                    })}
                </div>
                <div className="event">
                    {t("liquidityMining.claimsTable.claimEvent")}
                </div>
                <div className="status">
                    {t(
                        `liquidityMining.claimsTable.${statusKeys[claimStatus(claim.state, claim.result)]}`
                    )}
                </div>
            </div>
        ),
    }));
    const unavailable = !API_INCENTIVES_BASE || !!error;
    const emptyText = !wallet ? (
        t("liquidityMining.claimsTable.connectWallet")
    ) : unavailable ? (
        <span role="alert">{t("liquidityMining.claimsTable.loadError")}</span>
    ) : (
        t("operations.empty")
    );

    return (
        <div className="layout-card liquidityMiningClaims">
            <div className="layout-card-title">
                <h1>{t("liquidityMining.cardTitle")}</h1>
            </div>
            <div className="liquidityMiningClaims__viewport">
                <div className="renderHeader">
                    <div className="date">
                        {t("liquidityMining.claimsTable.date")}
                    </div>
                    <div className="amount">
                        {t("liquidityMining.claimsTable.amount")}
                    </div>
                    <div className="event">
                        {t("liquidityMining.claimsTable.event")}
                    </div>
                    <div className="status">
                        {t("liquidityMining.claimsTable.status")}
                    </div>
                </div>
                {wallet && unavailable && tableData.length > 0 ? (
                    <p role="alert">
                        {t("liquidityMining.claimsTable.loadError")}
                    </p>
                ) : null}
                <DataTable
                    className="liquidity-mining-claims-table"
                    testId="liquidity-mining-claims-table"
                    label={t("liquidityMining.cardTitle")}
                    emptyText={emptyText}
                    loading={!!wallet && isLoading}
                    loadingText={t("common.dataTable.loading")}
                    resetKey={wallet}
                    key={wallet ?? "disconnected"}
                    items={tableData}
                    rowKey={(item) => item.key}
                    renderRow={(item) => item.renderRow}
                    pagination={{
                        pageSize: PAGE_SIZE,
                        remote: {
                            page,
                            total,
                            onChange: (page) => setSelection({ wallet, page }),
                        },
                        labels: {
                            navigation: t("common.dataTable.pagination"),
                            previous: t("common.dataTable.previous"),
                            next: t("common.dataTable.next"),
                            page: (page) =>
                                t("common.dataTable.page", { page }),
                            range: (first, last, total) =>
                                t("common.dataTable.range", {
                                    first,
                                    last,
                                    total,
                                }),
                            summary: (page, total) =>
                                t("common.dataTable.summary", { page, total }),
                        },
                    }}
                />
            </div>
        </div>
    );
}
