import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { test } from "node:test";

import { createRequestSignal } from "./requestSignal.ts";

test("supports cancellation without AbortSignal.any or AbortSignal.timeout", () => {
    const any = Object.getOwnPropertyDescriptor(AbortSignal, "any");
    const timeout = Object.getOwnPropertyDescriptor(AbortSignal, "timeout");
    Object.defineProperty(AbortSignal, "any", {
        configurable: true,
        value: undefined,
    });
    Object.defineProperty(AbortSignal, "timeout", {
        configurable: true,
        value: undefined,
    });
    try {
        const parent = new AbortController();
        const request = createRequestSignal(parent.signal);
        assert.equal(request.signal.aborted, false);
        parent.abort();
        assert.equal(request.signal.aborted, true);
        request.dispose();
    } finally {
        Object.defineProperty(AbortSignal, "any", any);
        Object.defineProperty(AbortSignal, "timeout", timeout);
    }
});

test("honors a deadline and releases the parent listener", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const parent = new AbortController();
    const request = createRequestSignal(parent.signal, 50);
    context.mock.timers.tick(49);
    assert.equal(request.signal.aborted, false);
    context.mock.timers.tick(1);
    assert.equal(request.signal.aborted, true);
    request.dispose();
    assert.equal(getEventListeners(parent.signal, "abort").length, 0);
});

test("disposing a completed request cancels its timer and listener", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const parent = new AbortController();
    const request = createRequestSignal(parent.signal, 10);
    request.dispose();
    parent.abort();
    context.mock.timers.tick(100);
    assert.equal(request.signal.aborted, false);
    assert.equal(getEventListeners(parent.signal, "abort").length, 0);
});

test("immediately cancels a request whose caller already aborted", () => {
    const parent = new AbortController();
    parent.abort();
    const request = createRequestSignal(parent.signal);
    assert.equal(request.signal.aborted, true);
    assert.equal(getEventListeners(parent.signal, "abort").length, 0);
    request.dispose();
});
