import "./Styles.scss";

import React from "react";

import CopyButton from "../CopyButton";

interface CopyAddressProps {
    address?: string;
    showAddress?: boolean;
    type?: string;
}

type AddressType = "tx" | "address" | "";

export default function CopyAddress(props: CopyAddressProps): JSX.Element {
    const { address = "", showAddress = true, type = "" } = props;

    const truncateAddress = (address: string): string => {
        if (address === "") return "";
        return (
            address.substring(0, 6) +
            "..." +
            address.substring(address.length - 4, address.length)
        );
    };

    let urlExplorer: string =
        import.meta.env.REACT_APP_ENVIRONMENT_EXPLORER_URL +
        "/address/" +
        address;
    switch (type as AddressType) {
        case "tx":
            urlExplorer =
                import.meta.env.REACT_APP_ENVIRONMENT_EXPLORER_URL +
                "/tx/" +
                address;
            break;
        default:
            break;
    }

    return (
        <div
            className={`address-section${
                showAddress ? "" : " address-section--copyOnly"
            }`}
        >
            {showAddress ? (
                <span className="address tx-id-address">
                    <a href={urlExplorer} target="_blank" rel="noreferrer">
                        {truncateAddress(address)}
                    </a>
                </span>
            ) : null}
            <CopyButton value={address} className="copyAddress__button" />
        </div>
    );
}
