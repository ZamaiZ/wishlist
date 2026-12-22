-- Só e-mails da allowlist `admins` podem virar usuário (cadastro pela tela, pelo painel ou por troca de e-mail).
create function public.guard_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.admins a where a.email = lower(coalesce(new.email, ''))) then
    raise exception 'signup_not_allowed';
  end if;
  return new;
end $$;
revoke all on function public.guard_signup() from public, anon, authenticated;

create trigger guard_signup before insert or update of email on auth.users
  for each row execute function public.guard_signup();

-- A tela de registro pergunta se ainda não existe conta confirmada.
create function public.signup_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from auth.users u where u.email_confirmed_at is not null)
$$;
revoke all on function public.signup_open() from public;
grant execute on function public.signup_open() to anon, authenticated, service_role;
