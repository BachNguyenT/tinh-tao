-- Tỉnh Táo — physical schema (PostgreSQL 15+/Supabase). Authoritative per Step 11.
-- Becomes supabase/migrations/20261130000001_baseline.sql in Step 23.
-- All application access goes through the `api` Edge Function using the service role.
-- RLS is enabled on every table with NO policies: anon/authenticated roles are denied direct access.

create extension if not exists vector with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------- Enums as CHECK constraints (portable, easy to evolve) ----------

-- profiles: 1:1 with auth.users
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 60),
  role          text not null default 'user' check (role in ('user','analyst','admin')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.consents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null check (kind in ('terms','privacy')),
  version     text not null,
  accepted_at timestamptz not null default now()
);
create index consents_user_idx on public.consents(user_id);

create table public.scam_types (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name             text not null,
  summary          text not null,
  how_it_works     text not null,
  signs            text[] not null default '{}',
  example          text not null default '',
  actions          text[] not null default '{}',
  icon             text not null default 'shield',
  default_severity text not null default 'medium' check (default_severity in ('low','medium','high','critical')),
  published        boolean not null default true,
  embedding        extensions.vector(768),
  updated_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.api_keys (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 80),
  prefix       text not null,
  key_hash     text not null unique,
  created_by   uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  revoked_at   timestamptz,
  last_used_at timestamptz,
  usage_count  bigint not null default 0
);

create table public.checks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references public.profiles(id) on delete cascade,
  device_hash    text,
  kind           text not null check (kind in ('text','image','url','phone','account','transfer')),
  channel        text not null default 'web' check (channel in ('web','api','assistant')),
  api_key_id     uuid references public.api_keys(id) on delete set null,
  input_text     text check (input_text is null or char_length(input_text) <= 5000),
  input_meta     jsonb not null default '{}'::jsonb,
  content_hash   text not null,
  level          text not null check (level in ('safe','caution','danger','scam','unknown')),
  score          smallint not null check (score between 0 and 100),
  scam_type_slug text,
  verdict        jsonb not null,
  engine         text not null check (engine in ('ai','rules')),
  model          text,
  degraded       boolean not null default false,
  cached         boolean not null default false,
  latency_ms     integer not null default 0,
  stopped_at     timestamptz,
  share_token    text unique,
  created_at     timestamptz not null default now()
);
create index checks_user_created_idx on public.checks(user_id, created_at desc);
create index checks_device_created_idx on public.checks(device_hash, created_at desc);
create index checks_hash_idx on public.checks(content_hash, kind, created_at desc);
create index checks_created_idx on public.checks(created_at desc);

create table public.check_feedback (
  id          uuid primary key default gen_random_uuid(),
  check_id    uuid not null references public.checks(id) on delete cascade,
  actor_key   text not null,             -- 'u:<user_id>' or 'd:<device_hash>'
  is_correct  boolean not null,
  comment     text check (comment is null or char_length(comment) <= 500),
  created_at  timestamptz not null default now(),
  unique (check_id, actor_key)
);

create table public.indicators (
  id               uuid primary key default gen_random_uuid(),
  kind             text not null check (kind in ('phone','account','url','domain')),
  value_normalized text not null,
  display_value    text not null,
  bank_code        text,
  status           text not null default 'reported' check (status in ('reported','confirmed','cleared')),
  status_reason    text,
  report_count     integer not null default 0,
  first_seen_at    timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (kind, value_normalized)
);
create index indicators_status_idx on public.indicators(status, last_seen_at desc);

