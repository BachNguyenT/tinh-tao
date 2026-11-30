-- D-30: embedding similarity alone does not separate scam campaigns (measured 0.84–0.96 across types).
-- Edge = shared indicator OR (same AI category AND similarity >= threshold).
create or replace function public.open_report_pairs(p_threshold float default 0.88)
returns table(a uuid, b uuid, similarity float)
language sql stable set search_path = public, extensions as $$
  select r1.id, r2.id, coalesce(1 - (r1.embedding <=> r2.embedding), 1)
  from public.reports r1 join public.reports r2 on r1.id < r2.id
  where r1.campaign_id is null and r2.campaign_id is null
    and r1.status in ('received','in_review') and r2.status in ('received','in_review')
    and r1.created_at > now() - interval '60 days' and r2.created_at > now() - interval '60 days'
    and (
      exists (select 1 from public.report_indicators x join public.report_indicators y on x.indicator_id = y.indicator_id
              where x.report_id = r1.id and y.report_id = r2.id)
      or (r1.ai_category is not null and r1.ai_category = r2.ai_category
          and r1.embedding is not null and r2.embedding is not null
          and 1 - (r1.embedding <=> r2.embedding) >= p_threshold)
    );
$$;
create or replace function public.similar_reports(p_report_id uuid, p_threshold float default 0.88, p_limit int default 5)
returns table(id uuid, ai_summary text, status text, campaign_id uuid, similarity float)
language sql stable set search_path = public, extensions as $$
  select r.id, r.ai_summary, r.status, r.campaign_id, coalesce(1 - (r.embedding <=> b.embedding), 1) as similarity
  from public.reports r, public.reports b
  where b.id = p_report_id and r.id <> b.id
    and (
      exists (select 1 from public.report_indicators x join public.report_indicators y on x.indicator_id = y.indicator_id
              where x.report_id = r.id and y.report_id = b.id)
      or (r.ai_category is not null and r.ai_category = b.ai_category and r.embedding is not null and b.embedding is not null
          and 1 - (r.embedding <=> b.embedding) >= p_threshold)
    )
  order by similarity desc
  limit p_limit;
$$;
revoke execute on function public.similar_reports(uuid,float,int) from anon, authenticated, public;
revoke execute on function public.open_report_pairs(float) from anon, authenticated, public;
