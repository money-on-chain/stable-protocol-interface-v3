import "./Styles.scss";

import React, { useMemo } from "react";
import { formatUnits } from "viem";

import { useWalletContext } from "../../../context/Wallet";
import { useProjectTranslation } from "../../../helpers/translations";
import type { RegisteredOracleInfo } from "../../../hooks/useRegisteredOracles";
import CardHeaderMetrics from "../../CardHeaderMetrics";
import CopyAddress from "../../CopyAddress";
import DataTable, { type DataTableColumn } from "../../Tables/DataTable";

export default function RegisteredOracles(): React.ReactElement {
    const { i18n, t } = useProjectTranslation();
    const { registeredOracles, address, vestingAddress } = useWalletContext();
    // When vesting is in use, "my oracle" is registered under the vesting
    // contract's account, not the connected wallet.
    const ownAddress = vestingAddress ?? address;
    const sortedOracles = useMemo(
        () =>
            [...registeredOracles.data].sort((a, b) =>
                b.stake > a.stake ? 1 : b.stake < a.stake ? -1 : 0
            ),
        [registeredOracles.data]
    );
    const totalStake = registeredOracles.data.reduce(
        (total, oracle) => total + oracle.stake,
        0n
    );
    const formattedTotalStake = Number(
        formatUnits(totalStake, 18)
    ).toLocaleString(i18n.language, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    const columns: DataTableColumn<RegisteredOracleInfo>[] = [
        {
            header: "#",
            id: "rank",
            width: 40,
            render: (row) => sortedOracles.indexOf(row) + 1,
        },
        {
            header: t("oracles.registeredOracles.table.owner"),
            id: "owner",
            render: ({ owner }) => <CopyAddress address={owner} />,
        },
        {
            header: t("oracles.registeredOracles.table.oracleAddress"),
            id: "oracleAddr",
            render: ({ oracleAddr }) => <CopyAddress address={oracleAddr} />,
        },
        {
            header: t("oracles.registeredOracles.table.url"),
            id: "url",
            render: (row) => row.url,
        },
        {
            header: t("oracles.registeredOracles.table.stake"),
            id: "stake",
            align: "right",
            render: ({ stake }) =>
                Number(formatUnits(stake, 18)).toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                }),
        },
        {
            header: t("oracles.registeredOracles.table.subscribedPairs"),
            id: "subscribedPairs",
            render: ({ subscribedPairs: pairs }) =>
                pairs.length > 0 ? (
                    <div className="registeredOracles__pairs">
                        {pairs.map((pairName) => (
                            <span
                                className="registeredOracles__pair"
                                key={pairName}
                            >
                                {t(`oracles.coinpair.pairMask.${pairName}`, {
                                    defaultValue: pairName,
                                })}
                            </span>
                        ))}
                    </div>
                ) : (
                    <span className="registeredOracles__noPairs">
                        {t("oracles.registeredOracles.table.noPairs")}
                    </span>
                ),
        },
    ];

    return (
        <div className="layout-card registeredOracles">
            <div className="registeredOracles__header">
                <div className="layout-card-title">
                    <h1>{t("oracles.registeredOracles.cardTitle")}</h1>
                </div>
                <CardHeaderMetrics
                    items={[
                        {
                            label: t(
                                "oracles.registeredOracles.totalStakeLabel"
                            ),
                            value: `${formattedTotalStake} MOC`,
                        },
                    ]}
                />
            </div>
            <DataTable<RegisteredOracleInfo>
                className="registeredOracles__table"
                rowKey={(row) => row.owner}
                columns={columns}
                items={sortedOracles}
                loading={registeredOracles.isLoading}
                pagination={false}
                testId="registered-oracles-table"
                label={t("oracles.registeredOracles.cardTitle")}
                loadingText={t("common.dataTable.loading")}
                rowClassName={(row) =>
                    ownAddress &&
                    row.owner.toLowerCase() === ownAddress.toLowerCase()
                        ? "registeredOracles__row--own"
                        : ""
                }
                emptyText={t("oracles.registeredOracles.table.empty")}
            />
        </div>
    );
}
