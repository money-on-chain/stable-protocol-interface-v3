import "./Styles.scss";

import type { ReactNode } from "react";

import Popover from "../Popover";

export interface ActionMenuItem {
    id: string;
    label: string;
    icon?: ReactNode;
    onSelect: () => void;
    disabled?: boolean;
}

interface ActionMenuProps {
    label: string;
    actions: readonly ActionMenuItem[];
    testId?: string;
}

/** Compact contextual actions using the shared popover and project skin. */
export default function ActionMenu({ label, actions, testId }: ActionMenuProps): JSX.Element | null {
    if (!actions.length) return null;

    return (
        <Popover
            label={label}
            menu
            triggerTestId={testId}
            triggerClassName="action-menu__trigger"
            panelClassName="action-menu__panel"
            trigger={<span className="action-menu__dots" aria-hidden="true" />}
        >
            {(close) =>
                actions.map((action) => (
                    <button
                        key={action.id}
                        type="button"
                        role="menuitem"
                        tabIndex={-1}
                        disabled={action.disabled}
                        className="action-menu__item"
                        onClick={() => {
                            close();
                            action.onSelect();
                        }}
                    >
                        {action.icon}
                        <span>{action.label}</span>
                    </button>
                ))
            }
        </Popover>
    );
}
