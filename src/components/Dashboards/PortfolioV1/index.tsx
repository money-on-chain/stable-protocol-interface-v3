import { useProjectTranslation } from "../../../helpers/translations";
import { usePortfolioV1 } from "../../../hooks/usePortfolioV1";
import settings from "../../../settings";
import { PrecisionNumbers } from "../../PrecisionNumbers";
import PortfolioTableV1 from "../../Tables/PortfolioTableV1";

export default function PortfolioV1(): JSX.Element {
    const { t, i18n } = useProjectTranslation();
    const { rows, totalUSD, ready } = usePortfolioV1();

    return (
        <div className="dashboard-portfolio">
            <div className="tokens-card-content">
                <div className="tokens-list-header">
                    <div className="tokens-list-header-title layout-card-title">
                        <h1>{t("portfolio.sectionTitle")}</h1>
                    </div>
                    <div className="tokens-list-header-balance">
                        <div className="tokens-list-header-balance-title">{t("portfolio.netWorth")}</div>
                        <div className="tokens-list-header-balance-number">
                            {ready && totalUSD !== undefined ? (
                                <PrecisionNumbers
                                    amount={totalUSD}
                                    token={settings.tokens.COINBASE[0]}
                                    decimals={2}
                                    i18n={i18n}
                                    compact
                                />
                            ) : (
                                "--"
                            )}{" "}
                            {t("portfolio.totalCurrency")}
                        </div>
                    </div>
                </div>
                <div className="tokens-list-table">
                    <PortfolioTableV1 rows={rows} ready={ready} />
                </div>
            </div>
        </div>
    );
}
