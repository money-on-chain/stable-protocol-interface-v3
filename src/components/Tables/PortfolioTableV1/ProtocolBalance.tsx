import type { PortfolioRowV1 } from "../../../helpers/portfolioV1";
import PortfolioAmount from "./PortfolioAmount";

export default function ProtocolBalance({
    row,
    includeTestId = true,
    showTooltip = true,
}: {
    row: PortfolioRowV1;
    includeTestId?: boolean;
    showTooltip?: boolean;
}): JSX.Element {
    return (
        <PortfolioAmount
            amount={row.protocolBalance}
            decimals={row.visibleBalanceDecimals}
            price={row.price}
            testId={includeTestId ? `portfolio-protocol-${row.tokenTicker}` : undefined}
            showTooltip={showTooltip}
        />
    );
}
