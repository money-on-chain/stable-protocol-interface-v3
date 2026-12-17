import "./Styles.scss";

import React, { Fragment, useEffect, useState } from "react";

import Skeleton from "../../components/Skeleton";
import Vesting from "../../components/Vesting";
import { useWalletContext } from "../../context/Wallet";

export default function SectionVesting(): React.ReactElement {
    const { contractStatusOmoc } = useWalletContext();
    const [ready, setReady] = useState<boolean>(false);

    useEffect(() => {
        if (contractStatusOmoc.data) {
            setReady(true);
        }
    }, [contractStatusOmoc.data]);

    return (
        <Fragment>
            <div className="section-container">
                <div className={"content-vesting"}>
                    {ready ? (
                        <Vesting />
                    ) : (
                        <Skeleton variant="vesting" active />
                    )}
                </div>
            </div>
        </Fragment>
    );
}
