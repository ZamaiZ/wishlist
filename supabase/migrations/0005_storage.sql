insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- A policy de select é necessária: sem ela o `remove()` do cliente não acha o arquivo e falha em silêncio.
create policy item_images_admin_select on storage.objects
  for select to authenticated using (bucket_id = 'item-images' and public.is_admin());
create policy item_images_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'item-images' and public.is_admin());
create policy item_images_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'item-images' and public.is_admin());
create policy item_images_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'item-images' and public.is_admin());
