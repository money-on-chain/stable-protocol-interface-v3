interface OverlayRect {
    left: number;
    top: number;
    right: number;
    width: number;
}

interface OverlayViewport {
    left: number;
    top: number;
    width: number;
    height: number;
}

const VIEWPORT_MARGIN = 8;
const ANCHOR_PADDING = 12;
const BORDER_SIZE = 2;

export function getOverlayHorizontalGeometry(anchor: OverlayRect, viewport: OverlayViewport, preferredWidth: number) {
    const width = Math.min(Math.max(preferredWidth, anchor.width + 2 * ANCHOR_PADDING), Math.max(1, viewport.width - 2 * VIEWPORT_MARGIN));
    const left = Math.max(viewport.left + VIEWPORT_MARGIN, Math.min(anchor.right + VIEWPORT_MARGIN - width, viewport.left + viewport.width - width - VIEWPORT_MARGIN));
    const anchorOffset = Math.max(0, Math.min(anchor.left - left - 1, width - BORDER_SIZE));
    const anchorWidth = Math.max(0, Math.min(anchor.width, width - anchorOffset - BORDER_SIZE));
    return { width, left, anchorOffset, anchorWidth, anchorRight: Math.max(0, left + width - anchor.right - 1) };
}

export function getOverlayVerticalGeometry(anchor: OverlayRect, viewport: OverlayViewport, naturalHeight: number, summaryHeight?: number, headerHeight = 0) {
    const maxHeight = Math.max(0, viewport.height - 2 * VIEWPORT_MARGIN - BORDER_SIZE);
    const height = Math.min(naturalHeight + BORDER_SIZE, maxHeight + BORDER_SIZE);
    const clampTop = (top: number) => Math.max(viewport.top + VIEWPORT_MARGIN, Math.min(top, viewport.top + viewport.height - VIEWPORT_MARGIN - height));
    const preferredBelow = anchor.top - ANCHOR_PADDING - headerHeight;
    const preferredAbove = anchor.top - Math.max(0, naturalHeight - (summaryHeight ?? naturalHeight) - ANCHOR_PADDING);
    const below = clampTop(preferredBelow);
    const above = clampTop(preferredAbove);
    // If the panel cannot fit on screen, retain the summary at the start of its scrollable content.
    const openAbove = summaryHeight !== undefined && naturalHeight <= maxHeight && Math.abs(above - preferredAbove) <= Math.abs(below - preferredBelow);
    const top = openAbove ? above : below;
    return { top, maxHeight, anchorTop: openAbove ? ANCHOR_PADDING : Math.min(ANCHOR_PADDING, Math.max(0, anchor.top - top - headerHeight)), placement: openAbove ? "top" : "bottom" };
}
