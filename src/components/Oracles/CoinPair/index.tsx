import "./Styles.scss";

import React, { useMemo, useState } from "react";
import { formatUnits, parseUnits } from "viem";

import { useWalletContext } from "../../../context/Wallet";
import { ConvertAmount } from "../../../helpers/currencies";
import { WAD, wadMul } from "../../../helpers/precision";
import { useProjectTranslation } from "../../../helpers/translations";
import type {
    CoinPairOracleInfo,
    CoinPairPriceStatus,
    CoinPairRoundInfo,
} from "../../../hooks/useCoinPairOracles";
import { useCoinPairOracles } from "../../../hooks/useCoinPairOracles";
import type { OracleCoinPairInfo } from "../../../hooks/useOracleCoinPairs";
import type { RegisteredOracleInfo } from "../../../hooks/useRegisteredOracles";
import CardHeaderMetrics, {
    type CardHeaderMetric,
} from "../../CardHeaderMetrics";
import CopyAddress from "../../CopyAddress";
import InlineWarning from "../../InlineWarning";
import OperationStatusModal from "../../Modals/OperationStatusModal/OperationStatusModal";
import DataTable, { type DataTableColumn } from "../../Tables/DataTable";
import Tooltip from "../../Tooltip";

interface OperationModalInfo {
    operationStatus: string;
    txHash: string;
}

// The oracle reward token distributed on round close (RoundManager.token) is
// the protocol's MOC token — same token wired as "TG" everywhere else in
// this dapp. moc-v1 exposes its USD price as a flat field; v3-style flavors
// (roc) derive it via ConvertAmount, same split TokenPriceStrip uses.
const IS_MOC_V1 =
    import.meta.env.REACT_APP_ENVIRONMENT_APP_PROJECT === "moc-v1";

// Not derived from any contract value — RBTC gas cost isn't an on-chain
// parameter. This is a conservative "you're basically out of gas to publish
// a price" floor, not a precise estimate of one publish tx's real cost.
const LOW_GAS_THRESHOLD = parseUnits("0.001", 18);

type OracleIssue = "unsubscribed" | "zeroStake" | "lowGas";

interface CoinPairOracleRow extends CoinPairOracleInfo {
    // Undefined until the registered-oracles list has loaded.
    gas: bigint | undefined;
    issues: OracleIssue[];
}

// Stake/gas are only judged once the registered-oracles data is available, so
// a balance that hasn't loaded yet is never reported as an issue.
function getOracleIssues(
    oracle: CoinPairOracleInfo,
    registered: RegisteredOracleInfo | undefined
): OracleIssue[] {
    const issues: OracleIssue[] = [];
    if (!oracle.isSubscribed) issues.push("unsubscribed");
    if (registered?.stake === 0n) issues.push("zeroStake");
    if (registered && registered.gas < LOW_GAS_THRESHOLD) issues.push("lowGas");
    return issues;
}

function formatDurationParts(totalSeconds: number): string {
    const safeSeconds = Math.max(0, totalSeconds);
    const days = Math.floor(safeSeconds / 86_400);
    const hours = Math.floor((safeSeconds % 86_400) / 3_600);
    const minutes = Math.floor((safeSeconds % 3_600) / 60);
    const parts: string[] = [];
    if (days > 0) parts.push(`${days}d`);
    if (days > 0 || hours > 0) parts.push(`${hours}h`);
    parts.push(`${minutes}m`);
    return parts.join(" ");
}

