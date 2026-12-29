import assert from "node:assert/strict";
import { test } from "node:test";

import {
    minimizeToastPresentations,
    notificationTimeout,
} from "./notificationPolicy.ts";

test("required actions cannot expire even when a caller supplies a timeout", () => {
    assert.equal(
        notificationTimeout({ requiresAction: true, autoCloseAfterMs: 1000 }),
        undefined
    );
    assert.equal(
        notificationTimeout({
            actions: [{ key: "continue" }],
            autoCloseAfterMs: 1000,
        }),
        undefined
    );
});
test("passive notices keep their configured timeout and can also be persistent", () => {
    assert.equal(
        notificationTimeout({ actions: [], autoCloseAfterMs: 10000 }),
        10000
    );
    assert.equal(notificationTimeout({}), undefined);
});

test("minimizing preserves pending actions and read state without hiding inline alerts", () => {
    const action = () => {};
    const items = [
        {
            id: "approval",
            placement: "toast",
            requiresAction: true,
            actions: [{ onClick: action }],
            record: { read: false, operationStatus: "pending" },
        },
        { id: "rpc", placement: "center" },
        { id: "old", placement: "toast", hidden: true },
    ];
    const minimized = minimizeToastPresentations(items);
    assert.equal(minimized[0].hidden, true);
    assert.equal(minimized[0].actions[0].onClick, action);
    assert.equal(minimized[0].record, items[0].record);
    assert.equal(minimized[1], items[1]);
    assert.equal(minimized[2], items[2]);
    assert.equal(items[0].hidden, undefined);
    assert.deepEqual(minimizeToastPresentations(minimized), minimized);
});
