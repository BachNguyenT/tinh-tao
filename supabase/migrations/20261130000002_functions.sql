-- Atomic report creation with indicator upsert (Step 11 §3)
create or replace function public.create_report(
  p_reporter uuid, p_check uuid, p_scam_type text, p_channel text, p_description text,
  p_amount bigint, p_occurred date, p_indicators jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid; ind jsonb; iid uuid;
begin
  insert into reports(reporter_id, check_id, scam_type_slug, channel, description, amount_lost, occurred_on)
  values (p_reporter, p_check, p_scam_type, p_channel, p_description, p_amount, p_occurred)
  returning id into rid;
  for ind in select * from jsonb_array_elements(coalesce(p_indicators, '[]'::jsonb)) loop
    insert into indicators(kind, value_normalized, display_value, bank_code, report_count)
    values (ind->>'kind', ind->>'value', coalesce(ind->>'display', ind->>'value'), nullif(ind->>'bank',''), 1)
    on conflict (kind, value_normalized) do update
      set report_count = indicators.report_count + 1, last_seen_at = now(), updated_at = now()
    returning id into iid;
    insert into report_indicators(report_id, indicator_id) values (rid, iid) on conflict do nothing;
  end loop;
  return rid;
end $$;

-- Ops metrics (US-34)
create or replace function public.ops_metrics(p_days int)
returns jsonb language sql stable security definer set search_path = public as $$
with win as (select now() - make_interval(days => p_days) as since),
c as (select * from checks, win where checks.created_at >= win.since),
r as (select * from reports, win where reports.created_at >= win.since),
stops as (
  select count(distinct c.id) n from c
  where c.level in ('danger','scam') and (c.stopped_at is not null or exists (select 1 from reports rr where rr.check_id = c.id))),
wstops as (
  select count(distinct k.id) n from checks k
  where k.created_at >= now() - interval '7 days' and k.level in ('danger','scam')
    and (k.stopped_at is not null or exists (select 1 from reports rr where rr.check_id = k.id))),
fb as (select f.is_correct from check_feedback f join c on c.id = f.check_id where c.level in ('danger','scam')),
tri as (select extract(epoch from (triaged_at - created_at))/3600.0 h from reports, win where triaged_at >= win.since),
days as (select generate_series((now() - make_interval(days => p_days - 1))::date, now()::date, interval '1 day')::date d),
byday as (
  select d.d, 
    count(c.id) filter (where c.level='safe') safe, count(c.id) filter (where c.level='caution') caution,
    count(c.id) filter (where c.level='danger') danger, count(c.id) filter (where c.level='scam') scam,
    count(c.id) filter (where c.level='unknown') unknown
  from days d left join c on c.created_at::date = d.d group by d.d order by d.d),
top as (
  select c.scam_type_slug scam_type, coalesce(s.name, c.scam_type_slug) name, count(*) cnt
  from c left join scam_types s on s.slug = c.scam_type_slug
  where c.scam_type_slug is not null group by 1,2 order by 3 desc limit 6)
select jsonb_build_object(
  'days', p_days,
  'checks', (select count(*) from c),
  'high_risk_rate', coalesce((select avg((level in ('danger','scam'))::int) from c), 0),
  'scam_stops', (select n from stops),
  'weekly_scam_stops', (select n from wstops),
  'reports', (select count(*) from r),
  'median_triage_hours', (select percentile_cont(0.5) within group (order by h) from tri),
  'degraded_rate', coalesce((select avg(degraded::int) from c), 0),
  'wrong_feedback_rate', coalesce((select avg((not is_correct)::int) from fb), 0),
  'by_day', coalesce((select jsonb_agg(jsonb_build_object('date', d, 'safe', safe, 'caution', caution, 'danger', danger, 'scam', scam, 'unknown', unknown)) from byday), '[]'::jsonb),
  'top_types', coalesce((select jsonb_agg(jsonb_build_object('scam_type', scam_type, 'name', name, 'count', cnt)) from top), '[]'::jsonb)
);
$$;

-- Public trends: checks + reports by scam type over 7 days (US-11)
create or replace function public.public_trends()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('scam_type', slug, 'name', name, 'count', cnt) order by cnt desc), '[]'::jsonb)
  from (
    select x.slug, coalesce(s.name, x.slug) name, count(*) cnt from (
      select scam_type_slug slug from checks where created_at > now() - interval '7 days' and scam_type_slug is not null and level in ('caution','danger','scam')
      union all
      select coalesce(scam_type_slug, ai_category) from reports where created_at > now() - interval '7 days' and coalesce(scam_type_slug, ai_category) is not null
    ) x left join scam_types s on s.slug = x.slug group by 1,2 order by 3 desc limit 6) t;
$$;

revoke execute on function public.create_report(uuid,uuid,text,text,text,bigint,date,jsonb) from anon, authenticated, public;
revoke execute on function public.ops_metrics(int) from anon, authenticated, public;
revoke execute on function public.public_trends() from anon, authenticated, public;
