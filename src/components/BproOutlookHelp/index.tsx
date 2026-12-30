// Shared explanatory content for the BPRO outlook tooltips.
// The strip and expanded panel describe the same forward-looking estimate.
// Keep the translated wording together so both views remain consistent.
// Trans supplies semantic formatting without inserting arbitrary HTML.
// Tooltip placement and interaction remain owned by the shared Tooltip component.
import { Trans } from "react-i18next";

import { useProjectTranslation } from "../../helpers/translations";

export default function BproOutlookHelp(): JSX.Element {
    const { t } = useProjectTranslation();
    return (
        <span className="app-tooltip-copy">
            <Trans
                t={t}
                i18nKey="bproForecast.outlookTooltip"
                defaults="<paragraph>Estimates <bold>BPRO’s cumulative four-year return</bold> after DOC interest and the MOC fee.</paragraph><paragraph><bold>Assumptions:</bold> BTC follows the selected scenario. No new operations; balances, demand and rates stay fixed. Costs are extrapolated linearly over four years.</paragraph><paragraph><bold>In BTC:</bold> compare with holding bitcoin.<break/><bold>In USD:</bold> see the change in dollar value.</paragraph><paragraph><bold>Limits:</bold> this is not an annual rate or a guarantee. Scenarios carry no probabilities. BPRO can lose value even in the base case.</paragraph>"
                components={{
                    paragraph: <p />,
                    bold: <strong />,
                    break: <br />,
                }}
            />
        </span>
    );
}
