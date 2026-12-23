import "./Styles.scss";

import { type ReactNode, useId, useState } from "react";

import { getActivePortfolioPositions, hasPortfolioRowDetails, type PortfolioRowV1 } from "../../../helpers/portfolioV1";
import { useProjectTranslation } from "../../../helpers/translations";
import Skeleton from "../../Skeleton";
import DataTable, { type DataTableColumn } from "../DataTable";
import PortfolioAmount from "./PortfolioAmount";
import PositionDetails, { PositionDetailsContent, PositionLens } from "./PositionDetails";
import ProtocolBalance from "./ProtocolBalance";

interface PortfolioTableV1Props {
    rows: PortfolioRowV1[];
    ready: boolean;
    detailPresentation?: "popover" | "inline" | "lens";
}

export default function PortfolioTableV1({ rows, ready, detailPresentation = "lens" }: PortfolioTableV1Props): JSX.Element {
    const { t } = useProjectTranslation();
    const useLens = detailPresentation === "lens";
    const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);
    const detailsId = useId();
    const isExpanded = (row: PortfolioRowV1) => detailPresentation === "inline" && expandedRowKey === row.key && hasPortfolioRowDetails(row);
    const rowDetailsId = (row: PortfolioRowV1) => `${detailsId}-${row.key}`;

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
            width: useLens ? "20%" : "19%",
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
        ...(!useLens ? [{
            id: "expand",
            header: null,
            width: "3%",
            align: "center",
            className: "portfolio-v1-cell--expand",
            render: (row) => hasPortfolioRowDetails(row) && (
                detailPresentation !== "inline" ? <PositionDetails row={row} /> : (
                    <button
                        type="button"
                        className="portfolio-v1-row__toggle"
                        aria-label={t("portfolio.tokensTable.rowDetails", { token: row.tokenTicker })}
                        aria-expanded={isExpanded(row)}
                        aria-controls={isExpanded(row) ? rowDetailsId(row) : undefined}
                        onClick={() => setExpandedRowKey((previous) => previous === row.key ? null : row.key)}
                    >
                        <span className="portfolio-v1-row__details-icon" aria-hidden="true" />
                    </button>
                )
            ),
        } satisfies DataTableColumn<PortfolioRowV1>] : []),
        amountColumn("price", t("portfolio.tokensTable.priceInUSD"), useLens ? "12%" : "11%", (row) => (
            <PortfolioAmount
                amount={row.priceAvailable ? row.price : undefined}
                decimals={row.visiblePriceDecimals}
                testId={`portfolio-price-${row.tokenTicker}`}
            />
        )),
        amountColumn("wallet", t("portfolio.tokensTable.inWallet"), useLens ? "14%" : "13%", (row) => (
            <PortfolioAmount
                amount={row.walletBalance}
                decimals={row.visibleBalanceDecimals}
                price={row.price}
                testId={`portfolio-balance-${row.tokenTicker}`}
            />
        )),
        amountColumn("protocol", t("portfolio.tokensTable.inProtocol"), "15%", (row) => (
            useLens && getActivePortfolioPositions(row).length > 1 ? (
                <PositionLens row={row} scope="protocol"><ProtocolBalance row={row} showTooltip={false} /></PositionLens>
            ) : <ProtocolBalance row={row} />
        )),
        amountColumn("debt", t("portfolio.tokensTable.debt"), "11%", (row) => (
                <PortfolioAmount
                    amount={row.debt === undefined ? undefined : -row.debt}
                    decimals={row.visibleBalanceDecimals}
                    price={row.price}
                    positionLabel={useLens && row.debt !== undefined && row.debt > 0n ? `${t("portfolio.positions.collateral")}: RBTC` : undefined}
                    testId={`portfolio-debt-${row.tokenTicker}`}
                />
        )),
        amountColumn("net", t("portfolio.tokensTable.netBalance"), "14%", (row) => (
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
    ];

    if (!ready) {
        return <Skeleton variant="portfolio" active />;
    }

    return (
        <DataTable
            className={`portfolio-v1-consolidated${useLens ? " portfolio-v1-consolidated--lens" : ""}`}
            items={rows}
            columns={columns}
            rowKey={(row) => row.key}
            rowTestId={(row) => `portfolio-row-${row.tokenTicker}`}
            expandedRow={detailPresentation === "inline" ? {
                isExpanded,
                render: (row) => (
                    <div
                        id={rowDetailsId(row)}
                        className={`portfolio-v1-detail-lens${row.debt !== undefined && row.debt > 0n ? " portfolio-v1-detail-lens--debt" : ""}${getActivePortfolioPositions(row).length === 0 ? " portfolio-v1-detail-lens--debt-only" : ""}`}
                        style={{ gridTemplateColumns: columns.map(({ width }) => width ?? "1fr").join(" ") }}
                    >
                        <div className="portfolio-v1-detail-lens__panel">
                            <PositionDetailsContent row={row} inline />
                        </div>
                    </div>
                ),
            } : undefined}
            label={t("portfolio.sectionTitle")}
            emptyText={t("common.dataTable.noResults")}
        />
    );
}
