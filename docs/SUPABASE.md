# StudyNest Cloud Sync (Supabase)

Optional cross-device study summary backup backed by Supabase (`user_study_aggregate` table).

## Security & RLS Checklist

1. **Row-Level Security (RLS):**
   - `ALTER TABLE user_study_aggregate ENABLE ROW LEVEL SECURITY;` is enabled in [supabase-setup.sql](../supabase-setup.sql).
   - Policy `"Users manage own study aggregate"` restricts all `SELECT`, `INSERT`, `UPDATE`, and `DELETE` access to `auth.uid() = user_id`.
2. **`SECURITY DEFINER` Function Hardening:**
   - `merge_video_logs(new_logs jsonb)` pins `SET search_path = public` so schema-qualified lookups cannot be shadowed by a caller-controlled schema.
   - The function immediately checks `IF _user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;`.

## Idempotency & Data Integrity

- Each entry is uniquely keyed by `(video_id, watched_date)` where `watched_date` is the user's local `YYYY-MM-DD` date.
- `merge_video_logs` computes `GREATEST(COALESCE(e.watched_seconds, 0), COALESCE(i.watched_seconds, 0))` per key — never summing across existing and incoming values. Re-sending or retrying a batch after partial network failures is therefore idempotent.
- The client validates and clamps values before queuing (non-negative seconds up to 24h/day, and future dates more than 1 day ahead clamped to today) and persists its dirty queue in `localStorage` until an acknowledgement succeeds.
