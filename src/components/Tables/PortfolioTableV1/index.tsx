import "./Styles.scss";

import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { getActivePortfolioPositions, type PortfolioRowV1 } from "../../../helpers/portfolioV1";
import { useProjectTranslation } from "../../../helpers/translations";
import ActionMenu, { type ActionMenuItem } from "../../ActionMenu";
import Skeleton from "../../Skeleton";
import DataTable, { type DataTableColumn } from "../DataTable";
import PortfolioAmount from "./PortfolioAmount";
import { PositionLens } from "./PositionDetails";
import ProtocolBalance from "./ProtocolBalance";

interface PortfolioTableV1Props {
    rows: PortfolioRowV1[];
    ready: boolean;
}

export default function PortfolioTableV1({ rows, ready }: PortfolioTableV1Props): JSX.Element {
    const { t } = useProjectTranslation();
    const navigate = useNavigate();
    const lendingEnabled = Boolean(import.meta.env.REACT_APP_LENDING_READER);

    const getActions = (row: PortfolioRowV1): ActionMenuItem[] => {
        const action = (id: string, label: string, path: string): ActionMenuItem => ({
            id,
            label,
            icon: <span className={`portfolio-v1-action-icon portfolio-v1-action-icon--${id}`} aria-hidden="true" />,
            onSelect: () => {
                void navigate(path);
            },
        });

        if (row.tokenTicker === "DOC" && lendingEnabled) {
            return [action("lending", t("portfolio.tokensTable.lendAndBorrow"), "/lending-borrowing")];
        }
        if (row.tokenTicker === "MOC") {
            return [
                action("stake", t("staking.staking.tabStake"), "/staking"),
                action("claim", t("portfolio.tokensTable.claimRewards"), "/liquidity-mining"),
            ];
        }
        return [];
    };

    const amountColumn = (
        id: string,
        label: string,
        width: string,
        render: (row: PortfolioRowV1) => ReactNode
    ): DataTableColumn<PortfolioRowV1> => ({
        id,
        header: label,
        align: "right",
        width,
        className: `portfolio-v1-cell--${id}`,
        render: (row) => (
            <>
                <div className="portfolio-v1-cell__label">{label}</div>
                {render(row)}
            </>
        ),
    });

    const columns: DataTableColumn<PortfolioRowV1>[] = [
        {
            id: "name",
            header: t("portfolio.tokensTable.tokenName"),
            width: "19%",
            className: "portfolio-v1-cell--name",
            render: (row) => (
                <div className="token">
                    <div className={`icon-token-${row.tokenTicker} token__icon`} />
                    <div className="portfolio-v1-token-name">
                        <span className="token__name">{row.tokenName}</span>
                        <span className="token__ticker">{row.tokenTicker}</span>
                    </div>
                </div>
            ),
        },
        amountColumn("price", t("portfolio.tokensTable.priceInUSD"), "11%", (row) => (
            <PortfolioAmount
                amount={row.priceAvailable ? row.price : undefined}
                decimals={row.visiblePriceDecimals}
                testId={`portfolio-price-${row.tokenTicker}`}
            />
        )),
        amountColumn("wallet", t("portfolio.tokensTable.inWallet"), "13%", (row) => (
            <PortfolioAmount
                amount={row.walletBalance}
                decimals={row.visibleBalanceDecimals}
                price={row.price}
                testId={`portfolio-balance-${row.tokenTicker}`}
            />
        )),
        amountColumn("protocol", t("portfolio.tokensTable.inProtocol"), "14%", (row) =>
            getActivePortfolioPositions(row).length > 0 ? (
                <PositionLens row={row}>
                    <ProtocolBalance row={row} showTooltip={false} />
                </PositionLens>
            ) : (
                <ProtocolBalance row={row} />
            )
        ),
        amountColumn("debt", t("portfolio.tokensTable.debt"), "11%", (row) => (
            <PortfolioAmount
                amount={row.debt === undefined ? undefined : -row.debt}
                decimals={row.visibleBalanceDecimals}
                price={row.price}
                testId={`portfolio-debt-${row.tokenTicker}`}
            />
        )),
        amountColumn("net", t("portfolio.tokensTable.netBalance"), "13%", (row) => (
            <PortfolioAmount
                amount={row.netBalance}
                decimals={row.visibleBalanceDecimals}
                testId={`portfolio-net-balance-${row.tokenTicker}`}
            />
        )),
        amountColumn("usd", t("portfolio.tokensTable.netValueUSD"), "14%", (row) => (
            <PortfolioAmount
                amount={row.netValueUSD}
                decimals={2}
                usd
                testId={`portfolio-net-value-${row.tokenTicker}`}
            />
        )),
        {
            id: "actions",
            header: <span className="portfolio-v1-actions__header">{t("portfolio.tokensTable.actions")}</span>,
            width: "5%",
            align: "center",
            className: "portfolio-v1-cell--actions",
            render: (row) => (
                <ActionMenu
                    label={t("portfolio.tokensTable.tokenActions", { token: row.tokenTicker })}
                    actions={getActions(row)}
                    testId={`portfolio-actions-${row.tokenTicker}`}
                />
            ),
        },
    ];

    if (!ready) {
        return <Skeleton variant="portfolio" active />;
    }

    return (
        <DataTable
            className="portfolio-v1-consolidated"
            items={rows}
            columns={columns}
            rowKey={(row) => row.key}
            rowClassName={(row) => (getActions(row).length ? "portfolio-v1-row--has-actions" : "")}
            rowTestId={(row) => `portfolio-row-${row.tokenTicker}`}
            label={t("portfolio.sectionTitle")}
            emptyText={t("common.dataTable.noResults")}
        />
    );
}
