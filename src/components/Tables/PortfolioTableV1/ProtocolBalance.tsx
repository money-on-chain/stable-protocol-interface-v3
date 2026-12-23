import { getActivePortfolioPositions, type PortfolioRowV1 } from "../../../helpers/portfolioV1";
import { useProjectTranslation } from "../../../helpers/translations";
import PortfolioAmount from "./PortfolioAmount";

export default function ProtocolBalance({ row, includeTestId = true, showTooltip = true }: { row: PortfolioRowV1; includeTestId?: boolean; showTooltip?: boolean }): JSX.Element {
    const { t } = useProjectTranslation();
    const positions = getActivePortfolioPositions(row);

    return (
        <PortfolioAmount
                amount={row.protocolBalance}
                decimals={row.visibleBalanceDecimals}
                price={row.price}
                testId={includeTestId ? `portfolio-protocol-${row.tokenTicker}` : undefined}
                showTooltip={showTooltip}
                positionLabel={positions.length === 1 ? t(`portfolio.positions.${positions[0].kind}`) : undefined}
        />
    );
}
