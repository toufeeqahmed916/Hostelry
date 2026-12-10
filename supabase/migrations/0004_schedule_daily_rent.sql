-- ============================================================
-- 0004 — Run rent generation every night at 00:30 Pakistan time
-- ------------------------------------------------------------
-- BEFORE running this file, turn on pg_cron:
--   Supabase Dashboard -> Database -> Extensions -> search "pg_cron" -> Enable.
--
-- pg_cron uses UTC. 00:30 PKT (UTC+5) = 19:30 UTC the previous day.
-- Safe to run more than once: the old job is removed and re-added.
-- ============================================================

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'hostelry-daily-rent';
  perform cron.schedule('hostelry-daily-rent', '30 19 * * *', 'select public.generate_rent_rows();');
end;
$$;

-- Run it once right now, so today's rows exist without waiting for tonight.
select public.generate_rent_rows() as rent_rows_created;

-- ------------------------------------------------------------
-- Check (optional):
--   select jobname, schedule, active from cron.job where jobname = 'hostelry-daily-rent';
--   select status, start_time, return_message from cron.job_run_details
--     where jobid = (select jobid from cron.job where jobname = 'hostelry-daily-rent')
--     order by start_time desc limit 5;
-- ------------------------------------------------------------
