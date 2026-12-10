import React from "react";

import CopyButton from "../CopyButton";
import IconCopy from "./../../assets/icons/CopyOutline.svg";

interface CopyProps {
    textToShow?: string;
    textToCopy?: string;
    fastBTC?: boolean;
    typeUrl?: string;
}

type UrlType = "tx" | "address" | "";

export default function Copy(props: CopyProps): JSX.Element {
    const {
        textToShow = "",
        textToCopy = "",
        fastBTC = false,
        typeUrl = "",
    } = props;

    let url_set: string =
        import.meta.env.REACT_APP_ENVIRONMENT_EXPLORER_URL +
        "/address/" +
        textToCopy;
    switch (typeUrl as UrlType) {
        case "tx":
            url_set =
                import.meta.env.REACT_APP_ENVIRONMENT_EXPLORER_URL +
                "/tx/" +
                textToCopy;
            break;
        default:
            break;
    }

    return (
        <>
            <div>
                {textToCopy && (
                    <CopyButton
                        value={textToCopy}
                        className="copy-button--legacy"
                    >
                        <img width={17} height={17} src={IconCopy} alt="" />
                    </CopyButton>
                )}
                <span style={{ display: fastBTC ? "flex" : "inline" }}>
                    <a
                        style={{
                            flexGrow: "1",
                            fontWeight: "bold",
                        }}
                        href={url_set}
                        target="_blank"
                        rel="noreferrer"
                    >
                        {textToShow}
                    </a>
                </span>
            </div>
        </>
    );
}
