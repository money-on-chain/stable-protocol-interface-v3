import assert from "node:assert/strict";
import { test } from "node:test";

import { selectToastGroups } from "./toastGroups.ts";

test("only three recent groups are presented; overflow is available through local expansion", () => {
    const groups = ["d", "c", "b", "a"].map((id) => ({ id }));
    const suppressed = new Set();
    const { visible, overflow } = selectToastGroups(groups, suppressed);
    assert.deepEqual(
        visible.map((item) => item.id),
        ["d", "c", "b"]
    );
    assert.equal(overflow, 1);
    // Expiring a visible toast must not start showing the overflow as a delayed toast.
    assert.deepEqual(
        selectToastGroups(groups.slice(1), suppressed).visible.map(
            (item) => item.id
        ),
        ["c", "b"]
    );
});
test("new updates to a suppressed operation can request a fresh presentation", () => {
    const suppressed = new Set(["approval:0"]);
    const result = selectToastGroups(
        [{ id: "approval", revision: 1 }],
        suppressed
    );
    assert.equal(result.visible.length, 1);
    assert.equal(result.overflow, 0);
});

test("short desktop viewports can limit the compact stack without queueing overflow", () => {
    const suppressed = new Set();
    const items = ["a", "b", "c"].map((id) => ({ id }));
    const result = selectToastGroups(items, suppressed, 2);
    assert.equal(result.visible.length, 2);
    assert.equal(result.overflow, 1);
    assert.deepEqual(
        selectToastGroups(items.slice(1), suppressed, 2).visible.map(
            (item) => item.id
        ),
        ["b"]
    );
});
