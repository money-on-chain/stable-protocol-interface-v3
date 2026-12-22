import "./Styles.scss";

import type { ReactNode } from "react";

interface AppLayoutProps {
    navigation: ReactNode;
    header?: ReactNode;
    notifications?: ReactNode;
    footer: ReactNode;
    children: ReactNode;
}

/** Shared page frame; each project owns its routing and protocol behavior. */
export default function AppLayout({
    navigation,
    header,
    notifications,
    footer,
    children,
}: AppLayoutProps) {
    return (
        <div className="app-layout">
            {navigation}
            {header}
            {notifications}
            <main className="app-layout__content">{children}</main>
            <footer className="app-layout__footer">
                <div className="footer-container">{footer}</div>
            </footer>
        </div>
    );
}
