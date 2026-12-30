// Full methodology is a deliberate reading view rather than stacked accordions.
// It lives inside the standalone analysis and does not create a nested modal.
// Returning delegates to the analysis so scenario and currency stay selected.
// The explanatory sections use the same translated source as before.
// Focus moves to the document title so opening it works from the footer button.
import { useEffect, useRef } from "react";

import { useProjectTranslation } from "../../helpers/translations";
import Button from "../Button";

export default function BproMethodologyReading({
    id,
    onBack,
    backLabel,
}: {
    id: string;
    onBack: () => void;
    backLabel?: string;
}): JSX.Element {
    const { t } = useProjectTranslation();
    const heading = useRef<HTMLHeadingElement>(null);
    const sections = t("bproForecast.methodology.sections", { returnObjects: true }) as {
        title: string;
        body: string;
    }[];
    useEffect(() => {
        heading.current?.focus({ preventScroll: true });
    }, []);

    return (
        <article id={id} className="bpro-methodology bpro-method-document" aria-labelledby={`${id}-reading-title`}>
            <header className="bpro-method-document__header">
                <Button className="bpro-method__text-action" onClick={onBack}>
                    <span className="icon__navigation-back" aria-hidden="true" />
                    {backLabel ?? t("bproForecast.methodology.reading.back")}
                </Button>
            </header>
            <div className="bpro-method-document__content">
                <h2 ref={heading} tabIndex={-1} id={`${id}-reading-title`} className="bpro-method__title">
                    {t("bproForecast.methodology.reading.title")}
                </h2>
                <div
                    className="bpro-method-document__body"
                    tabIndex={0}
                    role="region"
                    aria-labelledby={`${id}-reading-title`}
                >
                    {sections.map((section) => (
                        <section className="bpro-method__reading" key={section.title}>
                            <h3>{section.title}</h3>
                            <p>{section.body}</p>
                        </section>
                    ))}
                </div>
            </div>
        </article>
    );
}
