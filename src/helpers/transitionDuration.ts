/** Longest transform transition, including delay (CSS list repetition applies). */
export function transformTransitionMs(
    properties: string,
    durations: string,
    delays: string
): number {
    const toMs = (value: string) => {
        const amount = parseFloat(value);
        return Number.isFinite(amount)
            ? amount * (value.trim().endsWith("ms") ? 1 : 1000)
            : 0;
    };
    const durationList = durations.split(",").map(toMs);
    const delayList = delays.split(",").map(toMs);
    return Math.max(
        0,
        ...properties
            .split(",")
            .map((property, index) =>
                ["transform", "all"].includes(property.trim())
                    ? Math.max(0, durationList[index % durationList.length]) +
                      delayList[index % delayList.length]
                    : 0
            )
    );
}
