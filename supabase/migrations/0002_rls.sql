-- Admin = e-mail do JWT presente na allowlist `admins`.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.admins, public.categories, public.items, public.rate_limits from anon, authenticated;
grant select, insert, update, delete on public.categories, public.items to authenticated;
grant select on public.admins to service_role;

create policy categories_admin_all on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy items_admin_all on public.items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
