import { useEffect, useState } from 'react';
import { safeGetStorage, safeSetStorage } from './storage';

export interface SubjectTagOption {
    value: string;
    label: string;
    color: string;
    isCustom?: boolean;
}

export const CUSTOM_TAGS_STORAGE_KEY = 'studynest_custom_tags_v1';
export const TAGS_CHANGED_EVENT = 'studynest:tags-changed';

export const BUILTIN_SUBJECT_TAGS: readonly SubjectTagOption[] = [
    { value: 'physics', label: 'Physics', color: '#6366f1' },
    { value: 'chemistry', label: 'Chemistry', color: '#10b981' },
    { value: 'maths', label: 'Mathematics', color: '#f59e0b' },
];

export const LEGACY_CUSTOM_TAG: SubjectTagOption = {
    value: 'custom',
    label: 'Custom',
    color: '#f65ca4',
    isCustom: true,
};

export const CUSTOM_TAG_PALETTE: readonly string[] = [
    '#38bdf8',
    '#f65ca4',
    '#a855f7',
    '#14b8a6',
    '#fb7185',
    '#eab308',
    '#f97316',
    '#ec4899',
];

const RESERVED_TAG_VALUES = new Set(['all', 'untagged', '__proto__', 'constructor', 'prototype']);

export function normalizeCustomTagLabel(rawLabel: string): string {
    return rawLabel.replace(/\s+/g, ' ').trim().slice(0, 28);
}

export function sanitizeStoredVideoTag(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const cleaned = raw.trim().slice(0, 48);
    if (!cleaned || RESERVED_TAG_VALUES.has(cleaned.toLowerCase())) return null;
    return cleaned;
}

export function toCustomTagValue(label: string): string {
    const normalized = normalizeCustomTagLabel(label);
    if (!normalized) return '';
    const slug = normalized
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32);
    if (slug && !RESERVED_TAG_VALUES.has(slug)) {
        return slug;
    }
    return `tag-${Math.abs(hashString(normalized)).toString(36)}`;
}

function hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash * 31 + str.charCodeAt(i)) | 0;
    }
    return hash;
}

function formatFallbackLabel(value: string): string {
    return value
        .split(/[-_]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

export function loadCustomSubjectTags(): SubjectTagOption[] {
    const raw = safeGetStorage(CUSTOM_TAGS_STORAGE_KEY);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const seen = new Set<string>(BUILTIN_SUBJECT_TAGS.map((t) => t.value));
        const result: SubjectTagOption[] = [];
        for (const item of parsed) {
            if (!item || typeof item !== 'object') continue;
            const rec = item as Record<string, unknown>;
            const value = sanitizeStoredVideoTag(rec.value);
            const label =
                typeof rec.label === 'string' ? normalizeCustomTagLabel(rec.label) : '';
            if (!value || !label || seen.has(value)) continue;
            seen.add(value);
            const color =
                typeof rec.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(rec.color)
                    ? rec.color
                    : CUSTOM_TAG_PALETTE[result.length % CUSTOM_TAG_PALETTE.length] ?? '#38bdf8';
            result.push({ value, label, color, isCustom: true });
        }
        return result;
    } catch {
        return [];
    }
}

function saveCustomSubjectTags(tags: SubjectTagOption[]): void {
    safeSetStorage(CUSTOM_TAGS_STORAGE_KEY, JSON.stringify(tags));
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(TAGS_CHANGED_EVENT));
    }
}

