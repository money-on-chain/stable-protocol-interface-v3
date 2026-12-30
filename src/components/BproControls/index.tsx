// The outlook and its explanation share the same scenario and currency controls.
// Extracted from the existing BPRO panel so both views retain the app's selectors.
// Selection stays controlled by the caller; this component owns no forecast state.
// Semantic colors and selected styles are shared instead of copied into each view.
// No chart or wallet dependencies are required when reusing these controls.
import "./Styles.scss";

import { BPRO_CURRENCIES, BPRO_SCENARIOS, type BproCurrency, type BproScenario } from "../../helpers/bproForecast";
import { useProjectTranslation } from "../../helpers/translations";

interface Props {
    scenario: BproScenario;
    currency: BproCurrency;
    onScenarioChange: (scenario: BproScenario) => void;
    onCurrencyChange: (currency: BproCurrency) => void;
}

export default function BproControls({ scenario, currency, onScenarioChange, onCurrencyChange }: Props): JSX.Element {
    const { t } = useProjectTranslation();
    return (
        <div className="bpro-controls">
            <fieldset>
                <legend>{t("bproForecast.scenario")}</legend>
                <div>
                    {BPRO_SCENARIOS.map((item) => (
                        <button
                            type="button"
                            className="bpro-controls__option"
                            key={item}
                            data-scenario={item}
                            aria-pressed={scenario === item}
                            onClick={() => onScenarioChange(item)}
                        >
                            {t(`bproForecast.${item}`)}
                        </button>
                    ))}
                </div>
            </fieldset>
            <fieldset>
                <legend>{t("bproForecast.currency")}</legend>
                <div>
                    {BPRO_CURRENCIES.map((item) => (
                        <button
                            type="button"
                            className="bpro-controls__option"
                            key={item}
                            data-currency={item}
                            aria-pressed={currency === item}
                            onClick={() => onCurrencyChange(item)}
                        >
                            {item.toUpperCase()}
                        </button>
                    ))}
                </div>
            </fieldset>
        </div>
    );
}
