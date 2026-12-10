import type { CSSProperties, ReactNode } from "react";

export type SkeletonVariant =
    | "text"
    | "exchange"
    | "combined"
    | "send"
    | "portfolio"
    | "operations"
    | "withdrawals"
    | "staking"
    | "performance"
    | "liquidity"
    | "lending"
    | "vesting"
    | "voting"
    | "proposal"
    | "veto"
    | "oracles";

export function Block({
    className = "",
    style,
}: {
    className?: string;
    style?: CSSProperties;
}) {
    return (
        <span className={`app-skeleton__block ${className}`} style={style} />
    );
}
const Title = () => <Block className="app-skeleton__title" />;
const Button = () => <Block className="app-skeleton__button" />;
function Card({ children }: { children: ReactNode }) {
    return (
        <div className="layout-card app-skeleton__card">
            <Title />
            {children}
        </div>
    );
}
function Fields({
    count = 2,
    destination = false,
}: {
    count?: number;
    destination?: boolean;
}) {
    return (
        <div className="app-skeleton__form">
            {Array.from({ length: count }, (_, i) => (
                <div className="app-skeleton__field" key={i}>
                    <Block className="app-skeleton__label" />
                    <div className="app-skeleton__input">
                        <Block className="app-skeleton__value" />
                        <Block className="app-skeleton__token" />
                    </div>
                    <Block className="app-skeleton__hint" />
                </div>
            ))}
            {destination && (
                <div className="app-skeleton__field">
                    <Block className="app-skeleton__label" />
                    <Block className="app-skeleton__address" />
                </div>
            )}
            <div className="app-skeleton__actions">
                <Button />
            </div>
        </div>
    );
}
function Metrics({ count = 3 }: { count?: number }) {
    return (
        <div className="app-skeleton__metrics">
            {Array.from({ length: count }, (_, i) => (
                <div key={i}>
                    <Block className="app-skeleton__label" />
                    <Block className="app-skeleton__metric" />
                </div>
            ))}
        </div>
    );
}
function Chart() {
    return (
        <div className="app-skeleton__chart">
            <Block className="app-skeleton__chart-area" />
        </div>
    );
}
function Rows({
    kind,
    rows,
}: {
    kind: "portfolio" | "operations" | "withdrawals" | "oracles";
    rows: number;
}) {
    const columns = { portfolio: 5, operations: 4, withdrawals: 4, oracles: 6 }[
        kind
    ];
    return (
        <div className={`app-skeleton__table app-skeleton__table--${kind}`}>
            <div className="app-skeleton__table-header">
                {Array.from({ length: columns }, (_, i) => (
                    <Block className="app-skeleton__label" key={i} />
                ))}
            </div>
            {Array.from({ length: rows }, (_, row) => (
                <div className="app-skeleton__row" key={row}>
                    {Array.from({ length: columns }, (_, col) => (
                        <div className="app-skeleton__cell" key={col}>
                            {col === 0 && kind === "portfolio" && (
                                <Block className="app-skeleton__avatar" />
                            )}
                            {col === 0 && kind === "operations" ? (
                                <Block className="app-skeleton__toggle" />
                            ) : (
                                <div className="app-skeleton__cell-lines">
                                    <Block />
                                    <Block className="app-skeleton__hint" />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}

/** Layouts use the same building blocks; fetching and domain logic stay in consumers. */
export function SkeletonLayout({
    variant,
    rows,
}: {
    variant: SkeletonVariant;
    rows: number;
}) {
    switch (variant) {
        case "exchange":
            return <Fields />;
        case "combined":
            return <Fields count={3} />;
        case "send":
            return <Fields count={1} destination />;
        case "portfolio":
            return <Rows kind="portfolio" rows={rows} />;
        case "operations":
            return <Rows kind="operations" rows={rows} />;
        case "withdrawals":
            return <Rows kind="withdrawals" rows={rows} />;
        case "performance":
            return (
                <>
                    <Metrics count={4} />
                    <div className="app-skeleton__grid">
                        <Card>
                            <Chart />
                        </Card>
                        <Card>
                            <Chart />
                        </Card>
                        <Card>
                            <Chart />
                        </Card>
                        <Card>
                            <Chart />
                        </Card>
                    </div>
                </>
            );
        case "staking":
            return (
                <>
                    <div className="app-skeleton__grid">
                        <Card>
                            <Metrics count={2} />
                            <Fields count={1} />
                        </Card>
                        <Card>
                            <Metrics count={2} />
                            <Rows kind="withdrawals" rows={3} />
                        </Card>
                        <Card>
                            <Chart />
                        </Card>
                    </div>
                    <Card>
                        <Rows kind="operations" rows={4} />
                    </Card>
                </>
            );
        case "liquidity":
            return (
                <div className="app-skeleton__grid">
                    <div className="app-skeleton__stack">
                        <Card>
                            <Metrics count={2} />
                            <Button />
                        </Card>
                        <Card>
                            <Chart />
                        </Card>
                    </div>
                    <Card>
                        <Rows kind="withdrawals" rows={4} />
                    </Card>
                </div>
            );
        case "lending":
            return (
                <>
                    <Metrics />
                    <div className="app-skeleton__grid">
                        <Card>
                            <Metrics count={2} />
                            <Fields count={1} />
                        </Card>
                        <Card>
                            <Metrics count={2} />
                            <Fields count={1} />
                        </Card>
                    </div>
                    <Card>
                        <Rows kind="portfolio" rows={4} />
                    </Card>
                </>
            );
        case "vesting":
            return (
                <div className="app-skeleton__grid">
                    <Card>
                        <Metrics count={2} />
                        <Fields count={1} />
                    </Card>
                    <Card>
                        <Metrics count={2} />
                        <Rows kind="withdrawals" rows={4} />
                    </Card>
                </div>
            );
        case "oracles":
            return (
                <div className="app-skeleton__stack">
                    <Card>
                        <Fields count={1} destination />
                    </Card>
                    <Card>
                        <Metrics count={1} />
                        <Rows kind="oracles" rows={4} />
                    </Card>
                    <Card>
                        <Rows kind="oracles" rows={3} />
                    </Card>
                </div>
            );
        case "voting":
            return (
                <>
                    <Card>
                        <Metrics />
                        <Fields count={1} destination />
                    </Card>
                    <Card>
                        <Rows kind="portfolio" rows={3} />
                    </Card>
                </>
            );
        case "proposal":
            return (
                <div className="app-skeleton__stack">
                    <Card>
                        <Metrics />
                        <Chart />
                        <div className="app-skeleton__actions">
                            <Button />
                            <Button />
                        </div>
                    </Card>
                    <Card>
                        <Rows kind="portfolio" rows={3} />
                    </Card>
                </div>
            );
        case "veto":
            return (
                <div className="app-skeleton__grid">
                    <Card>
                        <Metrics count={2} />
                        <Fields count={1} />
                    </Card>
                    <Card>
                        <Rows kind="withdrawals" rows={3} />
                    </Card>
                </div>
            );
        default:
            return (
                <div className="app-skeleton__text">
                    <Title />
                    {Array.from({ length: rows }, (_, i) => (
                        <Block key={i} />
                    ))}
                </div>
            );
    }
}
