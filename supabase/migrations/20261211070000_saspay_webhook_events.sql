create table if not exists public.saspay_webhook_events (
  provider_event_id text primary key,
  event_type text not null,
  transaction_reference text,
  transaction_status text,
  amount numeric(14,2),
  charged numeric(14,2),
  net_amount numeric(14,2),
  currency text,
  payload_sha256 text not null,
  received_at timestamptz not null default now(),
  processing_status text not null default 'pending_review'
    check (processing_status in ('pending_review', 'test', 'ignored'))
);

alter table public.saspay_webhook_events enable row level security;
revoke all on table public.saspay_webhook_events from anon, authenticated;
