-- One default partition per partitioned table, so a row dated outside every
-- created range (a back-dated import, a replay, a bad clock) is still stored.
CREATE TABLE "part"."event_default" PARTITION OF "public"."event" DEFAULT;
CREATE TABLE "part"."audit_log_default" PARTITION OF "public"."audit_log" DEFAULT;
CREATE TABLE "part"."notification_default" PARTITION OF "public"."notification" DEFAULT;
CREATE TABLE "part"."telemetry_default" PARTITION OF "public"."telemetry" DEFAULT;

-- Creates `part.<child>` for [lo, hi) of `parent`, ranged on `col`. Rows the
-- default partition already holds for that range are moved in, because
-- PostgreSQL refuses to attach a partition that overlaps them. Safe to call
-- twice and from two processes at once.
CREATE FUNCTION "part"."ensure_partition"(parent text, child text, col text, lo timestamptz, hi timestamptz)
RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
  moved text := 'moved_' || child;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('part.' || child));
  IF to_regclass(format('part.%I', child)) IS NOT NULL THEN
    RETURN false;
  END IF;
  EXECUTE format(
    'CREATE TEMP TABLE %I ON COMMIT DROP AS WITH d AS (DELETE FROM part.%I WHERE %I >= %L AND %I < %L RETURNING *) SELECT * FROM d',
    moved, parent || '_default', col, lo, col, hi
  );
  EXECUTE format(
    'CREATE TABLE part.%I PARTITION OF public.%I FOR VALUES FROM (%L) TO (%L)',
    child, parent, lo, hi
  );
  EXECUTE format('INSERT INTO public.%I SELECT * FROM %I', parent, moved);
  RETURN true;
END;
$$;
