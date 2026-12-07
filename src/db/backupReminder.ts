import { safeGetStorage, safeSetStorage } from '../utils/storage';

export const LAST_BACKUP_AT_KEY = 'studynest_last_backup_at';
export const BACKUP_REMINDER_DISMISSED_AT_KEY = 'studynest_backup_reminder_dismissed_at';

export const BACKUP_REMINDER_MIN_VIDEOS = 10;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getLastBackupTimestamp(): number | null {
    const raw = safeGetStorage(LAST_BACKUP_AT_KEY);
    if (!raw) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function shouldShowBackupReminder(
    videoCount: number,
    nowMs: number = Date.now(),
): boolean {
    if (videoCount <= BACKUP_REMINDER_MIN_VIDEOS) return false;

    const dismissedRaw = safeGetStorage(BACKUP_REMINDER_DISMISSED_AT_KEY);
    if (dismissedRaw) {
        const dismissedMs = Number.parseInt(dismissedRaw, 10);
        if (Number.isFinite(dismissedMs) && nowMs - dismissedMs < SEVEN_DAYS_MS) {
            return false;
        }
    }

    const lastBackup = getLastBackupTimestamp();
    if (lastBackup === null) return true;
    return nowMs - lastBackup >= THIRTY_DAYS_MS;
}

export function dismissBackupReminder(nowMs: number = Date.now()): void {
    safeSetStorage(BACKUP_REMINDER_DISMISSED_AT_KEY, String(nowMs));
}
