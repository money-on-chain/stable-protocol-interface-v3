import React, { useMemo } from "react";
import { Outlet, useNavigate } from "react-router-dom";

import AppLayout from "../../../components/AppLayout";
import DappFooter from "../../../components/Footer/index";
import SectionHeader from "../../../components/Header";
import MenuBar from "../../../components/MenuBar";
import { NetworkGuard } from "../../../components/NetworkGuard";
import NotConnected from "../../../components/NotConnected";
import RpcErrorAlert from "../../../components/Notification/RpcErrorAlert";
import {
    AppNotification,
    GlobalNotificationCenter,
} from "../../../components/Notifications";
import UpdateToast from "../../../components/UpdateToast";
import { useWalletContext } from "../../../context/Wallet";
import { CheckStatusGlobal } from "../../../helpers/checkStatus";
import { hasInvalidProtocolPriceV1 } from "../../../helpers/priceValidation";
import { useProjectTranslation } from "../../../helpers/translations";
import { isSomeTCLockedByVeto } from "../../../helpers/veto";

type NotificationState = Pick<
    React.ComponentProps<typeof AppNotification>,
    "type" | "title" | "content" | "actions"
>;

export default function Skeleton(): JSX.Element {
    const { t } = useProjectTranslation();
    const {
        isConnected,
        isOnCorrectChain,
        contractProtocolStatus,
        contractProtocolStatusV1,
        userBalance,
        userOmocBalance,
        userVeto,
        contractStatusOmoc,
        address,
        rpcError,
        retryConnection,
        clearRpcError,
    } = useWalletContext();

    const isWrongNetwork = isConnected && !isOnCorrectChain;
    const navigate = useNavigate();
    const { checkerStatus } = CheckStatusGlobal();

    const protocolNotification = useMemo<NotificationState | null>(() => {
        if (
            !contractProtocolStatus.data ||
            !userBalance.data ||
            !userOmocBalance.data
        )
            return null;
        const { globalStatus, statusLabel, statusText } = checkerStatus();
        if (globalStatus <= 1) return null;
        return {
            type: "warning",
            title: `Warning, protocol status is ${statusLabel}`,
            content: statusText,
        };
    }, [
        contractProtocolStatus.data,
        userBalance.data,
        userOmocBalance.data,
        checkerStatus,
    ]);

    // Keep moc-v1's own price-provider validity check; v3 data is not populated there.
    const priceNotification = useMemo<NotificationState | null>(() => {
        if (
            !hasInvalidProtocolPriceV1(
                contractProtocolStatusV1.data,
                contractProtocolStatusV1.isRetryingPeeks
            )
        )
            return null;
        return {
            type: "error",
            title: t("notification.priceInvalid.title"),
            content: t("notification.priceInvalid.text"),
        };
    }, [
        contractProtocolStatusV1.data,
        contractProtocolStatusV1.isRetryingPeeks,
        t,
    ]);

    const vetoNotification = useMemo<NotificationState | null>(() => {
        if (!userVeto.data || !contractStatusOmoc.data || !address) return null;
        if (
            !isSomeTCLockedByVeto(
                userVeto.data as Parameters<typeof isSomeTCLockedByVeto>[0],
                contractStatusOmoc.data as unknown as Parameters<
                    typeof isSomeTCLockedByVeto
                >[1],
                address
            )
        )
            return null;
        return {
            type: "warning",
            title: t("voting.veto.alert.title"),
            content: t("voting.veto.alert.text"),
            actions: [
                {
                    key: "veto-withdraw",
                    label: t("voting.veto.alert.cta"),
                    type: "primary",
                    onClick: () => {
                        void navigate("/veto/withdraw");
                    },
                },
            ],
        };
    }, [userVeto.data, contractStatusOmoc.data, address, navigate, t]);

    return (
        <AppLayout
            navigation={<MenuBar />}
            header={<SectionHeader />}
            notifications={<GlobalNotificationCenter />}
            footer={<DappFooter />}
        >
            <NetworkGuard />
            <UpdateToast />
            {rpcError.hasError && (
                <RpcErrorAlert
                    error={rpcError}
                    onRetry={() => void retryConnection()}
                    onDismiss={clearRpcError}
                />
            )}
            {protocolNotification && (
                <AppNotification
                    {...protocolNotification}
                    deliveryMode="center"
                    dismissible={false}
                    notificationId="protocol-health-alert"
                    lingerMs={4000}
                />
            )}
            {priceNotification && (
                <AppNotification
                    {...priceNotification}
                    deliveryMode="center"
                    dismissible={false}
                    notificationId="price-not-valid-alert"
                    lingerMs={4000}
                />
            )}
            {vetoNotification && (
                <AppNotification
                    {...vetoNotification}
                    deliveryMode="center"
                    dismissible={false}
                    notificationId="veto-withdrawal-alert"
                    lingerMs={4000}
                />
            )}
            {isConnected && (isWrongNetwork ? <NotConnected /> : <Outlet />)}
        </AppLayout>
    );
}
