import assert from "node:assert/strict";
import { test } from "node:test";

import { isQueuedRow, rowExtra, rowStatus } from "./lendingOperationRows.ts";

const queuedBorrow = {
    eventName: "Borrow",
    status: 0,
    extra: { operType: 1, operTypeName: "BORROW", amount: "5" },
};

test("executed event rows are confirmed", () => {
    const row = { eventName: "Borrow", status: 1, extra: { tpAmount: "5" } };
    assert.equal(isQueuedRow(row), false);
    assert.equal(rowStatus(row), "confirmed");
    // Older API builds return no status at all
    assert.equal(rowStatus({ eventName: "Deposit", extra: { tpAmount: "5" } }), "confirmed");
});

test("queued rows are pending, queue errors failed", () => {
    assert.equal(rowStatus(queuedBorrow), "pending");
    assert.equal(rowStatus({ ...queuedBorrow, status: -1 }), "failed");
    assert.equal(isQueuedRow({ ...queuedBorrow, status: -1 }), false);
});

test("queued rows are recognised without a status field", () => {
    const { status: _status, ...row } = queuedBorrow;
    assert.equal(isQueuedRow(row), true);
    assert.equal(rowStatus(row), "pending");
});

test("a queued row's amount goes to the field its final event uses", () => {
    assert.equal(rowExtra(queuedBorrow).tpAmount, "5");
    assert.equal(
        rowExtra({ eventName: "RemoveACfromVault", extra: { operType: 2, amount: "7" } }).acAmount,
        "7"
    );
    const repay = rowExtra({ eventName: "RepayWithAC", extra: { operType: 3, amount: "9" } });
    assert.equal(repay.creditUnits, "9");
    assert.equal(repay.tpAmount, undefined); // only known once executed
});

test("rows that already carry the field are left alone", () => {
    const extra = { tpAmount: "3" };
    assert.equal(rowExtra({ eventName: "Borrow", extra }), extra);
    assert.deepEqual(rowExtra({ eventName: "Deposit", extra: { amount: "1" } }), { amount: "1" });
    assert.deepEqual(rowExtra({ eventName: "Borrow" }), {});
});
