import "./Styles.scss";

import React, { Fragment } from "react";

import VestingStatusAlert from "../../../components/Notification/VestingStatusAlert";
import CoinPair from "../../../components/Oracles/CoinPair";
import OracleSetup from "../../../components/Oracles/OracleSetup";
import RegisteredOracles from "../../../components/Oracles/RegisteredOracles";
import Skeleton from "../../../components/Skeleton";
import { useWalletContext } from "../../../context/Wallet";
import settings from "../../../settings";

export default function SectionOraclesCoinPair(): React.ReactElement {
    const { oracleCoinPairs, userOmocBalance } = useWalletContext();

    const ready = !oracleCoinPairs.isLoading && !userOmocBalance.isLoading;

    return (
        <Fragment>
            <div className="section-container oracles-coinpair-page">
                <div className="content-page">
                    {ready ? (
                        <Fragment>
                            {(settings.project === "moc-v1" ||
                                settings.project === "voting" ||
                                settings.project === "roc") && (
                                <VestingStatusAlert />
                            )}
                            <RegisteredOracles />
                            <OracleSetup />
                            <CoinPair />
                        </Fragment>
                    ) : (
                        <Skeleton variant="oracles" active />
                    )}
                </div>
            </div>
        </Fragment>
    );
}
