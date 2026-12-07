export function safeGetStorage(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

export function safeSetStorage(key: string, value: string): void {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Ignore storage quota or private-mode errors
    }
}

export function safeRemoveStorage(key: string): void {
    try {
        localStorage.removeItem(key);
    } catch {
        // Ignore storage errors
    }
}
