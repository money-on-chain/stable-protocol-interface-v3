import { createRequestSignal } from "../../../helpers/requestSignal";
import {
    chartCsv,
    chartJpeg,
    downloadChart,
    standaloneChartSvg,
} from "./chartExport";
import { type ChartMountOptions, createChartRoot } from "./markup";
import { parseWarehouseHistory } from "./warehouseHistory";
export interface ChartPoint {
    time: number;
    value: number | null;
}
export function clampRange(
    start: number,
    end: number,
    min: number,
    max: number,
    minimumSpan: number
): [number, number] {
    const span = Math.min(max - min, Math.max(minimumSpan, end - start));
    const left = Math.max(min, Math.min(start, max - span));
    return [left, left + span];
}
export function periodStart(max: number, min: number, months: number): number {
    const d = new Date(max),
        day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - months);
    const lastDay = new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)
    ).getUTCDate();
    d.setUTCDate(Math.min(day, lastDay));
    return Math.max(min, d.getTime());
}
export function chartBounds(
    points: ChartPoint[],
    start: number,
    end: number,
    autoScale: boolean
) {
    const values = points
        .filter(
            (p) =>
                (!autoScale || (p.time >= start && p.time <= end)) &&
                p.value !== null
        )
        .map((p) => p.value!);
    if (!values.length) return null;
    const low = Math.min(...values),
        high = Math.max(...values),
        pad = (high - low || Math.abs(high) * 0.05 || 1) * 0.12;
    return {
        min: low >= 0 ? Math.max(0, low - pad) : low - pad,
        max: high + pad,
    };
}
export function roundAxisTicks(min: number, max: number): number[] {
    const raw = (max - min) / 5;
    if (!Number.isFinite(raw) || raw <= 0) return [];
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const normalized = raw / magnitude;
    const step =
        ([1, 2, 2.5, 5, 10].find((value) => value >= normalized) ?? 10) *
        magnitude;
    const result: number[] = [];
    for (
        let index = Math.ceil(min / step);
        index * step <= max + step * 1e-9;
        index++
    )
        result.push(Number((index * step).toPrecision(12)));
    return result;
}
// Split exactly at the interpolated crossing, keeping one continuous historical curve.
export function splitComparison(source: ChartPoint[], reference: ChartPoint[]) {
    const values = new Map(reference.map((point) => [point.time, point.value]));
    const above: ChartPoint[][] = [],
        below: ChartPoint[][] = [];
    let previous: { point: ChartPoint; difference: number } | null = null;
    let segment: ChartPoint[] = [];
    let positive = true;
    const flush = () => {
        if (segment.length) (positive ? above : below).push(segment);
        segment = [];
    };
    for (const point of source) {
        const comparison = values.get(point.time);
        if (point.value === null || comparison == null) {
            flush();
            previous = null;
            continue;
        }
        const difference = point.value - comparison;
        const nextPositive = difference >= 0;
        if (previous && nextPositive !== positive) {
            const fraction =
                previous.difference / (previous.difference - difference);
            const crossing = {
                time:
                    previous.point.time +
                    (point.time - previous.point.time) * fraction,
                value:
                    previous.point.value! +
                    (point.value - previous.point.value!) * fraction,
            };
            segment.push(crossing);
            flush();
            segment = [crossing];
        }
        positive = nextPositive;
        segment.push(point);
        previous = { point, difference };
    }
    flush();
    return { above, below };
}

