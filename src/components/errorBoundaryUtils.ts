export function haveResetKeysChanged(
    prevKeys: unknown[] | undefined,
    nextKeys: unknown[] | undefined,
): boolean {
    if (!prevKeys && !nextKeys) return false;
    if (!prevKeys || !nextKeys) return true;
    if (prevKeys.length !== nextKeys.length) return true;
    for (let i = 0; i < prevKeys.length; i++) {
        if (!Object.is(prevKeys[i], nextKeys[i])) return true;
    }
    return false;
}
