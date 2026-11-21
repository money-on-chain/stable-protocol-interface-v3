import { Button } from "antd";
import Modal from "antd/lib/modal/Modal";
import React, { useState } from "react";

import { useProjectTranslation } from "../../../helpers/translations";
import type { CommissionsState } from "../../../types/status";
import ConfirmOperation from "../../ConfirmOperation";

interface ModalConfirmOperationProps {
    inputValidationError?: boolean;
    currencyYouExchange: string;
    currencyYouReceive: string;
    exchangingUSD: bigint;
    commissionsByKey: CommissionsState;
    amountYouExchange: bigint;
    amountYouReceive: bigint;
    executionFee: bigint;
    executionFeeUSD: bigint;
    selectedFeeCurrency: string;
    caIndex: number;
    operationType: string;
    slippageTolerance: number;
    amountAnotherToken: { qAC: bigint; amount: bigint };
    tpIndex: number;
    totalAmountExchangeInFiat: bigint;
    totalAmountReceiveInFiat: bigint;
}

export default function ModalConfirmOperation(props: ModalConfirmOperationProps): React.ReactElement {
    const { /*onClear,*/ inputValidationError } = props;

    const { t } = useProjectTranslation();
    const [visible, setVisible] = useState<boolean>(false);
    const [quote, setQuote] = useState<ModalConfirmOperationProps | null>(null);

    const showModal = (): void => {
        setQuote({
            ...props,
            commissionsByKey: Object.fromEntries(
                Object.entries(props.commissionsByKey).map(([key, value]) => [key, { ...value }])
            ),
            amountAnotherToken: { ...props.amountAnotherToken },
        });
        setVisible(true);
    };

    /*
    const clear = () => {
        onClear();
    };*/

    const hideModal = (): void => {
        setVisible(false);
    };

    return (
        <div className="ShowModalConfirmOperation">
            <Button
                type="primary"
                className="button"
                data-testid="confirm-operation-ok"
                onClick={showModal}
                disabled={inputValidationError || false}
            >
                {t("exchange.buttonPrimary")}
            </Button>
            <Modal
                title={t("exchange.modalTitle")}
                width={505}
                open={visible}
                onCancel={hideModal}
                destroyOnClose
                footer={null}
                className="ModalConfirmOperation"
                closable={false}
                centered={true}
                maskClosable={false}
                maskStyle={{}}
            >
                {quote && <ConfirmOperation {...quote} onCloseModal={hideModal} />}
            </Modal>
        </div>
    );
}