export function mountTimeSeriesChart(
    host: HTMLElement,
    options: ChartMountOptions
) {
    const root = createChartRoot(options);
    host.append(root);
    const lifecycle = new AbortController();
    const copy = options.copy;
    const locale = options.locale;
    const date = new Intl.DateTimeFormat(locale, {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
    const number = new Intl.NumberFormat(locale, {
        maximumFractionDigits: root.dataset.unit === "BTC" ? 6 : 2,
    });
    const $ = <T extends Element = HTMLElement>(selector: string) =>
        root.querySelector<T>(selector)!;
    const plot = $(".plot"),
        svg = $<SVGSVGElement>(".plot > svg"),
        grid = $("[data-grid]");
    const line = $("[data-line]"),
        area = $("[data-area]"),
        selection = $("[data-selection]");
    const cursor = $("[data-cursor]"),
        dot = $("[data-dot]"),
        tooltip = $("[data-tooltip]");
    const status = $("[data-status]"),
        retry = $<HTMLButtonElement>("[data-retry]");
    const miniTemplate = $("[data-mini]");
    const configs = JSON.parse(root.dataset.series!) as {
        prediction?: boolean;
        compare?: boolean;
        belowLabel?: string;
        aboveLabel?: string;
        label: string;
        color: string;
        lineWidth?: number;
        fillOpacity?: number;
        axis?: "left" | "right";
        unit?: string;
    }[];
    const format = (value: number, unit = root.dataset.unit ?? "%") =>
        `${number.format(value)}${unit ? " " + unit : ""}`;
    const compact = new Intl.NumberFormat(locale, {
        notation: root.dataset.unit === "BTC" ? "standard" : "compact",
        maximumFractionDigits: root.dataset.unit === "BTC" ? 4 : 1,
    });
    const dualAxis = configs.some((config) => config.axis === "right");
    let chartWidth = Math.max(1, plot.clientWidth);
    let chartHeight = Math.max(1, plot.clientHeight);
    let bottom = chartHeight - 40;
    let left = 72,
        right = chartWidth - (dualAxis ? 100 : 22),
        width = right - left;
    const annotations = JSON.parse(root.dataset.annotations || "[]") as {
        date: string;
        value: number;
        label: string;
        dx?: number;
        dy?: number;
        href?: string;
    }[];
    const scales: Record<string, { min: number; max: number }> = {
        left: { min: 0, max: 1 },
        right: { min: 0, max: 1 },
    };
    $("clipPath rect").setAttribute("width", String(width));
    $("[data-navigator]").style.marginRight =
        `${((chartWidth - right) / chartWidth) * 100}%`;
    const legendTargets: Record<string, HTMLElement> = {};
    if (dualAxis) {
        for (const axis of ["left", "right"]) {
            const group = document.createElement("div"),
                items = document.createElement("div");
            group.className = "legend-axis";
            group.dataset.axis = axis;
            group.setAttribute("role", "group");
            const label = axis === "left" ? copy.leftAxis : copy.rightAxis;
            group.setAttribute("aria-label", label);
            items.className = "legend-axis-items";
            group.append(items);
            $("[data-legend]").append(group);
            legendTargets[axis] = items;
        }
    }
    const layers = configs.map((config, index) => {
        const nextLine = line.cloneNode(true) as SVGElement,
            nextArea = area.cloneNode(true) as SVGElement,
            nextDot = dot.cloneNode(true) as SVGElement;
        const nextMini = miniTemplate.cloneNode(true) as SVGElement;
        const badge = $("[data-last]").cloneNode(true) as HTMLElement;
        const gradient = $("linearGradient").cloneNode(true) as SVGElement;
        gradient.id = `${$("linearGradient").id}-${index}`;
        const stops = gradient.querySelectorAll("stop");
        stops.forEach((stop) => stop.setAttribute("stop-color", config.color));
        stops[0].setAttribute(
            "stop-opacity",
            String(config.fillOpacity ?? 0.12)
        );
        $("defs").append(gradient);
        nextLine.setAttribute("stroke", config.color);
        nextLine.setAttribute("stroke-width", String(config.lineWidth ?? 3));
        nextArea.setAttribute("fill", `url(#${gradient.id})`);
        nextDot.setAttribute("fill", config.color);
        nextMini.setAttribute("stroke", config.color);
        line.parentElement!.insertBefore(nextArea, cursor);
        line.parentElement!.insertBefore(nextLine, cursor);
        line.parentElement!.insertBefore(nextDot, selection);
        miniTemplate.parentElement!.insertBefore(nextMini, $("[data-window]"));
        const belowArea = config.compare
            ? (nextArea.cloneNode(true) as SVGElement)
            : null;
        if (belowArea) {
            const negativeGradient = gradient.cloneNode(true) as SVGElement;
            negativeGradient.id = `${gradient.id}-negative`;
            const styleGradient = (target: SVGElement, color: string) => {
                const stops = target.querySelectorAll("stop");
                stops.forEach((stop) => stop.setAttribute("stop-color", color));
                stops[0].setAttribute("stop-opacity", "0.18");
                stops[stops.length - 1].setAttribute("stop-opacity", "0");
            };
            styleGradient(gradient, "var(--color-semantic-positive)");
            styleGradient(negativeGradient, "var(--color-semantic-negative)");
            negativeGradient
                .querySelector("stop")!
                .setAttribute(
                    "stop-opacity",
                    "var(--chart-negative-fill-opacity, 0.18)"
                );
            $("defs").append(negativeGradient);
            nextArea.setAttribute("fill", `url(#${gradient.id})`);
            belowArea.setAttribute("fill", `url(#${negativeGradient.id})`);
            nextLine.parentElement!.insertBefore(belowArea, nextLine);
        }
        plot.append(badge);
        badge.style.background = config.color;
        const legend = document.createElement("span"),
            swatch = document.createElement("i");
        swatch.style.setProperty("--series-color", config.color);
        legend.append(swatch, document.createTextNode(config.label));
        (legendTargets[config.axis ?? "left"] ?? $("[data-legend]")).append(
            legend
        );
        if (config.compare) {
            const aboveLegend = document.createElement("span"),
                aboveSwatch = document.createElement("i");
            aboveSwatch.classList.add("legend-area");
            aboveSwatch.style.setProperty(
                "--series-color",
                "var(--color-semantic-positive)"
            );
            aboveLegend.classList.add("legend-area-item");
            aboveLegend.append(
                aboveSwatch,
                document.createTextNode(config.aboveLabel ?? "Above prediction")
            );
            $("[data-legend]").append(aboveLegend);
            const belowLegend = document.createElement("span"),
                belowSwatch = document.createElement("i");
            belowSwatch.classList.add("legend-area");
            belowSwatch.style.setProperty(
                "--series-color",
                "var(--color-semantic-negative)"
            );
            belowLegend.classList.add("legend-area-item");
            belowLegend.append(
                belowSwatch,
                document.createTextNode(config.belowLabel ?? "Below prediction")
            );
            $("[data-legend]").append(belowLegend);
        }
        return {
            belowArea,
            config,
            line: nextLine,
            area: nextArea,
            dot: nextDot,
            mini: nextMini,
            badge,
            points: [] as ChartPoint[],
        };
    });
    // Keep both line references together, followed by the shaded-area references.
    $("[data-legend]")
        .querySelectorAll(".legend-area-item")
        .forEach((item) => $("[data-legend]").append(item));
    line.remove();
    area.remove();
    dot.remove();
    miniTemplate.remove();
    $("[data-last]").remove();
    const controls = root.querySelectorAll<HTMLButtonElement>(
        ".toolbar button, [data-export]"
    );
    let points: ChartPoint[] = [],
        min = 0,
        max = 1,
        start = 0,
        end = 1,
        pan = false;
    let spacePan = false;
    const isPan = () => pan || spacePan;
    const syncCursor = () => {
        plot.style.cursor = isPan() ? "grab" : "crosshair";
    };
    const pointers = new Map<number, number>();
    let gesture: {
        x: number;
        start: number;
        end: number;
        distance?: number;
        center?: number;
        panned?: boolean;
    } | null = null;
    const px = (time: number) =>
        left + ((time - start) / (end - start)) * width;
    const py = (value: number, axis = "left") =>
        bottom -
        ((value - scales[axis].min) / (scales[axis].max - scales[axis].min)) *
            (bottom - 16);
    const pointerX = (event: PointerEvent | WheelEvent) =>
        Math.max(
            left,
            Math.min(
                right,
                ((event.clientX - plot.getBoundingClientRect().left) /
                    plot.clientWidth) *
                    chartWidth
            )
        );
    function positionBadge(
        layer: (typeof layers)[number],
        point: ChartPoint,
        hover: boolean,
        occupied: number[]
    ) {
        layer.badge.hidden = point.value === null;
        if (point.value === null) return;
        let top = py(point.value, layer.config.axis);
        top = Math.max(16, Math.min(plot.clientHeight - 30, top));
        while (occupied.some((y) => Math.abs(y - top) < 27)) {
            top += 27;
            if (top > plot.clientHeight - 30) {
                top = Math.min(...occupied) - 27;
                break;
            }
        }
        top = Math.max(16, top);
        occupied.push(top);
        layer.badge.textContent = `${format(point.value, layer.config.unit ?? root.dataset.unit)}${layers.length > 1 && layer.config.label !== (layer.config.unit ?? root.dataset.unit) ? " · " + layer.config.label : ""}`;
        layer.badge.style.top = `${top}px`;
        const anchorAtPoint = hover || point.time < end;
        layer.badge.style.right = anchorAtPoint
            ? "auto"
            : `${((chartWidth - right) / chartWidth) * 100}%`;
        if (anchorAtPoint) {
            layer.badge.style.left = "0";
            layer.badge.style.left = `${Math.max(0, Math.min(plot.clientWidth - layer.badge.offsetWidth, px(point.time) + 12))}px`;
        } else layer.badge.style.left = "auto";
        layer.badge.title = `${layer.config.label} · ${date.format(point.time)}`;
    }
    function hideTip() {
        tooltip.hidden = true;
        $("[data-cursor-date]").hidden = true;
        cursor.setAttribute("visibility", "hidden");
        const occupied: number[] = [];
        layers.forEach((layer) => {
            layer.dot.setAttribute("visibility", "hidden");
            const last = layer.points
                .filter(
                    (p) => p.time >= start && p.time <= end && p.value !== null
                )
                .slice(-1)[0];
            layer.badge.hidden = !last;
            if (last) positionBadge(layer, last, false, occupied);
        });
    }
    function setRange(a: number, b: number) {
        [start, end] = clampRange(
            a,
            b,
            min,
            max,
            Math.min(86400000 * 3, max - min)
        );
        draw();
    }
    function zoom(factor: number, anchor = 0.5) {
        const span = (end - start) * factor;
        const center = start + (end - start) * anchor;
        setRange(center - span * anchor, center + span * (1 - anchor));
    }
    function draw() {
        chartWidth = Math.max(1, plot.clientWidth);
        chartHeight = Math.max(1, plot.clientHeight);
        bottom = chartHeight - 40;
        svg.setAttribute("viewBox", `0 0 ${chartWidth} ${chartHeight}`);
        $("clipPath rect").setAttribute(
            "height",
            String(Math.max(1, bottom - 16))
        );
        selection.setAttribute("height", String(Math.max(1, bottom - 16)));
        cursor.setAttribute("y2", String(bottom));
        if (!points.length) return;
        hideTip();
        const autoScale = $<HTMLInputElement>("[data-auto-scale]").checked;
        grid.replaceChildren();
        function el(tag: string, attrs: Record<string, string>, text?: string) {
            const item = document.createElementNS(
                "http://www.w3.org/2000/svg",
                tag
            );
            Object.entries(attrs).forEach(([k, v]) => item.setAttribute(k, v));
            if (text) item.textContent = text;
            grid.append(item);
            return item;
        }
        const axes = ["left", "right"].map((axis) => {
            const members = layers.filter(
                (layer) => (layer.config.axis ?? "left") === axis
            );
            const bounds = chartBounds(
                members.flatMap((layer) => layer.points),
                start,
                end,
                autoScale
            );
            // BTC returns use holding bitcoin as the benchmark, so keep 0% in view.
            if (bounds && options.currency === "btc") {
                bounds.min = Math.min(bounds.min, 0);
                bounds.max = Math.max(bounds.max, 0);
            }
            if (bounds) scales[axis] = bounds;
            const units = [
                ...new Set(
                    members.map(
                        (layer) => layer.config.unit ?? root.dataset.unit ?? "%"
                    )
                ),
            ];
            const values = bounds ? roundAxisTicks(bounds.min, bounds.max) : [];
            const ticks = values.map((value) => compact.format(value));
            return {
                axis,
                members,
                bounds,
                unit: units.join(" · "),
                ticks,
                values,
            };
        });
        function measure(labels: string[]) {
            const sample = el("text", {
                "font-size": "12",
                visibility: "hidden",
            });
            let measured = 0;
            labels.forEach((label) => {
                sample.textContent = label;
                measured = Math.max(
                    measured,
                    (sample as SVGTextElement).getComputedTextLength()
                );
            });
            sample.remove();
            return Math.min(180, Math.max(48, Math.ceil(measured) + 22));
        }
        left = measure(
            axes[0].ticks.map(
                (tick) => `${tick}${axes[0].unit ? " " + axes[0].unit : ""}`
            )
        );
        right = dualAxis
            ? chartWidth -
              measure(
                  axes[1].ticks.map(
                      (tick) =>
                          `${tick}${axes[1].unit ? " " + axes[1].unit : ""}`
                  )
              )
            : chartWidth - 22;
        width = right - left;
        const clip = $("clipPath rect");
        clip.setAttribute("x", String(left));
        clip.setAttribute("width", String(width));
        $("[data-navigator]").style.marginLeft =
            `${(left / chartWidth) * 100}%`;
        $("[data-navigator]").style.marginRight =
            `${((chartWidth - right) / chartWidth) * 100}%`;
        // Shade gaps without interpolating or inventing returns for unavailable dates.
        const availability = new Map<number, boolean>();
        points.forEach((point) =>
            availability.set(
                point.time,
                Boolean(availability.get(point.time)) || point.value !== null
            )
        );
        let gapStart: number | null = start;
        const gaps: { start: number; end: number }[] = [];
        [...availability.entries()]
            .sort(([a], [b]) => a - b)
            .forEach(([time, available]) => {
                if (time <= start) {
                    gapStart = available ? null : start;
                    return;
                }
                if (time > end) return;
                if (available && gapStart !== null) {
                    gaps.push({ start: gapStart, end: time });
                    gapStart = null;
                } else if (!available && gapStart === null) gapStart = time;
            });
        if (gapStart !== null) gaps.push({ start: gapStart, end });
        const availabilityNote = $("[data-availability-note]");
        availabilityNote.hidden = gaps.length === 0;
        const firstAvailable = points.find((point) => point.value !== null);
        availabilityNote.textContent = firstAvailable
            ? copy.availableFrom.replace(
                  "{{date}}",
                  date.format(firstAvailable.time)
              )
            : copy.unavailableHistoryNote;
        const gapCards = $("[data-gap-cards]");
        gapCards.replaceChildren();
        gaps.forEach((gap) => {
            const x = px(gap.start),
                gapWidth = px(gap.end) - x;
            el("rect", {
                x: String(x),
                y: "16",
                width: String(Math.max(0, gapWidth)),
                height: String(Math.max(1, bottom - 16)),
                fill: `url(#${$("[data-gap-pattern]").id})`,
                "data-unavailable-history": "",
            });
            if (gap.end < end)
                el("line", {
                    x1: String(px(gap.end)),
                    x2: String(px(gap.end)),
                    y1: "16",
                    y2: String(bottom),
                    stroke: "var(--muted)",
                    "stroke-opacity": ".5",
                    "stroke-dasharray": "3 6",
                });
            if (gapWidth < 240) return;
            const card = document.createElement("div");
            card.className = "history-gap-card";
            card.style.left = `${((x + gapWidth / 2) / chartWidth) * 100}%`;
            card.style.top = `${((bottom + 16) / 2 / chartHeight) * 100}%`;
            card.style.maxWidth = `${Math.min(300, gapWidth - 40)}px`;
            card.innerHTML =
                '<svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="10" stroke="currentColor" stroke-width="1.3"/><path d="M14 8v6l4 2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg><strong></strong><p></p><small></small>';
            card.querySelector("strong")!.textContent = copy.unavailableHistory;
            card.querySelector("p")!.textContent =
                copy.unavailableHistoryDetail;
            card.querySelector("small")!.textContent =
                `${date.format(gap.start)} — ${date.format(gap.end)}`;
            gapCards.append(card);
        });
        axes.forEach(({ axis, bounds, unit, ticks, values }) => {
            if (!bounds) return;
            ticks.forEach((tick, i) => {
                const y = py(values[i], axis),
                    x = axis === "left" ? left - 12 : right + 12;
                const color = dualAxis
                    ? axis === "left"
                        ? "#00c76a"
                        : "#ffb800"
                    : "var(--border)";
                el("line", {
                    x1: String(left),
                    x2: String(right),
                    y1: String(y),
                    y2: String(y),
                    stroke: values[i] === 0 ? "var(--text)" : color,
                    "stroke-width": values[i] === 0 ? "1.5" : "1",
                    "stroke-opacity":
                        values[i] === 0 ? ".85" : dualAxis ? ".16" : ".55",
                    "stroke-dasharray": axis === "right" ? "5 5" : "none",
                    "data-zero-reference": String(values[i] === 0),
                });
                if (dualAxis)
                    el("line", {
                        x1: String(axis === "left" ? left - 5 : right),
                        x2: String(axis === "left" ? left : right + 5),
                        y1: String(y),
                        y2: String(y),
                        stroke: color,
                        "stroke-opacity": ".6",
                    });
                el(
                    "text",
                    {
                        x: String(x),
                        y: String(y + 4),
                        "text-anchor": axis === "left" ? "end" : "start",
                        "font-weight": values[i] === 0 ? "700" : "400",
                        fill:
                            values[i] === 0
                                ? "var(--text)"
                                : dualAxis
                                  ? axis === "left"
                                      ? "#75ae91"
                                      : "#c8af7a"
                                  : "var(--muted)",
                        "font-size": "12",
                    },
                    `${tick}${unit ? " " + unit : ""}`
                );
            });
        });
        const ticks = plot.clientWidth < 600 ? 3 : 5;
        for (let i = 0; i < ticks; i++) {
            const time = start + ((end - start) * i) / (ticks - 1);
            el(
                "text",
                {
                    x: String(px(time)),
                    y: String(chartHeight - 14),
                    "text-anchor":
                        i === 0 ? "start" : i === ticks - 1 ? "end" : "middle",
                    fill: "var(--muted)",
                    "font-size": "12",
                },
                date.format(time)
            );
        }
        const badgePositions: number[] = [];
        layers.forEach((layer) => {
            const source = layer.points;
            const visible = source.filter(
                (p, i) =>
                    (p.time >= start && p.time <= end) ||
                    (p.time < start && source[i + 1]?.time >= start) ||
                    (p.time > end && source[i - 1]?.time <= end)
            );
            let path = "",
                fill = "",
                segment: ChartPoint[] = [];
            function flush() {
                if (!segment.length) return;
                const d = segment
                    .map(
                        (p, i) =>
                            `${i ? "L" : "M"}${px(p.time).toFixed(2)},${py(p.value!, layer.config.axis).toFixed(2)}`
                    )
                    .join(" ");
                // A single complete period has no line segment; show its observation as a dot.
                path +=
                    segment.length === 1
                        ? `M${px(segment[0].time) - 3},${py(segment[0].value!, layer.config.axis)} a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0 `
                        : d + " ";
                fill += `${d} L${px(segment.slice(-1)[0].time)},${bottom} L${px(segment[0].time)},${bottom} Z `;
                segment = [];
            }
            visible.forEach((p) => {
                if (p.value === null) flush();
                else segment.push(p);
            });
            flush();
            if (layer.belowArea) {
                const reference = layers.find(
                    (member) => member.config.prediction
                );
                const polygons = splitComparison(
                    visible,
                    reference?.points ?? []
                );
                const drawAreas = (groups: ChartPoint[][]) =>
                    groups
                        .map(
                            (group) =>
                                group
                                    .map(
                                        (point, index) =>
                                            `${index ? "L" : "M"}${px(point.time).toFixed(2)},${py(point.value!, layer.config.axis).toFixed(2)}`
                                    )
                                    .join(" ") +
                                ` L${px(group[group.length - 1].time).toFixed(2)},${bottom} L${px(group[0].time).toFixed(2)},${bottom} Z`
                        )
                        .join(" ");
                fill = drawAreas(polygons.above);
                layer.belowArea.setAttribute("d", drawAreas(polygons.below));
            }
            layer.line.setAttribute("d", path);
            layer.area.setAttribute("d", fill);
            const last = source
                .filter(
                    (p) => p.time >= start && p.time <= end && p.value !== null
                )
                .slice(-1)[0];
            layer.badge.hidden = !last;
            if (last) positionBadge(layer, last, false, badgePositions);
        });
        const annotationLayer = $("[data-annotations-layer]");
        annotationLayer.replaceChildren();
        const noteBoxes: {
            left: number;
            right: number;
            top: number;
            bottom: number;
        }[] = [];
        annotations.forEach((note) => {
            const time = Date.parse(note.date + "T00:00:00Z"),
                x = px(time),
                y = py(note.value);
            if (time < start || time > end || y < 16 || y > bottom) return;
            const ns = "http://www.w3.org/2000/svg",
                group = document.createElementNS(ns, "g");
            const lines = note.label.split("\n"),
                boxWidth = Math.min(
                    width,
                    Math.max(...lines.map((line) => line.length)) * 7 + 20
                ),
                boxHeight = lines.length * 15 + 14;
            const tx = Math.max(
                left + boxWidth / 2,
                Math.min(right - boxWidth / 2, x + (note.dx ?? 0))
            );
            let ty = Math.max(
                20 + boxHeight,
                Math.min(290, y + (note.dy ?? -70))
            );
            while (
                noteBoxes.some(
                    (box) =>
                        tx + boxWidth / 2 > box.left - 8 &&
                        tx - boxWidth / 2 < box.right + 8 &&
                        ty > box.top - 8 &&
                        ty - boxHeight < box.bottom + 8
                ) &&
                ty > 20 + boxHeight
            ) {
                ty = Math.max(20 + boxHeight, ty - boxHeight - 12);
            }
            noteBoxes.push({
                left: tx - boxWidth / 2,
                right: tx + boxWidth / 2,
                top: ty - boxHeight,
                bottom: ty,
            });
            const arrow = document.createElementNS(ns, "path");
            const angle = Math.atan2(y - ty, x - tx),
                size = 6;
            arrow.setAttribute(
                "d",
                `M${tx},${ty} L${x},${y} M${x - size * Math.cos(angle - 0.5)},${y - size * Math.sin(angle - 0.5)} L${x},${y} L${x - size * Math.cos(angle + 0.5)},${y - size * Math.sin(angle + 0.5)}`
            );
            arrow.setAttribute("stroke", "var(--muted)");
            arrow.setAttribute("fill", "none");
            group.append(arrow);
            const label = document.createElementNS(ns, note.href ? "a" : "g");
            if (note.href) {
                label.setAttribute("href", note.href);
                label.setAttribute("target", "_blank");
                label.setAttribute("rel", "noopener noreferrer");
            }
            const bg = document.createElementNS(ns, "rect");
            Object.entries({
                x: String(tx - boxWidth / 2),
                y: String(ty - boxHeight),
                width: String(boxWidth),
                height: String(boxHeight - 4),
                rx: "3",
                fill: "var(--surface)",
                stroke: "var(--border)",
            }).forEach(([key, value]) => bg.setAttribute(key, value));
            label.append(bg);
            lines.forEach((line, i) => {
                const text = document.createElementNS(ns, "text");
                Object.entries({
                    x: String(tx),
                    y: String(ty - boxHeight + 17 + i * 15),
                    "text-anchor": "middle",
                    fill: note.href ? "var(--chart-ui-color)" : "var(--text)",
                    "font-size": "12",
                }).forEach(([key, value]) => text.setAttribute(key, value));
                text.textContent = line;
                label.append(text);
            });
            group.append(label);
            annotationLayer.append(group);
        });
        root.querySelectorAll<HTMLButtonElement>("[data-months]").forEach(
            (button) =>
                button.setAttribute(
                    "aria-pressed",
                    String(
                        end === max &&
                            start ===
                                periodStart(
                                    max,
                                    min,
                                    Number(button.dataset.months)
                                )
                    )
                )
        );
        const a = ((start - min) / (max - min)) * 1000,
            b = ((end - min) / (max - min)) * 1000;
        $("[data-nav-window]").style.left = `${a / 10}%`;
        $("[data-nav-window]").style.width = `${(b - a) / 10}%`;
        $("[data-window]").setAttribute("x", String(a));
        $("[data-window]").setAttribute("width", String(b - a));

        layers.forEach((layer) => {
            const values = layers
                .filter(
                    (member) =>
                        (member.config.axis ?? "left") ===
                        (layer.config.axis ?? "left")
                )
                .flatMap((member) =>
                    member.points
                        .filter((p) => p.value !== null)
                        .map((p) => p.value!)
                );
            const lo = Math.min(...values),
                hi = Math.max(...values),
                span = hi - lo || 1;
            let mini = "",
                connected = false;
            layer.points.forEach((p) => {
                if (p.value === null) {
                    connected = false;
                    return;
                }
                mini += `${connected ? "L" : "M"}${((p.time - min) / (max - min)) * 1000},${48 - ((p.value - lo) / span) * 42} `;
                connected = true;
            });
            layer.mini.setAttribute("d", mini);
        });
        $("[data-navigator]").hidden = false;
        $("[data-range]").textContent =
            `${date.format(start)} — ${date.format(end)}`;
        $("[data-all]").setAttribute(
            "aria-pressed",
            String(start === min && end === max)
        );
        $<HTMLButtonElement>("[data-reset]").disabled =
            start === min && end === max;
        $<HTMLButtonElement>("[data-zoom-out]").disabled =
            start === min && end === max;
        $<HTMLButtonElement>("[data-zoom-in]").disabled =
            end - start <= Math.min(86400000 * 3, max - min);
    }
    function tip(x: number) {
        if (!points.length) return;
        const time = start + ((x - left) / width) * (end - start);
        const rows: string[] = [];
        const occupied: number[] = [];
        let selectedTime: number | undefined;
        layers.forEach((layer) => {
            if (
                !layer.points.length ||
                time < layer.points[0].time ||
                time > layer.points[layer.points.length - 1].time
            ) {
                layer.dot.setAttribute("visibility", "hidden");
                layer.badge.hidden = true;
                return;
            }
            const point = layer.points.reduce((best, p) =>
                Math.abs(p.time - time) < Math.abs(best.time - time) ? p : best
            );
            if (
                point.value === null ||
                point.time < start ||
                point.time > end
            ) {
                layer.dot.setAttribute("visibility", "hidden");
                layer.badge.hidden = true;
                return;
            }
            positionBadge(layer, point, true, occupied);
            selectedTime ??= point.time;
            layer.dot.setAttribute("cx", String(px(point.time)));
            layer.dot.setAttribute(
                "cy",
                String(py(point.value, layer.config.axis))
            );
            layer.dot.setAttribute("visibility", "visible");
            rows.push(
                `${layer.config.label}: ${format(point.value, layer.config.unit ?? root.dataset.unit)}`
            );
        });
        if (selectedTime === undefined) {
            hideTip();
            return;
        }
        cursor.setAttribute("x1", String(px(selectedTime)));
        cursor.setAttribute("x2", String(px(selectedTime)));
        cursor.setAttribute("visibility", "visible");
        const periodStart = new Date(selectedTime);
        const month = periodStart.getUTCMonth();
        periodStart.setUTCFullYear(periodStart.getUTCFullYear() - 4);
        if (periodStart.getUTCMonth() !== month) periodStart.setUTCDate(0);
        const actual = layers
            .find((layer) => !layer.config.prediction)
            ?.points.find((point) => point.time === selectedTime)?.value;
        const projected = layers
            .find((layer) => layer.config.prediction)
            ?.points.find((point) => point.time === selectedTime)?.value;
        tooltip.textContent = [
            `${copy.start}: ${date.format(periodStart)} · ${copy.end}: ${date.format(selectedTime)}`,
            ...rows,
            ...(actual != null && projected != null
                ? [`${copy.difference}: ${format(actual - projected, "")}`]
                : []),
        ].join("\n");
        tooltip.style.whiteSpace = "pre-line";
        tooltip.style.left = "12px";
        tooltip.style.top = "12px";
        tooltip.hidden = false;
        const dateLabel = $("[data-cursor-date]");
        dateLabel.textContent = date.format(selectedTime);
        dateLabel.hidden = false;
        dateLabel.style.left = `${Math.max(0, Math.min(plot.clientWidth - dateLabel.offsetWidth, px(selectedTime) - dateLabel.offsetWidth / 2))}px`;
    }
    $("[data-all]").addEventListener("click", () => setRange(min, max));
    $("[data-zoom-in]").addEventListener("click", () => zoom(0.5));
    $("[data-zoom-out]").addEventListener("click", () => zoom(2));
    $("[data-reset]").addEventListener("click", () => setRange(min, max));
    $("[data-mode]").addEventListener("click", () => {
        pan = !pan;
        $("[data-mode]").setAttribute("aria-pressed", String(pan));
        syncCursor();
    });
    $("[data-auto-scale]").addEventListener("change", draw);
    plot.addEventListener(
        "wheel",
        (event) => {
            event.preventDefault();
            if (points.length)
                zoom(
                    event.deltaY > 0 ? 1.15 : 1 / 1.15,
                    (pointerX(event) - left) / width
                );
        },
        { passive: false }
    );
    plot.addEventListener("keydown", (event) => {
        delete plot.dataset.pointerFocus;
        if (event.code === "Space") {
            event.preventDefault();
            spacePan = true;
            syncCursor();
            return;
        }
        if (!points.length) return;
        const step = (end - start) * 0.2;
        if (event.key === "+" || event.key === "=") zoom(0.5);
        else if (event.key === "-") zoom(2);
        else if (event.key === "Home") setRange(min, max);
        else if (event.key === "ArrowLeft") setRange(start - step, end - step);
        else if (event.key === "ArrowRight") setRange(start + step, end + step);
        else return;
        event.preventDefault();
    });
    // Space is temporary and never changes the persistent Pan toggle.
    document.addEventListener(
        "keydown",
        (event) => {
            if (
                event.code === "Space" &&
                plot.matches(":hover") &&
                !(event.target instanceof HTMLInputElement) &&
                !(event.target instanceof HTMLButtonElement)
            ) {
                event.preventDefault();
                spacePan = true;
                syncCursor();
            }
        },
        { signal: lifecycle.signal }
    );
    document.addEventListener(
        "keyup",
        (event) => {
            if (event.code === "Space") {
                spacePan = false;
                syncCursor();
            }
        },
        { signal: lifecycle.signal }
    );
    window.addEventListener(
        "blur",
        () => {
            spacePan = false;
            syncCursor();
            pointers.clear();
            gesture = null;
            selection.setAttribute("visibility", "hidden");
        },
        { signal: lifecycle.signal }
    );
    plot.addEventListener("blur", () => {
        delete plot.dataset.pointerFocus;
        spacePan = false;
        syncCursor();
    });
    root.querySelectorAll<HTMLButtonElement>("[data-months]").forEach(
        (button) =>
            button.addEventListener("click", () =>
                setRange(
                    periodStart(max, min, Number(button.dataset.months)),
                    max
                )
            )
    );
    plot.addEventListener("pointerdown", (event) => {
        if (event.target instanceof Element && event.target.closest("a"))
            return;
        if (!points.length) return;
        plot.dataset.pointerFocus = "true";
        plot.focus({ preventScroll: true });
        const x = pointerX(event);
        pointers.set(event.pointerId, x);
        plot.setPointerCapture(event.pointerId);
        hideTip();
        if (pointers.size === 2) {
            const [a, b] = [...pointers.values()];
            gesture = {
                x: (a + b) / 2,
                start,
                end,
                distance: Math.max(1, Math.abs(a - b)),
                center: (a + b) / 2,
            };
            selection.setAttribute("visibility", "hidden");
        } else gesture = { x, start, end };
    });
    plot.addEventListener("pointermove", (event) => {
        const x = pointerX(event);
        if (!pointers.has(event.pointerId)) {
            tip(x);
            return;
        }
        pointers.set(event.pointerId, x);
        if (!gesture) return;
        if (pointers.size === 2 && gesture.distance) {
            const [a, b] = [...pointers.values()];
            const span =
                ((gesture.end - gesture.start) * gesture.distance) /
                Math.max(1, Math.abs(a - b));
            const anchor = (gesture.center! - left) / width;
            const center =
                gesture.start + (gesture.end - gesture.start) * anchor;
            setRange(
                center - (span * ((a + b) / 2 - left)) / width,
                center + span * (1 - ((a + b) / 2 - left) / width)
            );
        } else if (isPan() || event.pointerType === "touch") {
            gesture.panned = true;
            const offset =
                ((gesture.x - x) / width) * (gesture.end - gesture.start);
            setRange(gesture.start + offset, gesture.end + offset);
        } else {
            selection.setAttribute("x", String(Math.min(x, gesture.x)));
            selection.setAttribute("width", String(Math.abs(x - gesture.x)));
            selection.setAttribute("visibility", "visible");
        }
    });
    function finish(event: PointerEvent) {
        const wasPinch = pointers.size > 1;
        const x = pointerX(event);
        if (
            gesture &&
            !wasPinch &&
            !gesture.distance &&
            !gesture.panned &&
            !isPan() &&
            event.pointerType !== "touch" &&
            Math.abs(x - gesture.x) > 8
        ) {
            const span = gesture.end - gesture.start;
            setRange(
                gesture.start +
                    ((Math.min(x, gesture.x) - left) / width) * span,
                gesture.start + ((Math.max(x, gesture.x) - left) / width) * span
            );
        } else if (gesture && !wasPinch && Math.abs(x - gesture.x) < 8) tip(x);
        pointers.delete(event.pointerId);
        selection.setAttribute("visibility", "hidden");
        gesture = null;
        if (pointers.size === 1)
            gesture = { x: [...pointers.values()][0], start, end };
    }
    plot.addEventListener("pointerup", finish);
    plot.addEventListener("pointercancel", () => {
        pointers.clear();
        gesture = null;
        selection.setAttribute("visibility", "hidden");
    });
    plot.addEventListener("pointerleave", () => {
        if (!pointers.size) hideTip();
    });
    const navigator = $("[data-navigator]");
    root.querySelectorAll<HTMLElement>("[data-nav-edge]").forEach((handle) => {
        let drag: { x: number; start: number; end: number; id: number } | null =
            null;
        handle.addEventListener("pointerdown", (event) => {
            if (!points.length) return;
            event.preventDefault();
            drag = { x: event.clientX, start, end, id: event.pointerId };
            handle.setPointerCapture(event.pointerId);
        });
        handle.addEventListener("pointermove", (event) => {
            if (!drag || drag.id !== event.pointerId) return;
            const delta =
                    ((event.clientX - drag.x) / navigator.clientWidth) *
                    (max - min),
                minimum = Math.min(86400000 * 3, max - min);
            if (handle.dataset.navEdge === "start")
                setRange(
                    Math.max(
                        min,
                        Math.min(drag.end - minimum, drag.start + delta)
                    ),
                    drag.end
                );
            else if (handle.dataset.navEdge === "end")
                setRange(
                    drag.start,
                    Math.min(
                        max,
                        Math.max(drag.start + minimum, drag.end + delta)
                    )
                );
            else setRange(drag.start + delta, drag.end + delta);
        });
        const endDrag = () => {
            drag = null;
        };
        handle.addEventListener("pointerup", endDrag);
        handle.addEventListener("pointercancel", endDrag);
        handle.addEventListener("lostpointercapture", endDrag);
        handle.addEventListener("keydown", (event) => {
            if (
                !points.length ||
                !["ArrowLeft", "ArrowRight"].includes(event.key)
            )
                return;
            event.preventDefault();
            const delta =
                    (end - start) * 0.1 * (event.key === "ArrowLeft" ? -1 : 1),
                minimum = Math.min(86400000 * 3, max - min);
            if (handle.dataset.navEdge === "start")
                setRange(
                    Math.max(min, Math.min(end - minimum, start + delta)),
                    end
                );
            else if (handle.dataset.navEdge === "end")
                setRange(
                    start,
                    Math.min(max, Math.max(start + minimum, end + delta))
                );
            else setRange(start + delta, end + delta);
        });
    });
    const exportMenu = $<HTMLDetailsElement>("[data-export-menu]");
    document.addEventListener(
        "click",
        (event) => {
            if (
                event.target instanceof Node &&
                !exportMenu.contains(event.target)
            )
                exportMenu.open = false;
        },
        { signal: lifecycle.signal }
    );
    exportMenu.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            exportMenu.open = false;
            exportMenu.querySelector("summary")!.focus();
        }
    });
    root.querySelectorAll<HTMLButtonElement>("[data-export]").forEach(
        (button) =>
            button.addEventListener("click", () => {
                void (async () => {
                    if (!points.length) return;
                    exportMenu.open = false;
                    button.disabled = true;
                    hideTip();
                    try {
                        const title = $("h4").textContent,
                            range = $("[data-range]").textContent;
                        const filename = `${title
                            .normalize("NFD")
                            .replace(/[\u0300-\u036f]/g, "")
                            .replace(/[^a-zA-Z0-9]+/g, "-")
                            .toLowerCase()}-${new Date(start).toISOString().slice(0, 10)}-${new Date(end).toISOString().slice(0, 10)}`;
                        const kind = button.dataset.export;
                        if (kind === "csv")
                            downloadChart(
                                new Blob(
                                    [
                                        chartCsv(
                                            layers.map((layer) => ({
                                                label: layer.config.label,
                                                unit:
                                                    layer.config.unit ??
                                                    root.dataset.unit ??
                                                    "",
                                                points: layer.points,
                                            })),
                                            start,
                                            end
                                        ),
                                    ],
                                    { type: "text/csv;charset=utf-8" }
                                ),
                                `${filename}.csv`
                            );
                        else {
                            const image = standaloneChartSvg(svg, {
                                title,
                                range,
                                legend: layers.map((layer) => {
                                    const last = layer.points
                                        .filter(
                                            (p) =>
                                                p.time >= start &&
                                                p.time <= end &&
                                                p.value !== null
                                        )
                                        .slice(-1)[0];
                                    return {
                                        label: layer.config.label,
                                        color: layer.config.color,
                                        value: last
                                            ? format(
                                                  last.value!,
                                                  layer.config.unit ??
                                                      root.dataset.unit
                                              )
                                            : "—",
                                    };
                                }),
                            });
                            downloadChart(
                                kind === "jpg"
                                    ? await chartJpeg(image)
                                    : new Blob([image], {
                                          type: "image/svg+xml;charset=utf-8",
                                      }),
                                `${filename}.${kind}`
                            );
                        }
                    } catch {
                        status.textContent = copy.exportError;
                    } finally {
                        button.disabled = false;
                    }
                })();
            })
    );
    const observer = new ResizeObserver(() => draw());
    observer.observe(plot);
    async function load() {
        root.dataset.loading = "true";
        root.setAttribute("aria-busy", "true");
        controls.forEach((b) => (b.disabled = true));
        retry.hidden = true;
        status.textContent = copy.loading;
        const request = createRequestSignal(lifecycle.signal);
        try {
            const response = await fetch(options.historyEndpoint, {
                credentials: "omit",
                signal: request.signal,
            });
            if (!response.ok) throw new Error("Chart request failed");
            const raw: unknown = await response.json();
            if (lifecycle.signal.aborted) return;
            const history = parseWarehouseHistory(
                raw,
                options.scenario,
                options.currency
            );
            layers.forEach((layer) => {
                layer.points = layer.config.prediction
                    ? history.predicted
                    : history.observed;
            });
            points = layers
                .flatMap((layer) => layer.points)
                .sort((a, b) => a.time - b.time);
            // Keep the full four-year window visible, including dates without calculable returns.
            max = points[points.length - 1].time;
            const windowStart = new Date(max);
            const month = windowStart.getUTCMonth();
            windowStart.setUTCFullYear(windowStart.getUTCFullYear() - 4);
            if (windowStart.getUTCMonth() !== month) windowStart.setUTCDate(0);
            min = windowStart.getTime();
            start = min;
            end = max;
            controls.forEach((b) => (b.disabled = false));
            status.textContent = "";
            const comparisons = history.observed.filter(
                (point, index) =>
                    point.value !== null &&
                    history.predicted[index].value !== null
            ).length;
            const historyNote = $("[data-history-note]");
            historyNote.hidden = comparisons > 1;
            historyNote.textContent =
                comparisons === 0 ? copy.noComparisons : copy.limitedHistory;
            draw();
        } catch {
            if (!lifecycle.signal.aborted) {
                status.textContent = copy.error;
                retry.hidden = false;
            }
        } finally {
            request.dispose();
            if (!lifecycle.signal.aborted) {
                root.dataset.loading = "false";
                root.setAttribute("aria-busy", "false");
            }
        }
    }
    retry.addEventListener("click", () => void load());
    void load();
    return () => {
        lifecycle.abort();
        observer.disconnect();
        root.remove();
    };
}
