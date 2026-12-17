import React from "react";

import { TokenSettings } from "../../helpers/currencies";
import { useProjectTranslation } from "../../helpers/translations";
import settings from "../../settings";
import type { CommissionsState } from "../../types/status";
import { PrecisionNumbers } from "../PrecisionNumbers";
import type { RadioChangeEvent } from "../Radio";
import Radio from "../Radio";

interface CommissionsSelectorProps {
    onChangeFee: (e: RadioChangeEvent) => void;
    selectedFeeCurrency: string;
    currencyYouExchange: string;
    commissionsByKey: CommissionsState;
    caIndex: number;
    operationType: string;
    // e.g. fee token price invalid: can't pay the fee with it
    feeTokenDisabled?: boolean;
}

export default function CommissionsSelector(
    props: CommissionsSelectorProps
): React.ReactElement {
    const {
        onChangeFee,
        selectedFeeCurrency,
        currencyYouExchange,
        commissionsByKey,
        caIndex,
        operationType,
        feeTokenDisabled = false,
    } = props;

    const { t, i18n, ns } = useProjectTranslation();
    const collateralAvailable = [];

    if (operationType === "SWAP_TPFORTP") {
        for (let i = 0; i < settings.tokens.CA.length; i++) {
            collateralAvailable.push(i);
        }
    } else {
        collateralAvailable.push(caIndex);
    }

    return (
        <>
            <div className={"radioButton"}>
                <Radio.Group onChange={onChangeFee} value={selectedFeeCurrency}>
                    <div style={{ display: "inline-flex", flexDirection: "column", gap: 8 }}>
                        <Radio
                            value={"TF"}
                            disabled={
                                feeTokenDisabled ||
                                commissionsByKey["FeeToken"]?.commission >
                                    commissionsByKey["FeeToken"]?.balance ||
                                commissionsByKey["FeeToken"]?.commission === 0n
                            }
                        >
                            <span className={""}>
                                {t("fees.labelFee")} (
                                {PrecisionNumbers({
                                    amount:
                                        commissionsByKey["FeeToken"]
                                            ?.commissionPercent ?? 0n,
                                    token: TokenSettings(currencyYouExchange),
                                    decimals: 2,
                                    i18n: i18n,
                                    compact: true,
                                })}
                                %)
                            </span>
                            <span className={""}> ≈ </span>
                            <span className={""}>
                                {PrecisionNumbers({
                                    amount:
                                        commissionsByKey["FeeToken"]
                                            ?.commission ?? 0n,
                                    token: TokenSettings(`TF_${caIndex}`),
                                    i18n: i18n,
                                    compact: true,
                                })}
                            </span>
                            <span className={""}>
                                {" "}
                                {t(`exchange.tokens.TF.abbr`, { ns: ns })}
                            </span>
                            <span className={""}> (</span>
                            <span>
                                {PrecisionNumbers({
                                    amount:
                                        commissionsByKey["FeeToken"]
                                            ?.commissionUSD ?? 0n,
                                    decimals: 6,
                                    token: TokenSettings(`CA_${caIndex}`),
                                    i18n: i18n,
                                    isUSD: true,
                                    compact: true,
                                })}
                            </span>
                            <span className={""}>
                                {" "}
                                {t("exchange.exchangingCurrency")}
                            </span>
                            <span className={""}>) </span>
                            {feeTokenDisabled && (
                                <div className="fee-option-note">
                                    {t("fees.feeTokenPriceInvalid", {
                                        token: t("exchange.tokens.TF.abbr", {
                                            ns: ns,
                                        }),
                                    })}
                                </div>
                            )}
                        </Radio>
                        {collateralAvailable.map((ca, index) => (
                            <Radio
                                value={`CA_${ca}`}
                                key={index + 1}
                                disabled={
                                    operationType === "REDEEM"
                                        ? false
                                        : commissionsByKey[`CA_${ca}`]
                                              ?.commission >
                                              commissionsByKey[`CA_${ca}`]
                                                  ?.balance ||
                                          commissionsByKey[`CA_${ca}`]
                                              ?.commission === 0n
                                }
                            >
                                <span className={"token_exchange"}>
                                    {t("fees.labelFee")} (
                                    {PrecisionNumbers({
                                        amount:
                                            commissionsByKey[`CA_${ca}`]
                                                ?.commissionPercent ?? 0n,
                                        token: TokenSettings(
                                            currencyYouExchange
                                        ),
                                        decimals: 2,
                                        i18n: i18n,
                                        compact: true,
                                    })}
                                    %)
                                </span>
                                <span className={""}> ≈ </span>
                                <span className={""}>
                                    {PrecisionNumbers({
                                        amount:
                                            commissionsByKey[`CA_${ca}`]
                                                ?.commission ?? 0n,
                                        token: TokenSettings(`CA_${ca}`),
                                        i18n: i18n,
                                        compact: true,
                                    })}
                                </span>
                                <span className={""}>
                                    {" "}
                                    {t(`exchange.tokens.CA_${ca}.abbr`, {
                                        ns: ns,
                                    })}
                                </span>
                                <span className={""}> (</span>
                                <span>
                                    {PrecisionNumbers({
                                        amount:
                                            commissionsByKey[`CA_${ca}`]
                                                ?.commissionUSD ?? 0n,
                                        decimals: 6,
                                        token: TokenSettings(`CA_${ca}`),
                                        i18n: i18n,
                                        isUSD: true,
                                        compact: true,
                                    })}
                                </span>
                                <span className={""}>
                                    {" "}
                                    {t("exchange.exchangingCurrency")}
                                </span>
                                <span className={""}>) </span>
                            </Radio>
                        ))}
                    </div>
                </Radio.Group>
            </div>
        </>
    );
}
