import assert from "node:assert/strict";
import { test } from "node:test";

import { getOverlayHorizontalGeometry, getOverlayVerticalGeometry } from "./overlayGeometry.ts";

const viewport = { left: 0, top: 0, width: 1000, height: 800 };
const anchor = { left: 460, right: 610, top: 240, width: 150 };

test("keeps the overlay attached to its anchor when there is room", () => {
    const horizontal = getOverlayHorizontalGeometry(anchor, viewport, 280);
    assert.equal(horizontal.left + horizontal.width - horizontal.anchorRight - 1, anchor.right);
    assert.equal(horizontal.left + horizontal.anchorOffset + 1, anchor.left);
    const vertical = getOverlayVerticalGeometry(anchor, viewport, 200);
    assert.equal(vertical.top + vertical.anchorTop, anchor.top);
});

test("keeps the complete overlay inside the bottom of the viewport", () => {
    const vertical = getOverlayVerticalGeometry({ ...anchor, top: 740 }, viewport, 260);
    assert.ok(vertical.top + 260 + 2 <= viewport.height - 8);
    assert.ok(vertical.top >= 8);
});

test("prefers details above the summary when both directions fit", () => {
    const naturalHeight = 200;
    const summaryHeight = 70;
    const vertical = getOverlayVerticalGeometry(anchor, viewport, naturalHeight, summaryHeight);
    assert.equal(vertical.placement, "top");
    assert.equal(vertical.top + naturalHeight - summaryHeight - 12, anchor.top);
});

test("opens below when the anchor is too close to the upper edge", () => {
    const vertical = getOverlayVerticalGeometry({ ...anchor, top: 20 }, viewport, 200, 70);
    assert.equal(vertical.placement, "bottom");
    assert.equal(vertical.top, 8);
});

test("keeps the summary at the beginning of oversized scrollable content", () => {
    const vertical = getOverlayVerticalGeometry(anchor, viewport, 1000, 70);
    assert.equal(vertical.placement, "bottom");
    assert.equal(vertical.top, 8);
    assert.equal(vertical.maxHeight, viewport.height - 18);
});

test("clamps the panel within a narrow, offset viewport", () => {
    const narrow = { left: 30, top: 20, width: 240, height: 300 };
    const horizontal = getOverlayHorizontalGeometry({ ...anchor, left: 220, right: 320, width: 100 }, narrow, 280);
    assert.ok(horizontal.left >= narrow.left + 8);
    assert.ok(horizontal.left + horizontal.width <= narrow.left + narrow.width - 8);
    assert.ok(horizontal.anchorWidth >= 0);
    const vertical = getOverlayVerticalGeometry(anchor, narrow, 500);
    assert.equal(vertical.top, narrow.top + 8);
    assert.equal(vertical.maxHeight, narrow.height - 18);
});

test("accounts for the header when showing details below the summary", () => {
    const headerHeight = 48;
    const nearTop = { ...anchor, top: 100 };
    const vertical = getOverlayVerticalGeometry(nearTop, viewport, 240, 60, headerHeight);
    assert.equal(vertical.placement, "bottom");
    assert.equal(vertical.top + headerHeight + vertical.anchorTop, nearTop.top);
});

test("keeps the summary aligned when a header is present above it", () => {
    const vertical = getOverlayVerticalGeometry(anchor, viewport, 240, 60, 48);
    assert.equal(vertical.placement, "top");
    assert.equal(vertical.top + 240 - 60 - 12, anchor.top);
});
