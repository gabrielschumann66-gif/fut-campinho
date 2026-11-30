-- Fut Campinho — 0010: desfazer início ou fim de rodada sem perder dados
-- resetar_rodada(id):
-- * Em andamento e sem jogos → volta para "agendada" (como se ninguém tivesse tocado em Iniciar).
-- * Encerrada (a mais recente) → reabre. Sem jogos volta para "agendada"; com jogos volta para "em andamento".
--   A rodada que o app criou sozinho depois dela (sem jogos) é apagada e as presenças dela voltam para esta.
-- Só capitão ou presidente.

create or replace function public.resetar_rodada(p_id bigint)
returns text language plpgsql security definer set search_path = public as $$
declare
  r public.rodadas;
  n int;
begin
  if not public.is_admin() then
    raise exception 'Só capitão ou presidente pode resetar a rodada.';
  end if;
  perform pg_advisory_xact_lock(780031);
  select * into r from public.rodadas where id = p_id for update;
  if not found then raise exception 'Rodada não encontrada.'; end if;
  select count(*) into n from public.partidas where rodada_id = p_id;

  if r.status = 'agendada' then
    return 'agendada';
  elsif r.status = 'em_andamento' then
    if n > 0 then
      raise exception 'Esta rodada já tem % jogo(s). Para recomeçar, exclua os jogos antes (abra o jogo → Corrigir → Excluir este jogo).', n;
    end if;
  else
    if exists (select 1 from public.rodadas x where x.id <> p_id and x.status = 'em_andamento')
       or exists (select 1 from public.rodadas x join public.partidas p on p.rodada_id = x.id where x.id <> p_id and x.data > r.data) then
      raise exception 'Já existe uma rodada mais nova em andamento ou com jogos. Não dá para reabrir esta.';
    end if;
    insert into public.presencas (rodada_id, jogador_id, criado_em)
    select p_id, pr.jogador_id, pr.criado_em
      from public.presencas pr
      join public.rodadas x on x.id = pr.rodada_id
     where x.id <> p_id and x.data > r.data and x.status = 'agendada'
    on conflict do nothing;
    delete from public.rodadas x
     where x.id <> p_id and x.data > r.data and x.status = 'agendada'
       and not exists (select 1 from public.partidas p where p.rodada_id = x.id);
  end if;

  if n > 0 then
    update public.rodadas set status = 'em_andamento', encerrada_em = null where id = p_id;
    return 'em_andamento';
  end if;
  update public.rodadas set status = 'agendada', iniciada_em = null, encerrada_em = null where id = p_id;
  return 'agendada';
end $$;

revoke all on function public.resetar_rodada(bigint) from public, anon;
grant execute on function public.resetar_rodada(bigint) to authenticated;
