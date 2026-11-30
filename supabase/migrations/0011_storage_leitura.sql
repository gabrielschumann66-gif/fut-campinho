-- Fut Campinho — 0011: corrige "new row violates row-level security policy" ao subir foto/escudo
-- O Storage grava o arquivo com INSERT ... RETURNING, e o Postgres só devolve a linha se houver
-- uma política de SELECT que a enxergue. Sem ela, o envio falha mesmo com a política de INSERT certa.
-- A leitura fica restrita: cada um vê a própria pasta (admin vê todas); o escudo, só o presidente.
-- As imagens continuam abertas pelo link público dos buckets, que não passa por estas políticas.

drop policy if exists "avatares: dono ou admin lê" on storage.objects;
create policy "avatares: dono ou admin lê" on storage.objects for select to authenticated
  using (bucket_id = 'avatares' and ((storage.foldername(name))[1] = public.meu_perfil_id()::text or public.is_admin()));

drop policy if exists "marca: presidente lê" on storage.objects;
create policy "marca: presidente lê" on storage.objects for select to authenticated
  using (bucket_id = 'marca' and public.is_presidente());
