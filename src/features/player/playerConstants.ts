import { Atom, FlaskConical, Pi, Tag } from 'lucide-react';
import type { VideoTag } from '../../db/db';

export const TAG_OPTIONS: { value: NonNullable<VideoTag>; label: string; icon: typeof Atom }[] = [
    { value: 'physics', label: 'Physics', icon: Atom },
    { value: 'chemistry', label: 'Chemistry', icon: FlaskConical },
    { value: 'maths', label: 'Mathematics', icon: Pi },
    { value: 'custom', label: 'Custom', icon: Tag },
];

export const TAG_COLORS: Record<string, string> = {
    physics: '#6366f1',
    chemistry: '#10b981',
    maths: '#f59e0b',
    custom: '#f65ca4',
};

export const PLAYER_STATE_ENDED = 0;
export const PLAYER_STATE_PLAYING = 1;
export const RESUME_SAVE_INTERVAL_MS = 5000;
export const VIDEO_END_RESET_THRESHOLD_SECONDS = 2;
export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
export const QUICK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];
export const VOLUME_STEP = 5;

export const STRICT_FOCUS_STORAGE_KEY = 'studynest_strict_focus';
export const THEATER_MODE_STORAGE_KEY = 'studynest_theater_mode';
export const EXTENSION_MODE_STORAGE_KEY = 'studynest_extension_mode';
