import "./Styles.scss";

import React, { Fragment, useEffect, useState } from "react";

import LiquidityMiningClaim from "../../components/LiquidityMiningClaim";
import Skeleton from "../../components/Skeleton";
import { useWalletContext } from "../../context/Wallet";

export default function SectionLiquidityMining(): React.ReactElement {
    const {
        contractProtocolStatus,
        userBalance,
        vestingAddress,
        isVestingLoaded,
    } = useWalletContext();
    const [ready, setReady] = useState<boolean>(false);
    const [usingVestingAddress, setUsingVestingAddress] = useState<string>("");

    useEffect(() => {
        if (contractProtocolStatus.data) {
            setReady(true);
        }
        if (userBalance.data && isVestingLoaded()) {
            const vAddress = vestingAddress || "";
            setUsingVestingAddress(vAddress);
        } else {
            setUsingVestingAddress("");
        }
    }, [
        contractProtocolStatus.data,
        userBalance.data,
        isVestingLoaded,
        vestingAddress,
    ]);

    return (
        <Fragment>
            <div className="section-container">
                <div className="sectionClaim">
                    {ready ? (
                        <LiquidityMiningClaim />
                    ) : (
                        <Skeleton variant="liquidity" active />
                    )}
                </div>
            </div>
        </Fragment>
    );
}
