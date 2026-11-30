-- Retention jobs (Step 11 §10)
create extension if not exists pg_cron;
select cron.schedule('tinhtao-retention', '0 3 * * *', $$
  delete from public.checks where user_id is null and created_at < now() - interval '90 days';
  delete from public.conversations where user_id is null and created_at < now() - interval '90 days';
  delete from public.rate_limits where window_start < now() - interval '2 days';
  delete from public.appeals where status <> 'pending' and decided_at < now() - interval '1 year';
  delete from public.analytics_events where created_at < now() - interval '400 days';
$$);
