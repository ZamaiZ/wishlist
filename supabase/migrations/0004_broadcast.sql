-- Tempo real: cada mudança vira um broadcast no canal privado "wishlist".
create function public.notify_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.broadcast_changes('wishlist', tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end $$;

create trigger items_notify after insert or update or delete on public.items
  for each row execute function public.notify_change();
create trigger categories_notify after insert or update or delete on public.categories
  for each row execute function public.notify_change();

create policy wishlist_read on realtime.messages
  for select to authenticated
  using (realtime.topic() = 'wishlist' and public.is_admin());
