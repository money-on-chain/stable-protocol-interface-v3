/** Combines caller cancellation and a deadline without AbortSignal.any/timeout. */
export function createRequestSignal(parent: AbortSignal, timeoutMs = 10_000) {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timer = setTimeout(abort, timeoutMs);
    if (parent.aborted) abort();
    else parent.addEventListener("abort", abort, { once: true });

    return {
        signal: controller.signal,
        dispose: () => {
            clearTimeout(timer);
            parent.removeEventListener("abort", abort);
        },
    };
}
