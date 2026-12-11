import "./Styles.scss";

import type { CSSProperties, ReactNode } from "react";

import { useProjectTranslation } from "../../helpers/translations";
import { Block, SkeletonLayout, type SkeletonVariant } from "./layouts";

interface SkeletonProps {
    active?: boolean;
    variant?: SkeletonVariant;
    rows?: number;
    paragraph?: { rows?: number };
    className?: string;
    label?: string;
    children?: ReactNode;
}

function Skeleton({
    active = false,
    variant = "text",
    rows,
    paragraph,
    className = "",
    label,
    children,
}: SkeletonProps) {
    const { t } = useProjectTranslation();
    const rowCount = Math.min(
        20,
        Math.max(1, Math.floor(rows ?? paragraph?.rows ?? 4) || 4)
    );
    return (
        <div
            className={`app-skeleton ${active ? "app-skeleton--active" : ""} app-skeleton--${variant} ${className}`}
            role="status"
            aria-busy="true"
            aria-label={label ?? t("common.loadingContent")}
        >
            <div aria-hidden="true">
                {children ?? (
                    <SkeletonLayout variant={variant} rows={rowCount} />
                )}
            </div>
        </div>
    );
}

function SkeletonButton({
    active = false,
    size = "middle",
    className = "",
    style,
}: {
    active?: boolean;
    size?: "small" | "middle" | "large";
    className?: string;
    style?: CSSProperties;
}) {
    const { t } = useProjectTranslation();
    return (
        <span
            className={`app-skeleton app-skeleton--button ${active ? "app-skeleton--active" : ""} ${className}`}
            role="status"
            aria-label={t("common.loadingContent")}
        >
            <span aria-hidden="true">
                <Block
                    className={`app-skeleton__button app-skeleton__button--${size}`}
                    style={style}
                />
            </span>
        </span>
    );
}

export default Object.assign(Skeleton, { Button: SkeletonButton, Block });