export default function CoinPair(): React.ReactElement {
    const { t } = useProjectTranslation();
    const {
        oracleCoinPairs,
        interfaceOracleSubscribeCoinPair,
        interfaceOracleUnsubscribeCoinPair,
        interfaceOracleSwitchRound,
        userOmocBalance,
        contractStatusOmoc,
        contractProtocolStatus,
        displayPricesV1,
        registeredOracles,
        publicClient,
        contractsAddress,
        address,
        vestingAddress,
        userVesting,
        isVestingLoaded,
    } = useWalletContext();

    // When vesting is in use, "our oracle" is registered under the vesting
    // contract's account, not the connected wallet — same rule
    // RegisteredOracles' row highlight follows.
    const ownAddress = vestingAddress ?? address;

    const mocUsdPrice = IS_MOC_V1
        ? displayPricesV1.mocUsd
        : ConvertAmount(contractProtocolStatus, "TG", "USD", WAD, 0);

    // When vesting is in use, the oracle is registered and staked under the
    // vesting contract's account, not the connected wallet — same rule
    // OracleSetup follows for its own stakingInfo/registration checks.
    const stakingInfo =
        isVestingLoaded() && userVesting.data
            ? userVesting.data.vestingmachine?.staking
            : userOmocBalance.data?.stakingmachine;
    const isOracleRegistered = stakingInfo?.isOracleRegistered ?? false;
    const isRegistrationKnown =
        typeof stakingInfo?.isOracleRegistered === "boolean";

    const currentStake = stakingInfo?.getBalance;
    const minCPSubscriptionStake =
        contractStatusOmoc.data?.oraclemanager?.getMinCPSubscriptionStake;
    const isStakeKnown =
        typeof currentStake === "bigint" &&
        typeof minCPSubscriptionStake === "bigint";
    const hasEnoughStake =
        !isStakeKnown || currentStake >= minCPSubscriptionStake;

    const [pendingPair, setPendingPair] = useState<`0x${string}` | null>(null);
    const [switchingPair, setSwitchingPair] = useState<`0x${string}` | null>(
        null
    );
    const [exploringPair, setExploringPair] =
        useState<OracleCoinPairInfo | null>(null);

    const coinPairOracles = useCoinPairOracles(
        publicClient,
        exploringPair?.coinPairPriceAddress,
        registeredOracles.data,
        contractsAddress?.StakingMachine,
        exploringPair?.pairRaw
    );
    // Stake and gas come from the shared registered-oracles query, looked up
    // here so they stay current as that query refetches.
    const registeredByOwner = useMemo(
        () =>
            new Map(
                registeredOracles.data.map((oracle) => [
                    oracle.owner.toLowerCase(),
                    oracle,
                ])
            ),
        [registeredOracles.data]
    );
    // Healthy oracles first, the ones with issues at the bottom; by points
    // within each group.
    const sortedCoinPairOracles = useMemo(
        () =>
            coinPairOracles.data
                .map((oracle): CoinPairOracleRow => {
                    const registered = registeredByOwner.get(
                        oracle.owner.toLowerCase()
                    );
                    return {
                        ...oracle,
                        stake: registered?.stake ?? oracle.stake,
                        gas: registered?.gas,
                        issues: getOracleIssues(oracle, registered),
                    };
                })
                .sort((a, b) => {
                    const byIssues =
                        Number(a.issues.length > 0) -
                        Number(b.issues.length > 0);
                    if (byIssues !== 0) return byIssues;
                    return b.points > a.points
                        ? 1
                        : b.points < a.points
                          ? -1
                          : 0;
                }),
        [coinPairOracles.data, registeredByOwner]
    );
    const [operationModalInfo, setOperationModalInfo] =
        useState<OperationModalInfo>({
            operationStatus: "",
            txHash: "",
        });
    const [isOperationModalVisible, setIsOperationModalVisible] =
        useState<boolean>(false);
    const expiredPriceCount = oracleCoinPairs.data.filter(
        (pair) => pair.isPriceContract && !pair.priceIsValid
    ).length;

    const onToggleSubscription = async (
        row: OracleCoinPairInfo
    ): Promise<void> => {
        setPendingPair(row.pairRaw);
        setOperationModalInfo({ operationStatus: "sign", txHash: "" });
        setIsOperationModalVisible(true);

        const onTransaction = (txHash: string): void => {
            setOperationModalInfo({ operationStatus: "pending", txHash });
        };
        const onReceipt = (): void => {
            setOperationModalInfo((prev) => ({
                ...prev,
                operationStatus: "success",
            }));
        };
        const onError = (error: unknown): void => {
            console.error("Coin pair subscription error!...:", error);
            setOperationModalInfo((prev) => ({
                ...prev,
                operationStatus: "error",
            }));
        };

        const action = row.isSubscribed
            ? interfaceOracleUnsubscribeCoinPair
            : interfaceOracleSubscribeCoinPair;

        await action(row.pairRaw, onTransaction, onReceipt, onError)
            .then(() => {
                void oracleCoinPairs.refetch();
            })
            .catch((error) => {
                console.error(error);
                setOperationModalInfo((prev) => ({
                    ...prev,
                    operationStatus: "error",
                }));
            })
            .finally(() => {
                setPendingPair(null);
            });
    };

    // Mirrors RoundInfoLib.isReadyToSwitch on-chain: round 0 (never started)
    // is always switchable; otherwise the lock period must have elapsed.
    const canSwitchRound = (roundInfo: CoinPairRoundInfo | null): boolean => {
        if (!roundInfo) return false;
        if (roundInfo.round === 0n) return true;
        const now = BigInt(Math.floor(Date.now() / 1000));
        return roundInfo.lockPeriodTimestamp <= now;
    };

    const onSwitchRound = async (row: OracleCoinPairInfo): Promise<void> => {
        setSwitchingPair(row.pairRaw);
        setOperationModalInfo({ operationStatus: "sign", txHash: "" });
        setIsOperationModalVisible(true);

        const onTransaction = (txHash: string): void => {
            setOperationModalInfo({ operationStatus: "pending", txHash });
        };
        const onReceipt = (): void => {
            setOperationModalInfo((prev) => ({
                ...prev,
                operationStatus: "success",
            }));
        };
        const onError = (error: unknown): void => {
            console.error("Switch round error!...:", error);
            setOperationModalInfo((prev) => ({
                ...prev,
                operationStatus: "error",
            }));
        };

        await interfaceOracleSwitchRound(
            row.coinPairPriceAddress,
            onTransaction,
            onReceipt,
            onError
        )
            .then(() => {
                void coinPairOracles.refetch();
                void oracleCoinPairs.refetch();
            })
            .catch((error) => {
                console.error(error);
                setOperationModalInfo((prev) => ({
                    ...prev,
                    operationStatus: "error",
                }));
            })
            .finally(() => {
                setSwitchingPair(null);
            });
    };

    const columns: DataTableColumn<OracleCoinPairInfo>[] = [
        {
            header: "",
            id: "explore",
            width: 44,
            render: (row) => {
                const isExpanded = exploringPair?.pairRaw === row.pairRaw;

                return (
                    <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={t("oracles.coinpair.table.exploreButton")}
                        className="coinPair__expandToggle"
                        onClick={() =>
                            setExploringPair(isExpanded ? null : row)
                        }
                        data-testid={`coinpair-explore-${row.pairName}`}
                    >
                        <span
                            className={`coinPair__expandIcon coinPair__expandIcon--${
                                isExpanded ? "collapse" : "expand"
                            }`}
                            aria-hidden="true"
                        />
                    </button>
                );
            },
        },
        {
            header: t("oracles.coinpair.table.pair"),
            id: "pairName",
            render: ({ pairName }) =>
                t(`oracles.coinpair.pairMask.${pairName}`, {
                    defaultValue: pairName,
                }),
        },
        {
            header: t("oracles.coinpair.table.price"),
            id: "price",
            align: "right",
            render: (row) => {
                if (!row.isPriceContract) {
                    return (
                        <span
                            className="coinPair__price--stale"
                            title={t("oracles.coinpair.table.notPriceFeed")}
                        >
                            {t("oracles.coinpair.table.priceNotApplicable")}
                        </span>
                    );
                }

                if (!row.priceIsValid) {
                    return (
                        <span
                            className="coinPair__price--stale"
                            title={t("oracles.coinpair.table.priceStale")}
                        >
                            {t("oracles.coinpair.table.priceNotAvailable")}
                        </span>
                    );
                }

                const formattedPrice = Number(
                    formatUnits(row.price, 18)
                ).toLocaleString(undefined, { maximumFractionDigits: 4 });

                return <span>{formattedPrice}</span>;
            },
        },
        {
            header: t("oracles.coinpair.table.capacity"),
            id: "capacity",
            align: "right",
            render: (row) => (
                <span>
                    {row.subscribedCount} / {row.maxSubscribedOracles}
                </span>
            ),
        },
        {
            header: t("oracles.coinpair.table.status"),
            id: "isSubscribed",
            render: ({ isSubscribed }) => (
                <span
                    className={
                        isSubscribed
                            ? "coinPair__status coinPair__status--subscribed"
                            : "coinPair__status coinPair__status--notSubscribed"
                    }
                >
                    {isSubscribed
                        ? t("oracles.coinpair.table.subscribed")
                        : t("oracles.coinpair.table.notSubscribed")}
                </span>
            ),
        },
        {
            header: t("oracles.coinpair.table.action"),
            id: "action",
            render: (row) => {
                const notRegistered =
                    isRegistrationKnown && !isOracleRegistered;
                const insufficientStake = !row.isSubscribed && !hasEnoughStake;
                const disabledReason = notRegistered
                    ? t("oracles.coinpair.notRegisteredWarning")
                    : insufficientStake
                      ? t("oracles.coinpair.insufficientStakeWarning", {
                            minStake: formatUnits(
                                minCPSubscriptionStake ?? 0n,
                                18
                            ),
                        })
                      : null;

                const button = (
                    <button
                        type="button"
                        className={
                            row.isSubscribed
                                ? "button--compact button--compact--secondary"
                                : "button--compact"
                        }
                        disabled={
                            pendingPair === row.pairRaw ||
                            notRegistered ||
                            insufficientStake
                        }
                        onClick={() => void onToggleSubscription(row)}
                        data-testid={`coinpair-toggle-${row.pairName}`}
                    >
                        {row.isSubscribed
                            ? t("oracles.coinpair.table.unsubscribeButton")
                            : t("oracles.coinpair.table.subscribeButton")}
                    </button>
                );

                return disabledReason ? (
                    <span
                        className="coinPair__actionHint"
                        title={disabledReason}
                    >
                        {button}
                    </span>
                ) : (
                    button
                );
            },
        },
    ];

    const coinPairOraclesColumns: DataTableColumn<CoinPairOracleRow>[] = [
        {
            header: "#",
            id: "rank",
            width: 40,
            render: (row) => sortedCoinPairOracles.indexOf(row) + 1,
        },
        {
            header: t("oracles.coinpair.explore.owner"),
            id: "owner",
            width: 160,
            render: ({ owner }) => <CopyAddress address={owner} />,
        },
        {
            header: t("oracles.coinpair.explore.oracleAddress"),
            id: "oracleAddr",
            width: 160,
            render: ({ oracleAddr }) => <CopyAddress address={oracleAddr} />,
        },
        {
            header: t("oracles.coinpair.explore.stake"),
            id: "stake",
            align: "right",
            width: 150,
            className: "coinPair__numberCell",
            render: ({ stake }) =>
                Number(formatUnits(stake, 18)).toLocaleString(undefined, {
                    maximumFractionDigits: 4,
                }),
        },
        {
            header: t("oracles.coinpair.explore.gas"),
            id: "gas",
            align: "right",
            width: 100,
            className: "coinPair__numberCell",
            render: ({ gas, issues }) =>
                gas === undefined ? (
                    "—"
                ) : (
                    <span
                        className={
                            issues.includes("lowGas")
                                ? "coinPair__gas--low"
                                : ""
                        }
                    >
                        {Number(formatUnits(gas, 18)).toLocaleString(
                            undefined,
                            { maximumFractionDigits: 6 }
                        )}
                    </span>
                ),
        },
        {
            header: t("oracles.coinpair.explore.points"),
            id: "points",
            align: "right",
            width: 72,
            render: ({ points }) => points.toString(),
        },
        {
            header: t("oracles.coinpair.explore.inRound"),
            id: "selectedInCurrentRound",
            align: "center",
            width: 104,
            render: ({ selectedInCurrentRound }) => (
                <span
                    className={`coinPair__detailTag coinPair__detailTag--${
                        selectedInCurrentRound ? "positive" : "negative"
                    }`}
                >
                    {selectedInCurrentRound
                        ? t("oracles.coinpair.explore.inRoundYes")
                        : t("oracles.coinpair.explore.inRoundNo")}
                </span>
            ),
        },
        {
            header: t("oracles.coinpair.explore.missedRounds"),
            id: "missedSignatureRounds",
            render: ({ missedSignatureRounds }) => {
                const max = coinPairOracles.maxMissedSigRounds;
                if (max === 0n) {
                    return (
                        <span className="coinPair__missedRounds--disabled">
                            {t(
                                "oracles.coinpair.explore.autoUnsubscribeDisabled"
                            )}
                        </span>
                    );
                }

                const tone =
                    missedSignatureRounds >= max
                        ? "negative"
                        : missedSignatureRounds > 0n
                          ? "warning"
                          : "positive";

                return (
                    <span
                        className={`coinPair__detailTag coinPair__detailTag--${tone}`}
                    >
                        {missedSignatureRounds.toString()} / {max.toString()}
                    </span>
                );
            },
        },
        {
            header: t("oracles.coinpair.explore.issues"),
            id: "issues",
            render: ({ issues }) =>
                issues.length === 0 ? (
                    "—"
                ) : (
                    <div className="coinPair__issues">
                        {issues.map((issue) => (
                            <Tooltip
                                key={issue}
                                title={t(
                                    `oracles.coinpair.explore.issue.${issue}Hint`
                                )}
                            >
                                <span className="coinPair__detailTag coinPair__detailTag--warning">
                                    {t(
                                        `oracles.coinpair.explore.issue.${issue}`
                                    )}
                                </span>
                            </Tooltip>
                        ))}
                    </div>
                ),
        },
    ];

    const getRoundMetrics = (
        roundInfo: CoinPairRoundInfo | null
    ): CardHeaderMetric[] => {
        if (!roundInfo) {
            return [
                {
                    label: t("oracles.coinpair.explore.roundLabel"),
                    value: "…",
                },
                {
                    label: t("oracles.coinpair.explore.statusLabel"),
                    value: "…",
                },
            ];
        }

        // Oracles working in this round without issues, out of the round's
        // slots. Unknown until stake/gas have loaded, or it would overcount.
        const healthyCount = sortedCoinPairOracles.filter(
            ({ selectedInCurrentRound, issues }) =>
                selectedInCurrentRound && issues.length === 0
        ).length;
        const healthyMetric: CardHeaderMetric = {
            label: t("oracles.coinpair.explore.healthyLabel"),
            value: `${registeredOracles.data.length > 0 ? healthyCount : "…"} / ${roundInfo.maxOraclesPerRound.toString()}`,
        };
        const totalPointsMetric: CardHeaderMetric = {
            label: t("oracles.coinpair.explore.totalPointsLabel"),
            value: roundInfo.totalPoints.toString(),
        };

        if (roundInfo.round === 0n) {
            return [
                {
                    label: t("oracles.coinpair.explore.roundLabel"),
                    value: "0",
                },
                {
                    label: t("oracles.coinpair.explore.statusLabel"),
                    value: t("oracles.coinpair.explore.roundNotStartedValue"),
                },
                healthyMetric,
                totalPointsMetric,
            ];
        }

        const round = roundInfo.round.toString();
        const now = BigInt(Math.floor(Date.now() / 1000));
        if (roundInfo.lockPeriodTimestamp <= now) {
            return [
                {
                    label: t("oracles.coinpair.explore.roundLabel"),
                    value: round,
                },
                {
                    label: t("oracles.coinpair.explore.statusLabel"),
                    value: t("oracles.coinpair.explore.roundReadyValue"),
                },
                healthyMetric,
                totalPointsMetric,
            ];
        }

        const secondsLeft = Number(roundInfo.lockPeriodTimestamp - now);

        return [
            {
                label: t("oracles.coinpair.explore.roundLabel"),
                value: round,
            },
            {
                label: t("oracles.coinpair.explore.endsInLabel"),
                value: formatDurationParts(secondsLeft),
            },
            healthyMetric,
            totalPointsMetric,
        ];
    };

    const getAvailableRewardValue = (
        availableRewardFees: bigint,
        mocPriceUsd: bigint
    ): React.ReactNode => {
        const moc = Number(formatUnits(availableRewardFees, 18)).toLocaleString(
            undefined,
            { maximumFractionDigits: 4 }
        );

        if (mocPriceUsd <= 0n) {
            return (
                <span className="coinPair__rewardValue">
                    <span className="coinPair__rewardAmount">
                        <span className="coinPair__rewardNumber">{moc}</span>
                    </span>
                </span>
            );
        }

        const usd = Number(
            formatUnits(wadMul(availableRewardFees, mocPriceUsd), 18)
        ).toLocaleString(undefined, { maximumFractionDigits: 2 });

        return (
            <span className="coinPair__rewardValue">
                <span className="coinPair__rewardAmount">
                    <span className="coinPair__rewardNumber">{moc}</span>
                </span>
                <span className="coinPair__rewardUsd">≈ {usd} USD</span>
            </span>
        );
    };

    const getPriceMetrics = (
        priceStatus: CoinPairPriceStatus
    ): CardHeaderMetric[] => {
        const lastPublishedValue =
            priceStatus.lastPublishedAgoSeconds === null
                ? t("oracles.coinpair.explore.neverPublishedValue")
                : t("oracles.coinpair.explore.agoValue", {
                      time: formatDurationParts(
                          priceStatus.lastPublishedAgoSeconds
                      ),
                  });

        const expiresValue =
            priceStatus.expiresInSeconds === null
                ? t("oracles.coinpair.explore.neverPublishedValue")
                : priceStatus.expiresInSeconds >= 0
                  ? t("oracles.coinpair.explore.expiresInValue", {
                        time: formatDurationParts(priceStatus.expiresInSeconds),
                    })
                  : t("oracles.coinpair.explore.expiredAgoValue", {
                        time: formatDurationParts(
                            Math.abs(priceStatus.expiresInSeconds)
                        ),
                    });

        return [
            {
                label: t("oracles.coinpair.explore.lastPublishedLabel"),
                value: lastPublishedValue,
            },
            {
                label: t("oracles.coinpair.explore.expiresLabel"),
                value: expiresValue,
            },
        ];
    };

    return (
        <div className="layout-card coinPair">
            <div className="coinPair__header">
                <div className="layout-card-title">
                    <h1>{t("oracles.coinpair.cardTitle")}</h1>
                </div>
                <CardHeaderMetrics
                    items={[
                        {
                            label: t("oracles.coinpair.totalPairsLabel"),
                            value: oracleCoinPairs.data.length,
                        },
                        {
                            label: t("oracles.coinpair.expiredPricesLabel"),
                            value: expiredPriceCount,
                        },
                    ]}
                />
            </div>
            {isRegistrationKnown && !isOracleRegistered && (
                <InlineWarning className="coinPair__warning">
                    {t("oracles.coinpair.notRegisteredWarning")}
                </InlineWarning>
            )}
            {isRegistrationKnown &&
                isOracleRegistered &&
                isStakeKnown &&
                !hasEnoughStake && (
                    <InlineWarning className="coinPair__warning">
                        {t("oracles.coinpair.insufficientStakeWarning", {
                            minStake: formatUnits(
                                minCPSubscriptionStake ?? 0n,
                                18
                            ),
                        })}
                    </InlineWarning>
                )}
            <DataTable<OracleCoinPairInfo>
                className="coinPair__subscriptionsTable"
                rowKey={(row) => row.pairRaw}
                columns={columns}
                items={oracleCoinPairs.data}
                loading={oracleCoinPairs.isLoading}
                pagination={false}
                rowClassName={(row) =>
                    exploringPair?.pairRaw === row.pairRaw
                        ? "coinPair__row--expanded"
                        : ""
                }
                testId="coinpair-subscriptions-table"
                label={t("oracles.coinpair.cardTitle")}
                loadingText={t("common.dataTable.loading")}
                expandedRow={{
                    isExpanded: (row) => exploringPair?.pairRaw === row.pairRaw,
                    render: (row) => {
                        const pair = t(
                            `oracles.coinpair.pairMask.${row.pairName}`,
                            { defaultValue: row.pairName }
                        );
                        const roundMetrics = getRoundMetrics(
                            coinPairOracles.roundInfo
                        );
                        const priceMetrics = getPriceMetrics(
                            coinPairOracles.priceStatus
                        );
                        const availableRewardMetric: CardHeaderMetric = {
                            label: t(
                                "oracles.coinpair.explore.availableRewardFeesLabel"
                            ),
                            value: getAvailableRewardValue(
                                coinPairOracles.availableRewardFees,
                                mocUsdPrice
                            ),
                        };

                        return (
                            <div className="coinPair__expanded">
                                <div
                                    className={`coinPair__expandedHeader ${
                                        roundMetrics.length < 4
                                            ? "coinPair__expandedHeader--compact"
                                            : ""
                                    }`}
                                >
                                    <div className="coinPair__expandedIdentity">
                                        <div className="coinPair__expandedLabel">
                                            {t(
                                                "oracles.coinpair.explore.subtitle"
                                            )}
                                        </div>
                                        <div className="coinPair__expandedTitle">
                                            {pair}
                                        </div>
                                    </div>
                                    {!coinPairOracles.isLoading && (
                                        <div className="coinPair__headlineMetric">
                                            <span
                                                className="coinPair__switchRoundHint"
                                                title={
                                                    canSwitchRound(
                                                        coinPairOracles.roundInfo
                                                    )
                                                        ? undefined
                                                        : t(
                                                              "oracles.coinpair.explore.switchRoundNotReady"
                                                          )
                                                }
                                            >
                                                <button
                                                    type="button"
                                                    className="button--compact button--compact--secondary coinPair__switchRoundButton"
                                                    disabled={
                                                        switchingPair ===
                                                            row.pairRaw ||
                                                        !canSwitchRound(
                                                            coinPairOracles.roundInfo
                                                        )
                                                    }
                                                    onClick={() =>
                                                        void onSwitchRound(row)
                                                    }
                                                    data-testid={`coinpair-switchround-${row.pairName}`}
                                                >
                                                    {t(
                                                        "oracles.coinpair.explore.switchRoundButton"
                                                    )}
                                                </button>
                                            </span>
                                            <CardHeaderMetrics
                                                items={roundMetrics.slice(0, 1)}
                                                size="primary"
                                            />
                                        </div>
                                    )}
                                </div>
                                {!coinPairOracles.isLoading && (
                                    <div
                                        className={`coinPair__metricsDashboard ${
                                            roundMetrics.length < 4
                                                ? "coinPair__metricsDashboard--compact"
                                                : ""
                                        }`}
                                    >
                                        <div className="coinPair__metricGroup coinPair__metricGroup--round">
                                            <CardHeaderMetrics
                                                items={roundMetrics.slice(1)}
                                                size="secondary"
                                            />
                                        </div>
                                        <div className="coinPair__metricGroup coinPair__metricGroup--price">
                                            <CardHeaderMetrics
                                                items={priceMetrics}
                                                size="secondary"
                                            />
                                        </div>
                                        <div className="coinPair__metricGroup coinPair__metricGroup--reward">
                                            <CardHeaderMetrics
                                                items={[availableRewardMetric]}
                                                size="secondary"
                                            />
                                        </div>
                                    </div>
                                )}
                                {coinPairOracles.isLoading ? (
                                    <div
                                        className="coinPair__detailLoading"
                                        role="status"
                                        aria-live="polite"
                                    >
                                        <span
                                            className="icon-tx-waiting coinPair__detailLoadingIcon"
                                            aria-hidden="true"
                                        />
                                        <div className="coinPair__detailLoadingBody">
                                            <div className="coinPair__detailLoadingText">
                                                {t(
                                                    "oracles.coinpair.explore.loadingDetails"
                                                )}
                                            </div>
                                            <div
                                                className="coinPair__detailSkeleton"
                                                aria-hidden="true"
                                            >
                                                <span />
                                                <span />
                                                <span />
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <DataTable<CoinPairOracleRow>
                                        className="coinPair__oraclesTable"
                                        rowKey={(row) => row.owner}
                                        columns={coinPairOraclesColumns}
                                        items={sortedCoinPairOracles}
                                        groupHeader={(oracleRow, previous) =>
                                            oracleRow.issues.length > 0 &&
                                            !previous?.issues.length
                                                ? t(
                                                      "oracles.coinpair.explore.attentionTitle"
                                                  )
                                                : null
                                        }
                                        pagination={false}
                                        rowClassName={(oracleRow) =>
                                            ownAddress &&
                                            oracleRow.owner.toLowerCase() ===
                                                ownAddress.toLowerCase()
                                                ? "coinPair__oracleRow--own"
                                                : ""
                                        }
                                        testId="coinpair-oracles-table"
                                        label={t(
                                            "oracles.coinpair.explore.subtitle"
                                        )}
                                        emptyText={t(
                                            "oracles.coinpair.explore.empty"
                                        )}
                                    />
                                )}
                            </div>
                        );
                    },
                }}
                emptyText={t("oracles.coinpair.table.empty")}
            />
            {isOperationModalVisible && (
                <OperationStatusModal
                    visible={isOperationModalVisible}
                    onCancel={() => setIsOperationModalVisible(false)}
                    operationStatus={operationModalInfo.operationStatus}
                    txHash={operationModalInfo.txHash}
                    title={t("oracles.coinpair.modalTitle")}
                />
            )}
        </div>
    );
}
