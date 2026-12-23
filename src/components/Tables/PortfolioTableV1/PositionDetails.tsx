import type { ReactNode } from "react";

import { getActivePortfolioPositions, type PortfolioRowV1 } from "../../../helpers/portfolioV1";
import { useProjectTranslation } from "../../../helpers/translations";
import DetailLens from "../../DetailLens";
import Popover from "../../Popover";
import PortfolioAmount from "./PortfolioAmount";
import ProtocolBalance from "./ProtocolBalance";

interface DetailGroup {
    label: string;
    entries: { key: string; label: string; amount: bigint | undefined }[];
}

type DetailScope = "protocol" | "debt";

export function PositionDetailsContent({ row, inline = false, scope, showGroupLabel = true }: { row: PortfolioRowV1; inline?: boolean; scope?: DetailScope; showGroupLabel?: boolean }): JSX.Element {
    const { t } = useProjectTranslation();
    const positions = getActivePortfolioPositions(row);
    const groups: DetailGroup[] = [];
    if (positions.length && scope !== "debt") {
        groups.push({
            label: t("portfolio.tokensTable.inProtocol"),
            entries: positions.map(({ kind, amount }) => ({ key: kind, label: t(`portfolio.positions.${kind}`), amount })),
        });
    }
    if (row.debt !== undefined && row.debt > 0n && scope !== "protocol") {
        // MoC v1 has a single DOC/RBTC borrowing vault.
        groups.push({
            label: t("portfolio.tokensTable.debt"),
            entries: [{ key: "debt", label: `${t("portfolio.positions.collateral")}: RBTC`, amount: -row.debt }],
        });
    }
    const label = t("portfolio.tokensTable.rowDetails", { token: row.tokenTicker });

    return (
        <div className={`portfolio-v1-details${inline ? " portfolio-v1-details--inline" : ""}`}>
            {!inline && <div className="portfolio-v1-details__title">{label}</div>}
            {groups.map((group) => (
                <section className="portfolio-v1-details__group" key={group.label}>
                    {showGroupLabel && <div className="portfolio-v1-protocol__kind">{group.label}</div>}
                    {group.entries.map((entry) => (
                        <div className="portfolio-v1-details__entry" key={entry.key}>
                            <span>{entry.label}</span>
                            <PortfolioAmount amount={entry.amount} decimals={row.visibleBalanceDecimals} price={row.price} />
                        </div>
                    ))}
                </section>
            ))}
        </div>
    );
}

export default function PositionDetails({ row }: { row: PortfolioRowV1 }): JSX.Element {
    const { t } = useProjectTranslation();
    return (
        <Popover label={t("portfolio.tokensTable.rowDetails", { token: row.tokenTicker })} triggerClassName="portfolio-v1-row__toggle" trigger={<span className="portfolio-v1-row__details-icon" aria-hidden="true" />}>
            <PositionDetailsContent row={row} />
        </Popover>
    );
}

const getBalanceCellRect = (trigger: HTMLButtonElement) => trigger.closest("td")?.getBoundingClientRect();

export function PositionLens({ row, scope, children }: { row: PortfolioRowV1; scope: DetailScope; children: ReactNode }): JSX.Element {
    const { t } = useProjectTranslation();
    const title = `${row.tokenTicker} · ${t(scope === "protocol" ? "portfolio.tokensTable.inProtocol" : "portfolio.tokensTable.debt")}`;
    return (
        <DetailLens
            title={title}
            closeLabel={t("wallet.cta.close")}
            summaryLabel={t("portfolio.tokensTable.total", { defaultValue: "Total" })}
            triggerClassName="portfolio-v1-lens-trigger"
            trigger={children}
            getAnchorRect={getBalanceCellRect}
            summary={scope === "protocol" ? <ProtocolBalance row={row} includeTestId={false} /> : <PortfolioAmount amount={row.debt === undefined ? undefined : -row.debt} decimals={row.visibleBalanceDecimals} price={row.price} />}
        >
            <PositionDetailsContent row={row} inline scope={scope} showGroupLabel={false} />
        </DetailLens>
    );
}
