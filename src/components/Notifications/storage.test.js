import assert from "node:assert/strict";
import { test } from "node:test";

import {
    isRecord,
    readHistory,
    readLocal,
    retainHistory,
    writeHistory,
    writeLocal,
} from "./storage.ts";

const record = (id, overrides = {}) => ({
    id,
    title: "Confirmed",
    content: "Review",
    createdAt: Date.now(),
    read: false,
    ...overrides,
});
test("invalid and expired history cannot be restored", () => {
    assert.equal(isRecord(null), false);
    assert.equal(
        isRecord(record("old", { createdAt: Date.now() - 31 * 86400000 })),
        false
    );
    assert.equal(
        isRecord(record("future", { createdAt: Date.now() + 86400000 })),
        false
    );
    assert.equal(
        isRecord(record("external", { route: "https://example.com" })),
        false
    );
    assert.equal(isRecord(record("valid", { route: "#/exchange" })), true);
});
test("history retains the latest 100 eligible events", () => {
    const items = Array.from({ length: 105 }, (_, index) =>
        record(String(index))
    );
    const kept = retainHistory([record("old", { createdAt: 1 }), ...items]);
    assert.equal(kept.length, 100);
    assert.equal(kept[0].id, "5");
    assert.equal(kept[99].id, "104");
});
test("corrupt or blocked local storage does not break memory-only operation", () => {
    globalThis.localStorage = {
        getItem: () => "{invalid",
        setItem: () => {
            throw new Error("Quota");
        },
    };
    assert.deepEqual(readLocal("test", isRecord), []);
    assert.doesNotThrow(() => writeLocal("test", [record("1")]));
    globalThis.localStorage = {
        getItem: () => {
            throw new Error("Blocked");
        },
    };
    assert.deepEqual(readLocal("test", isRecord), []);
    delete globalThis.localStorage;
});

test("reload restores historical facts without stale routes or pending actions", () => {
    const historical = record("approval", {
        route: "#/exchange",
        requiresAction: true,
        operationStatus: "confirmed",
        actions: [{ key: "continue" }],
    });
    globalThis.localStorage = { getItem: () => JSON.stringify([historical]) };
    try {
        assert.deepEqual(readHistory("history"), [
            record("approval", {
                createdAt: historical.createdAt,
                operationStatus: "confirmed",
            }),
        ]);
    } finally {
        delete globalThis.localStorage;
    }
});

test("history writes exclude session actions and clearing affects only the selected scope", () => {
    const data = new Map();
    globalThis.localStorage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    try {
        writeHistory("account-a", [
            record("one", { route: "#/exchange", requiresAction: true }),
        ]);
        writeHistory("account-b", [record("two")]);
        const stored = JSON.parse(data.get("account-a"));
        assert.equal("route" in stored[0], false);
        assert.equal("requiresAction" in stored[0], false);
        writeHistory("account-a", []);
        assert.deepEqual(readHistory("account-a"), []);
        assert.equal(readHistory("account-b")[0].id, "two");
    } finally {
        delete globalThis.localStorage;
    }
});
