import assert from "node:assert/strict";
import { test } from "node:test";

import { notificationTimeout } from "./notificationPolicy.ts";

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
