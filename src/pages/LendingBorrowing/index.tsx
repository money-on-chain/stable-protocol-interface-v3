import "./Styles.scss";

import React, { Fragment, useMemo } from "react";

import LendingBorrowing from "../../components/LendingBorrowing";
import Skeleton from "../../components/Skeleton";
import { useWalletContext } from "../../context/Wallet";

export default function SectionVoting(): React.ReactElement {
    const {
        contractStatusOmoc,
        userOmocBalance,
        isVestingLoaded,
        vestingAddress,
    } = useWalletContext();

    const ready = !!(contractStatusOmoc.data && userOmocBalance.data);

    const usingVestingAddress = useMemo(() => {
        if (userOmocBalance.data && isVestingLoaded() && vestingAddress) {
            return vestingAddress;
        }
        return "";
    }, [userOmocBalance.data, isVestingLoaded, vestingAddress]);

    return (
        <Fragment>
            <div className="">
                {ready ? (
                    <LendingBorrowing />
                ) : (
                    <Skeleton variant="lending" active />
                )}
            </div>
        </Fragment>
    );
}