create table public.campaigns (
  id             uuid primary key default gen_random_uuid(),
  title          text not null default '',
  scam_type_slug text,
  severity       text not null default 'medium' check (severity in ('low','medium','high','critical')),
  warning        text not null default '',
  signs          text[] not null default '{}',
  actions        text[] not null default '{}',
  status         text not null default 'draft' check (status in ('draft','published','archived')),
  published_at   timestamptz,
  first_seen_at  timestamptz,
  last_seen_at   timestamptz,
  created_by     uuid references public.profiles(id) on delete set null,
  version        integer not null default 1,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index campaigns_status_idx on public.campaigns(status, last_seen_at desc);

create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  reporter_id    uuid references public.profiles(id) on delete set null,
  check_id       uuid references public.checks(id) on delete set null,
  scam_type_slug text,
  channel        text not null default 'other' check (channel in ('phone_call','sms','zalo','facebook','website','email','other')),
  description    text not null check (char_length(description) <= 4000),
  amount_lost    bigint check (amount_lost is null or amount_lost between 0 and 10000000000),
  occurred_on    date,
  status         text not null default 'received' check (status in ('received','in_review','confirmed','rejected')),
  status_reason  text,
  ai_status      text not null default 'pending' check (ai_status in ('pending','done','failed')),
  ai_summary     text,
  ai_category    text,
  ai_severity    text check (ai_severity is null or ai_severity in ('low','medium','high','critical')),
  ai_priority    smallint check (ai_priority is null or ai_priority between 0 and 100),
  embedding      extensions.vector(768),
  campaign_id    uuid references public.campaigns(id) on delete set null,
  triaged_at     timestamptz,
  triaged_by     uuid references public.profiles(id) on delete set null,
  version        integer not null default 1,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index reports_queue_idx on public.reports(status, ai_priority desc nulls last, created_at desc);
create index reports_reporter_idx on public.reports(reporter_id, created_at desc);
create index reports_campaign_idx on public.reports(campaign_id);

create table public.report_indicators (
  report_id    uuid not null references public.reports(id) on delete cascade,
  indicator_id uuid not null references public.indicators(id) on delete cascade,
  primary key (report_id, indicator_id)
);
create index report_indicators_ind_idx on public.report_indicators(indicator_id);

create table public.appeals (
  id              uuid primary key default gen_random_uuid(),
  indicator_id    uuid not null references public.indicators(id) on delete cascade,
  relation        text not null check (relation in ('owner','representative','other')),
  explanation     text not null check (char_length(explanation) between 20 and 2000),
  contact_email   text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  status          text not null default 'pending' check (status in ('pending','approved','rejected')),
  decision_reason text,
  decided_by      uuid references public.profiles(id) on delete set null,
  decided_at      timestamptz,
  ip_hash         text,
  created_at      timestamptz not null default now()
);
create index appeals_status_idx on public.appeals(status, created_at desc);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('report_status','campaign_published','family_alert','system')),
  title      text not null,
  body       text not null default '',
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles(id) on delete cascade,
  device_hash text,
  title       text not null default 'Cuộc trò chuyện',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index conversations_user_idx on public.conversations(user_id, updated_at desc);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role            text not null check (role in ('user','assistant')),
  content         text not null check (char_length(content) <= 8000),
  cards           jsonb not null default '[]'::jsonb,
  created_at      timestamptz not null default now()
);
create index messages_conv_idx on public.messages(conversation_id, created_at);

