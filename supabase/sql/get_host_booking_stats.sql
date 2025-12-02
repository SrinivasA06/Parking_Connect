-- Aggregated booking/earnings stats per host over an optional period.
-- Run this script inside the Supabase SQL editor (or psql) to (re)create the function.
create or replace function public.get_host_booking_stats(
  p_host_id text,
  p_start_date timestamptz default null,
  p_end_date timestamptz default null
)
returns table (
  period_start timestamptz,
  period_end timestamptz,
  total_bookings bigint,
  total_earnings numeric,
  total_months bigint,
  avg_monthly_price numeric,
  first_booking timestamptz,
  last_booking timestamptz,
  pending_bookings bigint,
  approved_bookings bigint,
  completed_bookings bigint,
  cancelled_or_rejected_bookings bigint
)
language plpgsql
as $$
declare
  v_start timestamptz := coalesce(p_start_date, '-infinity'::timestamptz);
  v_end timestamptz := coalesce(p_end_date, 'infinity'::timestamptz);
begin
  return query
  with host_bookings as (
    select b.*
    from public."bookings" b
    join public."listings" l on l.id = b."listingId"
    where l."hostId" = p_host_id
      and b."createdAt" >= v_start
      and b."createdAt" <= v_end
  )
  select
    v_start as period_start,
    v_end as period_end,
    count(*) as total_bookings,
    coalesce(sum(case when b.status in ('APPROVED', 'COMPLETED') then b."totalAmount" else 0 end), 0)::numeric as total_earnings,
    coalesce(sum(b."totalMonths"), 0) as total_months,
    coalesce(avg(nullif(b."monthlyPrice", 0)), 0)::numeric as avg_monthly_price,
    min(b."createdAt") as first_booking,
    max(b."createdAt") as last_booking,
    count(*) filter (where b.status = 'PENDING') as pending_bookings,
    count(*) filter (where b.status = 'APPROVED') as approved_bookings,
    count(*) filter (where b.status = 'COMPLETED') as completed_bookings,
    count(*) filter (where b.status in ('CANCELLED', 'REJECTED')) as cancelled_or_rejected_bookings
  from host_bookings b;
end;
$$;
