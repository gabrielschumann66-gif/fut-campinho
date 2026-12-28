-- Fut Campinho — 0019: temporada de 2 meses (antes era o ano)
--
-- Temporada 1 começou em 30/11/2026. O ranking zera a cada 2 meses, no dia 30:
-- 30/01, 30/03, 30/05, 30/07, 30/09, 30/11...
-- rodadas.temporada passa a ser o número da temporada (1, 2, 3...). Mesma conta em lib/temporada.ts.
-- Nada é apagado: as temporadas anteriores continuam em v_ranking_temporada.

create or replace function public.temporada_de(p_data date)
returns int language sql immutable set search_path = public as $$
  select greatest(1, 1 + floor((
    (extract(year from p_data)::int * 12 + extract(month from p_data)::int) - (2026 * 12 + 11)
    - (case when extract(day from p_data) < 30 then 1 else 0 end)
  ) / 2.0)::int);
$$;
revoke execute on function public.temporada_de(date) from public, anon;
grant execute on function public.temporada_de(date) to authenticated, service_role;

-- Converte as rodadas existentes e refaz a numeração dentro de cada temporada
-- (uma rodada de janeiro já agendada como "2027, rodada 1" volta para a sequência da temporada 1).
update public.rodadas set numero = null where numero is not null;
update public.rodadas set temporada = public.temporada_de(data);
update public.rodadas r set numero = x.n
  from (select id, row_number() over (partition by temporada order by data, id)::int as n
          from public.rodadas where status <> 'sem_jogo') x
 where x.id = r.id;

alter table public.rodadas
  alter column temporada set default public.temporada_de((now() at time zone 'America/Sao_Paulo')::date);

-- Próxima rodada automática: igual à versão anterior, só muda a conta de v_temp
create or replace function public.garantir_rodada()
returns void language plpgsql security definer set search_path = public as $$
declare
  c public.config;
  agora timestamp := now() at time zone 'America/Sao_Paulo';
  hoje date := agora::date;
  d date;
  v_temp int;
  v_num int;
begin
  if auth.uid() is null or public.meu_perfil_id() is null then return; end if;
  perform pg_advisory_xact_lock(780031);
  select * into c from public.config where id = 1;

  delete from public.rodadas r
   where r.status = 'agendada' and r.data < hoje
     and not exists (select 1 from public.partidas p where p.rodada_id = r.id);

  update public.rodadas
     set status = 'em_andamento'
   where status = 'agendada' and (data + horario) <= agora;

  if not exists (select 1 from public.rodadas where status in ('agendada', 'em_andamento')) then
    d := hoje + ((c.dia_semana - extract(dow from hoje)::int + 7) % 7);
    if exists (select 1 from public.rodadas where data = d) then d := d + 7; end if;
    v_temp := public.temporada_de(d);
    select coalesce(max(numero), 0) + 1 into v_num from public.rodadas where temporada = v_temp;
    insert into public.rodadas (temporada, numero, data, horario, local)
    values (v_temp, v_num, d, c.horario_padrao, c.local_padrao)
    on conflict (temporada, numero) do nothing;
  end if;
end $$;
revoke all on function public.garantir_rodada() from public, anon;
grant execute on function public.garantir_rodada() to authenticated;