create table public.audit_log (
  id          bigserial primary key,
  actor_id    uuid references public.profiles(id) on delete set null,
  action      text not null,
  target_type text,
  target_id   text,
  metadata    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log(created_at desc);
create index audit_log_action_idx on public.audit_log(action, created_at desc);

create table public.analytics_events (
  id         bigserial primary key,
  name       text not null check (name ~ '^[a-z]+(_[a-z]+)*$'),
  actor_hash text,
  props      jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index analytics_events_name_idx on public.analytics_events(name, created_at desc);

create table public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  count        integer not null default 0,
  primary key (key, window_start)
);

-- ---------- R2: family circle & training ----------
create table public.circles (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (char_length(name) between 1 and 60),
  invite_code       text not null unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  invite_expires_at timestamptz not null,
  created_by        uuid references public.profiles(id) on delete set null,
  created_at        timestamptz not null default now()
);
create table public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  role      text not null check (role in ('guardian','protected')),
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members(user_id);

create table public.training_rounds (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  scenario    text not null,
  channel     text not null default 'sms',
  is_scam     boolean not null,
  explanation text not null,
  answer      boolean,
  correct     boolean,
  created_at  timestamptz not null default now(),
  answered_at timestamptz
);
create index training_rounds_user_idx on public.training_rounds(user_id, created_at desc);

-- ---------- RLS: deny-all for client roles (service role bypasses) ----------
do $$
declare t text;
begin
  foreach t in array array['profiles','consents','scam_types','api_keys','checks','check_feedback','indicators',
    'campaigns','reports','report_indicators','appeals','notifications','conversations','messages','audit_log',
    'analytics_events','rate_limits','circles','circle_members','training_rounds']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------- Functions ----------
-- New auth user -> profile + consents (from sign-up metadata)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v text := coalesce(new.raw_user_meta_data->>'consent_version', '');
begin
  insert into public.profiles(id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1)), 60));
  if v <> '' then
    insert into public.consents(user_id, kind, version) values (new.id, 'terms', v), (new.id, 'privacy', v);
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fixed-window rate limiter: returns allowed + seconds to wait
create or replace function public.rl_hit(p_key text, p_window_seconds int, p_limit int)
returns table(allowed boolean, retry_after int)
language plpgsql security definer set search_path = public as $$
declare ws timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
        c int;
begin
  insert into public.rate_limits(key, window_start, count) values (p_key, ws, 1)
  on conflict (key, window_start) do update set count = public.rate_limits.count + 1
  returning count into c;
  allowed := c <= p_limit;
  retry_after := case when allowed then 0 else ceil(extract(epoch from (ws + make_interval(secs => p_window_seconds) - now())))::int end;
  return next;
end $$;

-- Knowledge-base retrieval
create or replace function public.match_scam_types(query_embedding extensions.vector(768), match_count int default 3)
returns table(slug text, name text, summary text, signs text[], similarity float)
language sql stable set search_path = public, extensions as $$
  select s.slug, s.name, s.summary, s.signs, 1 - (s.embedding <=> query_embedding) as similarity
  from public.scam_types s
  where s.published and s.embedding is not null
  order by s.embedding <=> query_embedding
  limit match_count;
$$;

-- Similar reports (ops drawer)
create or replace function public.similar_reports(p_report_id uuid, p_threshold float default 0.80, p_limit int default 5)
returns table(id uuid, ai_summary text, status text, campaign_id uuid, similarity float)
language sql stable set search_path = public, extensions as $$
  select r.id, r.ai_summary, r.status, r.campaign_id, 1 - (r.embedding <=> b.embedding) as similarity
  from public.reports r, public.reports b
  where b.id = p_report_id and r.id <> b.id and r.embedding is not null and b.embedding is not null
    and 1 - (r.embedding <=> b.embedding) >= p_threshold
  order by r.embedding <=> b.embedding
  limit p_limit;
$$;

-- Pairwise similar open reports without campaign (cluster suggestions)
create or replace function public.open_report_pairs(p_threshold float default 0.80)
returns table(a uuid, b uuid, similarity float)
language sql stable set search_path = public, extensions as $$
  select r1.id, r2.id, 1 - (r1.embedding <=> r2.embedding)
  from public.reports r1 join public.reports r2 on r1.id < r2.id
  where r1.campaign_id is null and r2.campaign_id is null
    and r1.status in ('received','in_review') and r2.status in ('received','in_review')
    and r1.embedding is not null and r2.embedding is not null
    and r1.created_at > now() - interval '60 days' and r2.created_at > now() - interval '60 days'
    and 1 - (r1.embedding <=> r2.embedding) >= p_threshold;
$$;

revoke execute on function public.rl_hit(text,int,int) from anon, authenticated, public;
revoke execute on function public.match_scam_types(extensions.vector,int) from anon, authenticated, public;
revoke execute on function public.similar_reports(uuid,float,int) from anon, authenticated, public;
revoke execute on function public.open_report_pairs(float) from anon, authenticated, public;
