-- Partida ao vivo: cronômetro com pausa, substituição e posição dos jogadores na quadra.

-- Cronômetro: tempo de bola rolando = (agora ou pausa ou fim) - início - pausas acumuladas
alter table public.partidas
  add column if not exists pausada_em timestamptz,
  add column if not exists pausa_ms bigint not null default 0;

-- saiu: jogador substituído (lesão, cansaço…). Some da quadra, mas os lances dele continuam valendo.
-- vaga: lugar escolhido na quadra arrastando (0 = goleiro, 1..9 = linha). Vazio = formação automática pela posição.
alter table public.partida_jogadores
  add column if not exists saiu boolean not null default false,
  add column if not exists vaga smallint check (vaga between 0 and 9);

-- Todo mundo vê as trocas e o relógio em tempo real
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'partida_jogadores') then
    alter publication supabase_realtime add table public.partida_jogadores;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'partidas') then
    alter publication supabase_realtime add table public.partidas;
  end if;
end $$;
