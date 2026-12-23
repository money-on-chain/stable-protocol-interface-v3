import { getPortfolioValueUsd } from "../../../helpers/portfolioV1";
import { useProjectTranslation } from "../../../helpers/translations";
import { PrecisionNumbers } from "../../PrecisionNumbers";

interface PortfolioAmountProps {
    amount: bigint | undefined;
    decimals: number;
    price?: bigint;
    usd?: boolean;
    testId?: string;
    showTooltip?: boolean;
    positionLabel?: string;
}

// Keep the primary amount separate so legacy balance test IDs still identify
// exactly one PrecisionNumbers value, not its secondary USD valuation.
export default function PortfolioAmount({
    amount,
    decimals,
    price,
    usd = false,
    testId,
    showTooltip = true,
    positionLabel,
}: PortfolioAmountProps): JSX.Element {
    const { i18n } = useProjectTranslation();
    const isZero = amount === 0n;
    const isNegative = amount !== undefined && amount < 0n;
    const amountClassName = isNegative
        ? "portfolio-v1-amount--negative"
        : isZero || amount === undefined
          ? "portfolio-v1-amount--muted"
          : undefined;
    const usdValue = price === undefined ? undefined : getPortfolioValueUsd(amount, price);

    const renderAmount = (value: bigint, precision: number, isDollar: boolean) => (
        <PrecisionNumbers
            amount={value}
            token={{ name: "", decimals: 18, visibleDecimals: precision }}
            decimals={precision}
            i18n={i18n}
            compact={!isDollar}
            showTooltip={showTooltip}
        />
    );

    return (
        <span className="portfolio-v1-amount">
            <span className="portfolio-v1-amount__primary">
                <span
                    data-testid={testId}
                    className={amountClassName}
                >
                    {amount === undefined ? "—" : (
                        <>
                            {usd && "$"}
                            {renderAmount(amount, decimals, usd)}
                        </>
                    )}
                </span>
            </span>
            {amount !== undefined && !isZero && price !== undefined && (
                <span className="portfolio-v1-amount__secondary">
                    {usdValue === undefined ? "—" : (
                        <>
                            {"≈ "}{renderAmount(usdValue, 2, true)}{"\u00A0USD"}
                        </>
                    )}
                </span>
            )}
            {positionLabel && <span className="portfolio-v1-protocol__kind portfolio-v1-amount__position-label">{positionLabel}</span>}
        </span>
    );
}
