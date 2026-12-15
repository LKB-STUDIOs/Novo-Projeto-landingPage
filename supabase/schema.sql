-- Plataforma LBK · banco online (Supabase)
-- Rode este arquivo inteiro uma vez em: Supabase → SQL Editor → New query → Run.
-- Antes: Authentication → Sign In / Providers → desligue "Allow new users to sign up"
-- e crie os 3 usuários (Authentication → Users → Add user, marcando "Auto Confirm").

create extension if not exists pgcrypto;

-- Sócios autorizados. Só quem está aqui enxerga ou altera qualquer dado.
create table if not exists public.socios (
  email text primary key,
  nome  text not null
);
insert into public.socios (email, nome) values
  ('bruno.orben@lbk.com',  'Bruno'),
  ('lahel.landim@lbk.com', 'Lahel'),
  ('kenni.maki@lbk.com',   'Kenni')
on conflict (email) do update set nome = excluded.nome;

create or replace function public.eh_socio() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.socios where email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

create table if not exists public.atas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  data date not null default current_date,
  participantes text not null default '',
  resumo text not null default '',
  decisoes text not null default '',
  criado_em timestamptz not null default now()
);

create table if not exists public.pautas (
  id uuid primary key default gen_random_uuid(),
  ata_id uuid references public.atas(id) on delete set null,
  titulo text not null,
  descricao text not null default '',
  responsavel text not null default '',
  status text not null default 'aberta' check (status in ('aberta','votacao','decidida','arquivada')),
  decisao text not null default '',
  criado_em timestamptz not null default now()
);

create table if not exists public.votos (
  pauta_id uuid not null references public.pautas(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  nome text not null default '',
  voto text not null check (voto in ('sim','nao','abstencao')),
  primary key (pauta_id, user_id)
);

create table if not exists public.metas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  descricao text not null default '',
  tipo text not null default 'meta' check (tipo in ('meta','objetivo')),
  responsavel text not null default '',
  prazo date,
  progresso int not null default 0 check (progresso between 0 and 100),
  status text not null default 'andamento' check (status in ('andamento','concluida','cancelada')),
  criado_em timestamptz not null default now()
);

create table if not exists public.tarefas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  responsavel text not null default '',
  prazo date,
  status text not null default 'a_fazer' check (status in ('a_fazer','andamento','feito')),
  meta_id uuid references public.metas(id) on delete set null,
  pauta_id uuid references public.pautas(id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('receita','despesa')),
  descricao text not null,
  categoria text not null default '',
  valor numeric(14,2) not null check (valor >= 0),
  data date not null default current_date,
  status text not null default 'realizado' check (status in ('realizado','previsto')),
  recorrente boolean not null default false,
  criado_em timestamptz not null default now()
);

create table if not exists public.contratos (
  id uuid primary key default gen_random_uuid(),
  cliente text not null,
  projeto text not null default '',
  descricao text not null default '',
  escopo text not null default '',
  valor_total numeric(14,2) not null default 0,
  valor_mensal numeric(14,2) not null default 0,
  inicio date,
  fim date,
  status text not null default 'negociacao' check (status in ('negociacao','ativo','concluido','cancelado')),
  link text not null default '',
  notas text not null default '',
  criado_em timestamptz not null default now()
);

-- Segurança: RLS ligada em tudo; só sócios.
do $$
declare t text;
begin
  foreach t in array array['socios','atas','pautas','metas','tarefas','lancamentos','contratos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists acesso_socios on public.%I', t);
  end loop;
end $$;

create policy acesso_socios on public.atas        for all using (public.eh_socio()) with check (public.eh_socio());
create policy acesso_socios on public.pautas      for all using (public.eh_socio()) with check (public.eh_socio());
create policy acesso_socios on public.metas       for all using (public.eh_socio()) with check (public.eh_socio());
create policy acesso_socios on public.tarefas     for all using (public.eh_socio()) with check (public.eh_socio());
create policy acesso_socios on public.lancamentos for all using (public.eh_socio()) with check (public.eh_socio());
create policy acesso_socios on public.contratos   for all using (public.eh_socio()) with check (public.eh_socio());
create policy ver_socios    on public.socios      for select using (public.eh_socio());

-- Votos: todos os sócios veem; cada um mexe só no próprio voto.
alter table public.votos enable row level security;
drop policy if exists ver_votos on public.votos;
drop policy if exists meu_voto on public.votos;
create policy ver_votos on public.votos for select using (public.eh_socio());
create policy meu_voto  on public.votos for all
  using (public.eh_socio() and user_id = auth.uid())
  with check (public.eh_socio() and user_id = auth.uid());

-- Tempo real: o que um sócio salva aparece no celular dos outros.
do $$
declare t text;
begin
  foreach t in array array['atas','pautas','votos','metas','tarefas','lancamentos','contratos'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
