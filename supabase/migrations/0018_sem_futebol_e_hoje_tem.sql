-- Fut Campinho — 0018: semana sem futebol + aviso "HOJE TEM" + aviso de fim só com craque
--
-- 1) Rodada pode ficar 'sem_jogo' (não teve futebol naquela semana). Ela não gasta número:
--    numero fica nulo e as rodadas seguintes da temporada sobem um número.
--    O capitão marca pelo app (pular_semana) e pode desfazer (desfazer_pular_semana).
--    Encerrar uma rodada sem nenhum jogo também vira 'sem_jogo' automaticamente.
-- 2) O aviso de fim (craque da rodada) só sai se a rodada tiver jogo encerrado com jogadores.
-- 3) No dia do jogo, às 12h30 (Brasília), sai o aviso "HOJE TEM, RAPAZIADA!" para todos.

alter table public.rodadas alter column numero drop not null;
alter table public.rodadas drop constraint if exists rodadas_status_check;
alter table public.rodadas add constraint rodadas_status_check
  check (status in ('agendada', 'em_andamento', 'encerrada', 'sem_jogo'));
alter table public.rodadas add column if not exists aviso_hoje_em timestamptz;

-- Tira o número da rodada e puxa as seguintes da mesma temporada um número para baixo
create or replace function privado.liberar_numero(p_temporada int, p_numero int)
returns void language plpgsql security definer set search_path = public as $$
declare x record;
begin
  if p_numero is null then return; end if;
  for x in
    select id from public.rodadas
     where temporada = p_temporada and numero > p_numero
     order by numero
  loop
    update public.rodadas set numero = numero - 1 where id = x.id;
  end loop;
end $$;
revoke all on function privado.liberar_numero(int, int) from public, anon, authenticated;

-- Capitão/presidente: "Sem futebol nesta semana"
create or replace function public.pular_semana(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.rodadas;
begin
  if not public.is_admin() then
    raise exception 'Só capitão ou presidente pode marcar semana sem futebol.';
  end if;
  perform pg_advisory_xact_lock(780031);
  select * into r from public.rodadas where id = p_id for update;
  if not found then raise exception 'Rodada não encontrada.'; end if;
  if r.status not in ('agendada', 'em_andamento') then
    raise exception 'Só dá para marcar sem futebol uma rodada agendada ou em andamento.';
  end if;
  if exists (select 1 from public.partidas where rodada_id = p_id) then
    raise exception 'Esta rodada já tem jogo registrado. Exclua os jogos antes.';
  end if;
  update public.rodadas set status = 'sem_jogo', numero = null where id = p_id;
  perform privado.liberar_numero(r.temporada, r.numero);
end $$;
revoke execute on function public.pular_semana(bigint) from public, anon;
grant execute on function public.pular_semana(bigint) to authenticated;

-- Capitão/presidente: desfaz o "sem futebol" (volta a ser a próxima rodada)
create or replace function public.desfazer_pular_semana(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare
  r public.rodadas;
  v_num int;
begin
  if not public.is_admin() then
    raise exception 'Só capitão ou presidente pode desfazer.';
  end if;
  perform pg_advisory_xact_lock(780031);
  select * into r from public.rodadas where id = p_id for update;
  if not found then raise exception 'Rodada não encontrada.'; end if;
  if r.status <> 'sem_jogo' then raise exception 'Esta rodada não está marcada como sem futebol.'; end if;
  if exists (
    select 1 from public.rodadas x
     where x.id <> p_id and x.data > r.data
       and (x.status in ('em_andamento', 'encerrada') or exists (select 1 from public.partidas p where p.rodada_id = x.id))
  ) then
    raise exception 'Já teve rodada depois desta. Não dá para desfazer.';
  end if;
  -- Quem já confirmou na rodada seguinte (agendada) continua confirmado nesta
  insert into public.presencas (rodada_id, jogador_id, criado_em)
  select p_id, pr.jogador_id, pr.criado_em
    from public.presencas pr
    join public.rodadas x on x.id = pr.rodada_id
   where x.id <> p_id and x.data > r.data and x.status = 'agendada'
  on conflict do nothing;
  delete from public.rodadas x
   where x.id <> p_id and x.data > r.data and x.status in ('agendada', 'sem_jogo')
     and not exists (select 1 from public.partidas p where p.rodada_id = x.id);
  select coalesce(max(numero), 0) + 1 into v_num from public.rodadas where temporada = r.temporada;
  update public.rodadas
     set status = 'agendada', numero = v_num, iniciada_em = null, encerrada_em = null
   where id = p_id;
end $$;
revoke execute on function public.desfazer_pular_semana(bigint) from public, anon;
grant execute on function public.desfazer_pular_semana(bigint) to authenticated;

-- Encerrar: sem nenhum jogo vira 'sem_jogo'; aviso de craque só se teve jogo com jogadores
create or replace function privado.rodada_fim_aviso()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'encerrada' and old.status is distinct from 'encerrada' then
    if not exists (select 1 from public.partidas p where p.rodada_id = new.id) then
      new.status := 'sem_jogo';
      new.encerrada_em := null;
      if new.numero is not null then
        perform privado.liberar_numero(new.temporada, new.numero);
        new.numero := null;
      end if;
      return new;
    end if;
    if new.aviso_fim_em is null and exists (
      select 1 from public.partidas p
        join public.partida_jogadores pj on pj.partida_id = p.id
       where p.rodada_id = new.id and p.status = 'encerrada' and not p.conferir
    ) then
      new.aviso_fim_em := now();
      perform privado.disparar_push('fim', new.id);
    end if;
  end if;
  return new;
end $$;

-- 12h30 do dia do jogo: "HOJE TEM, RAPAZIADA!"
create or replace function privado.avisar_hoje()
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
  agora timestamp := now() at time zone 'America/Sao_Paulo';
begin
  if agora::time < time '12:30' then return; end if;
  for r in
    select id from public.rodadas
     where status in ('agendada', 'em_andamento') and aviso_hoje_em is null
       and data = agora::date
       and agora < data + horario
  loop
    update public.rodadas set aviso_hoje_em = now() where id = r.id;
    perform privado.disparar_push('hoje', r.id);
  end loop;
end $$;
revoke all on function privado.avisar_hoje() from public, anon, authenticated;

select cron.schedule('fut-avisos-hoje', '* * * * *', 'select privado.avisar_hoje()');
