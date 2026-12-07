-- Fut Campinho — 0015: o grupo pode ter até 3 capitães (antes eram 2)
create or replace function public.limitar_cargos()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.papel = 'presidente' and exists (select 1 from public.profiles where papel = 'presidente' and id <> new.id) then
    raise exception 'O grupo já tem um presidente. Para trocar, o presidente atual usa "Passar a presidência".';
  end if;
  if new.papel = 'capitao' and (tg_op = 'INSERT' or old.papel is distinct from 'capitao')
     and (select count(*) from public.profiles where papel = 'capitao' and id <> new.id) >= 3 then
    raise exception 'O grupo já tem 3 capitães. Tire um deles antes de nomear outro.';
  end if;
  return new;
end $$;
