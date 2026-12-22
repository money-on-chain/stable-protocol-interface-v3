import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAccount, usePublicClient } from "wagmi";

import settings from "../../settings";
import { ALLOWED_CHAIN } from "../../wagmiConfig";
import { useNotifications } from "./NotificationProvider";
import { readApprovals, saveApproval } from "./operations";
import { isRecord, readLocal } from "./storage";

/** Reconciles receipts, never signs or reconstructs transaction arguments. */
export function OperationRecovery() {
    const { address } = useAccount();
    const client = usePublicClient({ chainId: ALLOWED_CHAIN.id });
    const { notify } = useNotifications();
    const { i18n } = useTranslation();
    useEffect(() => {
        if (!address || !client) return;
        let disposed = false;
        let busy = false;
        const announced = new Set<string>();
        const check = async () => {
            if (busy || disposed) return;
            busy = true;
            try {
                for (const saved of readApprovals(address)) {
                    if (
                        disposed ||
                        saved.account.toLowerCase() !== address.toLowerCase()
                    )
                        continue;
                    // Cached terminal outcomes belong to history, not a fresh
                    // session's actionable alerts. Pending receipts are checked
                    // against the network before emitting a new outcome.
                    if (saved.status !== "pending") continue;
                    let item = saved;
                    if (item.status === "pending") {
                        try {
                            const receipt = await client.getTransactionReceipt({
                                hash: item.hash,
                            });
                            if (disposed) return;
                            item = {
                                ...item,
                                status:
                                    receipt.status === "success"
                                        ? "confirmed"
                                        : "failed",
                            };
                            saveApproval(item);
                        } catch {
                            // Keep pending: absence of a receipt does not establish failure.
                        } // Not mined or RPC unavailable: outcome remains unknown.
                    }
                    const historyKey = `notifications:v1:${settings.project}:${ALLOWED_CHAIN.id}:${address.toLowerCase()}`;
                    if (
                        announced.has(`${item.id}:${item.status}`) ||
                        readLocal(historyKey, isRecord).some(
                            (record) =>
                                record.id === item.id &&
                                record.operationStatus === item.status
                        )
                    )
                        continue;
                    announced.add(`${item.id}:${item.status}`);
                    const es = i18n.language.startsWith("es");
                    const pending = item.status === "pending";
                    const success = item.status === "confirmed";
                    if (pending) {
                        const title = es
                            ? "Autorización pendiente"
                            : "Approval pending";
                        const content = es
                            ? "Esperando confirmación en la red. El resultado se comprobará al volver a abrir esta aplicación."
                            : "Waiting for network confirmation. The result will be checked when you reopen this application.";
                        notify({
                            id: item.id,
                            groupId: item.id,
                            kind: "event",
                            placement: "history",
                            record: {
                                id: item.id,
                                title,
                                content,
                                createdAt: item.createdAt,
                                read: false,
                                route: item.route,
                                operationStatus: "pending",
                            },
                        });
                        continue;
                    }
                    const title = success
                        ? es
                            ? "Autorización confirmada"
                            : "Approval confirmed"
                        : es
                          ? "Autorización fallida"
                          : "Approval failed";
                    const content = success
                        ? es
                            ? "Revisá la operación y las condiciones actuales antes de continuar."
                            : "Review the operation and current conditions before continuing."
                        : es
                          ? "La transacción de autorización falló. Revisá la operación antes de reintentar."
                          : "The approval transaction failed. Review the operation before retrying.";
                    notify({
                        id: item.id,
                        groupId: item.id,
                        kind: "event",
                        placement: "toast",
                        type: success ? "success" : "error",
                        title,
                        content,
                        dismissible: true,
                        autoCloseAfterMs: 10000,
                        requiresAction: success,
                        attention: success,
                        actions: [
                            {
                                key: "review",
                                label: es
                                    ? "Revisar operación"
                                    : "Review operation",
                                href: item.route,
                            },
                        ],
                        record: {
                            id: item.id,
                            operationStatus: item.status,
                            title,
                            content,
                            type: success ? "success" : "error",
                            createdAt: item.createdAt,
                            read: false,
                            route: item.route,
                            requiresAction: success,
                        },
                    });
                }
            } finally {
                busy = false;
            }
        };
        void check();
        const timer = window.setInterval(() => void check(), 5000);
        const changed = () => void check();
        window.addEventListener("app-approval-updated", changed);
        window.addEventListener("focus", changed);
        return () => {
            disposed = true;
            window.clearInterval(timer);
            window.removeEventListener("app-approval-updated", changed);
            window.removeEventListener("focus", changed);
        };
    }, [address, client, notify, i18n.language]);
    return null;
}
