import type { ReactNode } from "react";

import { getActivePortfolioPositions, type PortfolioRowV1 } from "../../../helpers/portfolioV1";
import { useProjectTranslation } from "../../../helpers/translations";
import DetailLens from "../../DetailLens";
import PortfolioAmount from "./PortfolioAmount";
import ProtocolBalance from "./ProtocolBalance";

const getBalanceCellRect = (trigger: HTMLButtonElement) => trigger.closest("td")?.getBoundingClientRect();

export function PositionLens({ row, children }: { row: PortfolioRowV1; children: ReactNode }): JSX.Element {
    const { t } = useProjectTranslation();
    const title = `${row.tokenTicker} · ${t("portfolio.tokensTable.inProtocol")}`;

    return (
        <DetailLens
            title={title}
            closeLabel={t("wallet.cta.close")}
            summaryLabel={t("portfolio.tokensTable.total", { defaultValue: "Total" })}
            triggerClassName="portfolio-v1-lens-trigger"
            trigger={children}
            getAnchorRect={getBalanceCellRect}
            summary={<ProtocolBalance row={row} includeTestId={false} />}
        >
            <div className="portfolio-v1-details">
                <section className="portfolio-v1-details__group">
                    {getActivePortfolioPositions(row).map(({ kind, amount }) => (
                        <div className="portfolio-v1-details__entry" key={kind}>
                            <span>{t(`portfolio.positions.${kind}`)}</span>
                            <PortfolioAmount amount={amount} decimals={row.visibleBalanceDecimals} price={row.price} />
                        </div>
                    ))}
                </section>
            </div>
        </DetailLens>
    );
}
