-- Fut Campinho — 0013: avisos no celular (Web Push)
-- * push_inscricoes: o celular de cada jogador que ativou os avisos (só via RPC)
-- * privado.push_config: chaves VAPID, segredo e URL da função que envia (fora da API; preenchido à parte, nunca no git)
-- * Todo minuto o pg_cron confere se chegou a hora da rodada → aviso "começou" (e a rodada começa)
-- * Rodada finalizada → aviso "fim da rodada, veja o craque" (uma vez só por rodada)
-- * push_teste(): capitão/presidente manda um aviso de teste para o próprio celular

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

create table if not exists privado.push_config (
  id int primary key default 1 check (id = 1),
  vapid_publica text not null,
  vapid_privada text not null,
  segredo text not null,
  url_funcao text not null
);
revoke all on privado.push_config from public, anon, authenticated;

create table if not exists public.push_inscricoes (
  endpoint text primary key,
  perfil_id uuid not null references public.profiles on delete cascade,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);
create index if not exists push_inscricoes_perfil_idx on public.push_inscricoes (perfil_id);
alter table public.push_inscricoes enable row level security;
revoke all on public.push_inscricoes from anon, authenticated;

alter table public.rodadas add column if not exists aviso_inicio_em timestamptz;
alter table public.rodadas add column if not exists aviso_fim_em timestamptz;

-- Rodadas que já passaram não disparam aviso atrasado
update public.rodadas set aviso_inicio_em = coalesce(aviso_inicio_em, now()) where (data + horario) at time zone 'America/Sao_Paulo' <= now();
update public.rodadas set aviso_fim_em = coalesce(aviso_fim_em, now()) where status = 'encerrada';

-- Inscrição do celular (o mesmo celular pode trocar de dono ao trocar de login)
create or replace function public.salvar_inscricao(p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = public as $$
declare eu uuid := public.meu_perfil_id();
begin
  if eu is null then raise exception 'Entre no app para ativar os avisos.'; end if;
  insert into public.push_inscricoes (endpoint, perfil_id, p256dh, auth)
  values (p_endpoint, eu, p_p256dh, p_auth)
  on conflict (endpoint) do update set perfil_id = excluded.perfil_id, p256dh = excluded.p256dh, auth = excluded.auth, criado_em = now();
end $$;

create or replace function public.remover_inscricao(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_inscricoes where endpoint = p_endpoint and perfil_id = public.meu_perfil_id();
$$;

create or replace function public.tenho_avisos()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.push_inscricoes where perfil_id = public.meu_perfil_id());
$$;

revoke all on function public.salvar_inscricao(text, text, text), public.remover_inscricao(text), public.tenho_avisos() from public, anon;
grant execute on function public.salvar_inscricao(text, text, text), public.remover_inscricao(text), public.tenho_avisos() to authenticated;

-- Chaves para a função que envia (só o service_role chama)
create or replace function public.push_config_servidor()
returns table (vapid_publica text, vapid_privada text, segredo text)
language sql stable security definer set search_path = public as $$
  select vapid_publica, vapid_privada, segredo from privado.push_config where id = 1;
$$;
revoke all on function public.push_config_servidor() from public, anon, authenticated;
grant execute on function public.push_config_servidor() to service_role;

-- Chama a função de envio (assíncrono, pelo pg_net)
create or replace function privado.disparar_push(p_tipo text, p_rodada bigint, p_perfil uuid default null)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare c privado.push_config;
begin
  select * into c from privado.push_config where id = 1;
  if not found then return; end if;
  perform net.http_post(
    url := c.url_funcao,
    body := jsonb_build_object('tipo', p_tipo, 'rodada_id', p_rodada, 'perfil_id', p_perfil),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-segredo', c.segredo),
    timeout_milliseconds := 10000
  );
end $$;
revoke all on function privado.disparar_push(text, bigint, uuid) from public, anon, authenticated;

-- Todo minuto: chegou a hora da rodada? Começa e avisa todo mundo (só uma vez)
create or replace function privado.avisar_inicio()
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select id from public.rodadas
     where status in ('agendada', 'em_andamento') and aviso_inicio_em is null
       and (data + horario) at time zone 'America/Sao_Paulo' <= now()
       and (data + horario) at time zone 'America/Sao_Paulo' > now() - interval '30 minutes'
  loop
    update public.rodadas
       set aviso_inicio_em = now(),
           status = case when status = 'agendada' then 'em_andamento' else status end
     where id = r.id;
    perform privado.disparar_push('inicio', r.id);
  end loop;
end $$;
revoke all on function privado.avisar_inicio() from public, anon, authenticated;

-- Rodada finalizada: avisa uma vez
create or replace function privado.rodada_fim_aviso()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'encerrada' and old.status is distinct from 'encerrada' and new.aviso_fim_em is null then
    new.aviso_fim_em := now();
    perform privado.disparar_push('fim', new.id);
  end if;
  return new;
end $$;
drop trigger if exists rodadas_aviso_fim on public.rodadas;
create trigger rodadas_aviso_fim before update on public.rodadas
  for each row execute function privado.rodada_fim_aviso();

-- Aviso de teste para o próprio celular (capitão ou presidente)
create or replace function public.push_teste()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Só capitão ou presidente pode mandar aviso de teste.'; end if;
  if not exists (select 1 from public.push_inscricoes where perfil_id = public.meu_perfil_id()) then
    raise exception 'Ative os avisos neste celular primeiro.';
  end if;
  perform privado.disparar_push('teste', null, public.meu_perfil_id());
end $$;
revoke all on function public.push_teste() from public, anon;
grant execute on function public.push_teste() to authenticated;

do $$ begin
  perform cron.unschedule('fut-avisos-inicio');
exception when others then null; end $$;
select cron.schedule('fut-avisos-inicio', '* * * * *', 'select privado.avisar_inicio()');