export function createCustomSubjectTag(
    rawLabel: string,
    preferredColor?: string,
): SubjectTagOption | null {
    const label = normalizeCustomTagLabel(rawLabel);
    if (!label) return null;

    const existing = [...BUILTIN_SUBJECT_TAGS, ...loadCustomSubjectTags()];
    const lowerLabel = label.toLowerCase();
    const matchedByLabel = existing.find((t) => t.label.toLowerCase() === lowerLabel);
    if (matchedByLabel) return matchedByLabel;

    let value = toCustomTagValue(label);
    if (!value) return null;

    const existingValues = new Set(existing.map((t) => t.value));
    if (existingValues.has(value)) {
        let suffix = 2;
        while (existingValues.has(`${value}-${suffix}`)) suffix += 1;
        value = `${value}-${suffix}`;
    }

    const customList = loadCustomSubjectTags();
    const color =
        preferredColor && /^#[0-9a-fA-F]{6}$/.test(preferredColor)
            ? preferredColor
            : CUSTOM_TAG_PALETTE[customList.length % CUSTOM_TAG_PALETTE.length] ?? '#38bdf8';

    const created: SubjectTagOption = { value, label, color, isCustom: true };
    saveCustomSubjectTags([...customList, created]);
    return created;
}

export function deleteCustomSubjectTag(value: string): void {
    const customList = loadCustomSubjectTags();
    const next = customList.filter((t) => t.value !== value);
    if (next.length !== customList.length) {
        saveCustomSubjectTags(next);
    }
}

export function getAllSubjectTags(extraTagValues: (string | null | undefined)[] = []): SubjectTagOption[] {
    const custom = loadCustomSubjectTags();
    const combined: SubjectTagOption[] = [...BUILTIN_SUBJECT_TAGS, ...custom];
    const seen = new Set(combined.map((t) => t.value));

    for (const raw of extraTagValues) {
        const cleaned = sanitizeStoredVideoTag(raw);
        if (!cleaned || seen.has(cleaned)) continue;
        seen.add(cleaned);
        if (cleaned === LEGACY_CUSTOM_TAG.value) {
            combined.push(LEGACY_CUSTOM_TAG);
        } else {
            combined.push({
                value: cleaned,
                label: formatFallbackLabel(cleaned) || cleaned,
                color: CUSTOM_TAG_PALETTE[Math.abs(hashString(cleaned)) % CUSTOM_TAG_PALETTE.length] ?? '#38bdf8',
                isCustom: true,
            });
        }
    }

    return combined;
}

export function getSubjectTagMeta(tag: string | null | undefined): SubjectTagOption {
    if (!tag || tag === 'untagged') {
        return { value: 'untagged', label: 'Untagged', color: '#64748b' };
    }
    const builtin = BUILTIN_SUBJECT_TAGS.find((t) => t.value === tag);
    if (builtin) return builtin;
    if (tag === LEGACY_CUSTOM_TAG.value) return LEGACY_CUSTOM_TAG;

    const custom = loadCustomSubjectTags().find((t) => t.value === tag);
    if (custom) return custom;

    return {
        value: tag,
        label: formatFallbackLabel(tag) || tag,
        color: CUSTOM_TAG_PALETTE[Math.abs(hashString(tag)) % CUSTOM_TAG_PALETTE.length] ?? '#38bdf8',
        isCustom: true,
    };
}

export function getKnownTagValues(extraValues: (string | null | undefined)[] = []): Set<string> {
    const set = new Set<string>(['all', 'physics', 'chemistry', 'maths', 'custom']);
    for (const t of loadCustomSubjectTags()) {
        set.add(t.value);
    }
    for (const raw of extraValues) {
        const cleaned = sanitizeStoredVideoTag(raw);
        if (cleaned) set.add(cleaned);
    }
    return set;
}

export function useSubjectTags(extraValues: (string | null | undefined)[] = []): SubjectTagOption[] {
    const [, setTick] = useState(0);

    useEffect(() => {
        const bump = () => setTick((n) => n + 1);
        const onStorage = (e: StorageEvent) => {
            if (e.key === null || e.key === CUSTOM_TAGS_STORAGE_KEY) bump();
        };
        window.addEventListener(TAGS_CHANGED_EVENT, bump);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener(TAGS_CHANGED_EVENT, bump);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    return getAllSubjectTags(extraValues);
}
