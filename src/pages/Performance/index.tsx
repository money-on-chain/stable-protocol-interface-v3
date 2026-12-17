import "./Styles.scss";

import React, { Fragment } from "react";

import Performance from "../../components/Performance";
import Skeleton from "../../components/Skeleton";
import { useWalletContext } from "../../context/Wallet";

export default function SectionPerformance(): React.ReactElement {
    const { contractProtocolStatus } = useWalletContext();

    const ready = !!contractProtocolStatus.data;

    return (
        <Fragment>
            <div className="section-container">
                <div className="content-page">
                    <div className={"content-performance layout-card-title"}>
                        {ready ? (
                            <Performance />
                        ) : (
                            <Skeleton variant="performance" active />
                        )}
                    </div>
                </div>
            </div>
        </Fragment>
    );
}
