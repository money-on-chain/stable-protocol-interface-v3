// The factor analysis opens directly from the strip as a peer of the chart view.
// It uses the existing Modal for theme surfaces, focus containment and dismissal.
// Forecast data and selection remain supplied by the strip rather than fetched twice.
// The standalone analysis owns its title and full-methodology navigation.
// There is no dependency on the historical chart or its animated drawer.
import { type BproCurrency, type BproScenario, type Forecast } from "../../helpers/bproForecast";
import { useProjectTranslation } from "../../helpers/translations";
import Modal from "../Modal";
import BproMethodology from "./index";

interface Props {
    data: Forecast | undefined;
    scenario: BproScenario;
    currency: BproCurrency;
    onScenarioChange: (scenario: BproScenario) => void;
    onCurrencyChange: (currency: BproCurrency) => void;
    onClose: () => void;
    isPending: boolean;
    isError: boolean;
}

export default function BproAnalysisModal({ onClose, ...analysis }: Props): JSX.Element {
    const { t } = useProjectTranslation();
    return (
        <Modal
            open
            onCancel={onClose}
            footer={null}
            width={1180}
            className="bpro-analysis-modal"
            bodyStyle={{ padding: 0, height: "min(72dvh, 720px)", overflow: "hidden" }}
            aria-label={t("bproForecast.panelTitle")}
        >
            <BproMethodology {...analysis} />
        </Modal>
    );
}
