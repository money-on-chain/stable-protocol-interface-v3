import React, { useEffect, useRef, useState } from "react";
import { useAccount } from "wagmi";

import { useWalletContext } from "../../context/Wallet";
import { useProjectTranslation } from "../../helpers/translations";
import type { AllowanceStep } from "../../types/status";
import { ALLOWANCE_STEPS } from "../../types/status";
import Checkbox from "../Checkbox";
import { saveApproval } from "../Notifications/operations";

const PRECISION_DECIMALS = 18n;
const DECIMALS_18 = 10n ** PRECISION_DECIMALS;

interface AllowanceDialogProps {
    onCloseModal: (nextStep?: AllowanceStep) => void;
    currencyYouExchange: string;
    currencyYouReceive: string;
    amountYouExchangeLimit: bigint;
    //amountYouReceiveLimit: BigNumber;
    disAllowance?: boolean;
    name?: string;
    caIndex: number;
}

type StatusType = "SUBMIT" | "SIGN" | "WAITING" | "ERROR";

const MAX_UINT256 = (1n << 256n) - 1n;

export default function AllowanceDialog(
    props: AllowanceDialogProps
): JSX.Element {
    const {
        onCloseModal,
        currencyYouExchange,
        currencyYouReceive,
        amountYouExchangeLimit,
        //amountYouReceiveLimit,
        disAllowance,
        name,
        caIndex,
    } = props;

    const { t } = useProjectTranslation();
    const { address, chainId } = useAccount();
    const { interfaceAllowanceAmount } = useWalletContext();

    const [status, setStatus] = useState<StatusType>("SUBMIT");
    const authorizing = useRef(false);
    const active = useRef(true);
    const currentAccount = useRef(address);
    currentAccount.current = address;
    const currentChain = useRef(chainId);
    currentChain.current = chainId;
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const [infinityAllowance, setInfinityAllowance] = useState(false);

    let sentIcon: string = "";
    let statusLabel: string = "";
    switch (status) {
        case "SUBMIT":
            sentIcon = "icon-tx-waiting";
            statusLabel = t("allowance.feedback.submit");
            break;
        case "SIGN":
            sentIcon = "icon-tx-signWallet";
            statusLabel = t("allowance.feedback.sign");
            break;
        case "WAITING":
            sentIcon = "icon-tx-waiting";
            statusLabel = t("allowance.feedback.waiting");
            break;
        case "ERROR":
            sentIcon = "icon-tx-error";
            statusLabel = t("allowance.feedback.error");
            break;
        default:
            sentIcon = "icon-tx-waiting";
            statusLabel = t("allowance.feedback.default");
    }

    const onChange = (e: { target: { checked: boolean } }): void => {
        setInfinityAllowance(e.target.checked);
    };

    const onClose = (): void => {
        active.current = false;
        onCloseModal();
    };

    const nextStep = (current: AllowanceStep): AllowanceStep | undefined => {
        const index = ALLOWANCE_STEPS.indexOf(current);
        return ALLOWANCE_STEPS[index + 1];
    };

    const onAuthorize = (): void => {
        if (authorizing.current) return;
        authorizing.current = true;
        // First change status to sign tx
        //amountAllowance = new BigNumber(1000) //Number.MAX_SAFE_INTEGER.toString()
        let amountAllowance: bigint;
        if (disAllowance) {
            amountAllowance = 0n;
        } else if (infinityAllowance) {
            amountAllowance = MAX_UINT256;
        } else {
            amountAllowance = amountYouExchangeLimit;
        }

        setStatus("SIGN");
        void interfaceAllowanceAmount(
            currencyYouExchange,
            currencyYouReceive,
            amountAllowance,
            caIndex,
            onTransaction,
            onReceipt
        )
            .then((receipt) => {
                if (receipt?.status !== "success") {
                    throw new Error("Allowance transaction did not succeed");
                }
                if (
                    active.current &&
                    currentAccount.current === address &&
                    currentChain.current === chainId
                )
                    onCloseModal(nextStep(name as AllowanceStep));
            })
            .catch((error: unknown) => {
                console.error("Allowance error:", error);
                if (active.current) setStatus("ERROR");
            })
            .finally(() => {
                authorizing.current = false;
            });
    };

    const onTransaction = (transactionHash: string): void => {
        if (address)
            saveApproval({
                id: `approval:${transactionHash}`,
                hash: transactionHash as `0x${string}`,
                account: address,
                route: window.location.hash.startsWith("#/")
                    ? window.location.hash
                    : "#/",
                createdAt: Date.now(),
                status: "pending",
                token: currencyYouExchange,
            });
        // Tx receipt detected change status to waiting
        setStatus("WAITING");
    };

    const onReceipt = (receipt: unknown): void => {
        // Tx is mined ok proceed with operation transaction
        /*
        // Events name list
        const filter = [
            'OperationError',
            'UnhandledError',
            'OperationQueued',
            'OperationExecuted'
        ];

        const contractName = 'MocQueue';

        const txRcp = await auth.web3.eth.getTransactionReceipt(
            receipt.transactionHash
        );
        const filteredEvents = decodeEvents(txRcp, contractName, filter);
         */
    };

    return (
        <div className="AllowanceDialog">
            <div className="tx-amount-group">
                {status === "SUBMIT" && (
                    <div className="tx-feedback-container">
                        {disAllowance ? (
                            <div className="tx-feedback-text">
                                {t("allowance.statusDisallowanceText")}
                            </div>
                        ) : (
                            <div className="tx-feedback-text">
                                {t("allowance.statusText1")}
                                <br />
                                {t("allowance.statusText2")}
                            </div>
                        )}
                        <div className="option-checkbox">
                            {!disAllowance && (
                                <Checkbox
                                    className="check-unlimited"
                                    checked={infinityAllowance}
                                    onChange={onChange}
                                >
                                    {t("allowance.setUnlimited")}
                                </Checkbox>
                            )}
                        </div>
                        <div className="cta-container">
                            <div className="cta-options-group">
                                <button
                                    type="button"
                                    className="button secondary"
                                    onClick={onClose}
                                >
                                    {t("allowance.confirm.cancel")}
                                </button>
                                <button
                                    type="button"
                                    className="button"
                                    data-testid="allowance-confirm-authorize"
                                    onClick={onAuthorize}
                                >
                                    {t("allowance.confirm.authorize")}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {(status === "SIGN" ||
                    status === "WAITING" ||
                    status === "ERROR") && (
                    <div className="tx-amount-group">
                        <div className="tx-feedback-container">
                            <div className="tx-feedback-text">
                                {statusLabel}
                            </div>
                            <div className="tx-feedback-icon tx-logo-status">
                                <div className={sentIcon}></div>
                            </div>
                        </div>
                        <div className="cta-container">
                            <div className="cta-options-group">
                                <button
                                    type="button"
                                    className="button secondary"
                                    onClick={onClose}
                                >
                                    {t("allowance.confirm.cancel")}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>{" "}
        </div>
    );
}
