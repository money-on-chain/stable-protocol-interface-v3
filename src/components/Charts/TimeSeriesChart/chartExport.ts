export interface ExportLegend {
    label: string;
    color: string;
    value: string;
}
export interface ChartExportOptions {
    title: string;
    range: string;
    legend: ExportLegend[];
}
const escapeXml = (text: string) =>
    text.replace(
        /[<>&"']/g,
        (char) =>
            ({
                "<": "&lt;",
                ">": "&gt;",
                "&": "&amp;",
                '"': "&quot;",
                "'": "&apos;",
            })[char]!
    );

/** Resolve CSS variables through an actual SVG paint property before serializing. */
export function resolveExportColor(
    source: SVGSVGElement,
    value: string
): string {
    const probe = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path"
    );
    probe.setAttribute("fill", value);
    probe.setAttribute("visibility", "hidden");
    source.append(probe);
    try {
        return getComputedStyle(probe).fill;
    } finally {
        probe.remove();
    }
}

// Embed computed SVG paint values so downloaded files do not depend on site CSS.
export function standaloneChartSvg(
    source: SVGSVGElement,
    options: ChartExportOptions
): string {
    if (
        !source.matches(".plot > svg") ||
        !source.querySelector("[data-grid]") ||
        !source.querySelector("[data-line]")
    ) {
        throw new Error("Export source must be the chart plot SVG");
    }
    const clone = source.cloneNode(true) as SVGSVGElement;
    const originalNodes = [source, ...source.querySelectorAll("*")];
    const clonedNodes = [clone, ...clone.querySelectorAll("*")];
    originalNodes.forEach((node, index) => {
        const style = getComputedStyle(node);
        for (const property of [
            "fill",
            "stroke",
            "stroke-width",
            "stroke-opacity",
            "fill-opacity",
            "stop-color",
            "stop-opacity",
            "opacity",
            "font-size",
            "font-weight",
            "text-anchor",
            "visibility",
            "display",
        ]) {
            let value = style.getPropertyValue(property);
            value = value.replace(
                /url\(["']?[^)]*#([^"')]+)["']?\)/g,
                "url(#$1)"
            );
            if (value) clonedNodes[index].setAttribute(property, value);
        }
        clonedNodes[index].setAttribute("font-family", "Arial, sans-serif");
    });
    clone
        .querySelectorAll("[data-cursor],[data-dot],[data-selection]")
        .forEach((node) => node.remove());
    clone.querySelectorAll("a").forEach((node) => {
        node.removeAttribute("href");
        node.removeAttribute("target");
    });
    clone.removeAttribute("class");
    clone.setAttribute("x", "24");
    clone.setAttribute("y", "128");
    clone.setAttribute("width", "1152");
    clone.setAttribute("height", "415");
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const bg = resolveExportColor(source, "var(--surface, #171a1c)");
    const text = resolveExportColor(source, "var(--text, #f2f2f2)");
    const muted = resolveExportColor(source, "var(--muted, #b5b5b5)");
    const accent = resolveExportColor(
        source,
        "var(--chart-history-color, #f7931a)"
    );
    const legend = options.legend
        .map((item, i) => {
            const x = 24 + (i % 2) * 576,
                y = 580 + Math.floor(i / 2) * 27;
            return `<path d="M${x} ${y - 4}h22" stroke="${escapeXml(resolveExportColor(source, item.color))}" stroke-width="3"/><text x="${x + 32}" y="${y}" fill="${escapeXml(text)}" font-size="14">${escapeXml(item.label)}: ${escapeXml(item.value)}</text>`;
        })
        .join("");
    const footerY = 600 + Math.ceil(options.legend.length / 2) * 27;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${footerY + 42}" viewBox="0 0 1200 ${footerY + 42}" font-family="Arial, sans-serif"><rect width="100%" height="100%" fill="${escapeXml(bg)}"/><text x="24" y="38" fill="${escapeXml(accent)}" font-size="22" font-weight="700">${escapeXml(options.title)}</text><text x="24" y="69" fill="${escapeXml(muted)}" font-size="14">${escapeXml(options.range)}</text>${new XMLSerializer().serializeToString(clone)}${legend}<text x="1176" y="${footerY}" text-anchor="end" fill="${escapeXml(muted)}" font-size="13">Money On Chain</text></svg>`;
}
export async function chartJpeg(svg: string): Promise<Blob> {
    const url = URL.createObjectURL(
        new Blob([svg], { type: "image/svg+xml;charset=utf-8" })
    );
    try {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(new Error("Could not render chart"));
            image.src = url;
        });
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth * 2;
        canvas.height = image.naturalHeight * 2;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Canvas unavailable");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return await new Promise<Blob>((resolve, reject) =>
            canvas.toBlob(
                (blob) =>
                    blob
                        ? resolve(blob)
                        : reject(new Error("JPG export failed")),
                "image/jpeg",
                0.94
            )
        );
    } finally {
        URL.revokeObjectURL(url);
    }
}
export function chartCsv(
    series: {
        label: string;
        unit: string;
        points: { time: number; value: number | null }[];
    }[],
    start: number,
    end: number
): string {
    const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const times = [
        ...new Set(
            series.flatMap((s) =>
                s.points
                    .filter((p) => p.time >= start && p.time <= end)
                    .map((p) => p.time)
            )
        ),
    ].sort((a, b) => a - b);
    const maps = series.map(
        (s) => new Map(s.points.map((p) => [p.time, p.value]))
    );
    const header = [
        "date_utc",
        ...series.map((s) => `${s.label}${s.unit ? ` (${s.unit})` : ""}`),
    ]
        .map(quote)
        .join(",");
    return (
        "\ufeff" +
        [
            header,
            ...times.map((time) =>
                [
                    quote(new Date(time).toISOString()),
                    ...maps.map((map) => map.get(time) ?? ""),
                ].join(",")
            ),
        ].join("\r\n")
    );
}
export function downloadChart(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob),
        link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}
