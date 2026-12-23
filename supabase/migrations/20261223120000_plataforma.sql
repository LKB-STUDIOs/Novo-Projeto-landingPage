-- Plataforma Ápice (/admin): leads, projetos e financeiro.
--
-- Segurança: o site usa a chave pública (anon) do Supabase. Quem protege os dados
-- é o RLS: só usuários logados que estão na tabela public.admins leem ou escrevem.
-- Mesmo que alguém crie uma conta, sem estar em admins não vê nada.

-- ---------- administradores ----------

create table public.admins (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  nome      text not null default '' check (char_length(nome) <= 60),
  criado_em timestamptz not null default now()
);

alter table public.admins enable row level security;

-- security definer: lê admins sem esbarrar no RLS da própria tabela
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy "admins leem a equipe" on public.admins
  for select to authenticated using ((select public.is_admin()));
-- inclusão e remoção de administradores: só pelo painel/SQL do Supabase (sem política de escrita)

-- ---------- dados ----------

create table public.leads (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null default '' check (char_length(nome) <= 120),
  empresa       text not null default '' check (char_length(empresa) <= 120),
  contato       text not null default '' check (char_length(contato) <= 120),
  servico       text not null default '' check (char_length(servico) <= 60),
  valor         numeric(14, 2) not null default 0 check (valor >= 0),
  etapa         text not null default 'novo' check (etapa in ('novo', 'contato', 'proposta', 'fechado', 'perdido')),
  notas         text not null default '' check (char_length(notas) <= 2000),
  criado_em     date not null default current_date,
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  atualizado_em timestamptz not null default now()
);

create table public.projetos (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null default '' check (char_length(nome) <= 120),
  cliente       text not null default '' check (char_length(cliente) <= 120),
  servico       text not null default '' check (char_length(servico) <= 60),
  status        text not null default 'planejamento' check (status in ('planejamento', 'desenvolvimento', 'revisao', 'entregue', 'pausado')),
  progresso     smallint not null default 0 check (progresso between 0 and 100),
  valor         numeric(14, 2) not null default 0 check (valor >= 0),
  prazo         date,
  responsavel   text not null default '' check (char_length(responsavel) <= 60),
  notas         text not null default '' check (char_length(notas) <= 2000),
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  atualizado_em timestamptz not null default now()
);

create table public.lancamentos (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null check (tipo in ('receita', 'despesa')),
  descricao     text not null default '' check (char_length(descricao) <= 160),
  categoria     text not null default '' check (char_length(categoria) <= 60),
  valor         numeric(14, 2) not null default 0 check (valor >= 0),
  data          date not null default current_date,
  criado_por    uuid default auth.uid() references auth.users (id) on delete set null,
  atualizado_em timestamptz not null default now()
);

create index lancamentos_data_idx on public.lancamentos (data);
create index projetos_prazo_idx on public.projetos (prazo);
create index leads_criado_por_idx on public.leads (criado_por);
create index projetos_criado_por_idx on public.projetos (criado_por);
create index lancamentos_criado_por_idx on public.lancamentos (criado_por);

create function public.marcar_atualizacao()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger leads_atualizado before update on public.leads
  for each row execute function public.marcar_atualizacao();
create trigger projetos_atualizado before update on public.projetos
  for each row execute function public.marcar_atualizacao();
create trigger lancamentos_atualizado before update on public.lancamentos
  for each row execute function public.marcar_atualizacao();

-- ---------- RLS: só administradores ----------

alter table public.leads enable row level security;
alter table public.projetos enable row level security;
alter table public.lancamentos enable row level security;

create policy "administradores" on public.leads
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "administradores" on public.projetos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "administradores" on public.lancamentos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- visitantes sem login não têm nenhum acesso
revoke all on public.admins, public.leads, public.projetos, public.lancamentos from anon;

-- ---------- restaurar backup / apagar tudo (numa transação só) ----------

-- security invoker: roda com as permissões de quem chama, então o RLS continua valendo
create function public.importar_dados(dados jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  delete from public.leads where true;
  delete from public.projetos where true;
  delete from public.lancamentos where true;

  insert into public.leads (id, nome, empresa, contato, servico, valor, etapa, notas, criado_em)
  select coalesce(id, gen_random_uuid()), coalesce(nome, ''), coalesce(empresa, ''), coalesce(contato, ''),
         coalesce(servico, ''), coalesce(valor, 0), coalesce(etapa, 'novo'), coalesce(notas, ''), coalesce(criado_em, current_date)
  from jsonb_to_recordset(coalesce(dados -> 'leads', '[]'::jsonb))
    as x (id uuid, nome text, empresa text, contato text, servico text, valor numeric, etapa text, notas text, criado_em date);

  insert into public.projetos (id, nome, cliente, servico, status, progresso, valor, prazo, responsavel, notas)
  select coalesce(id, gen_random_uuid()), coalesce(nome, ''), coalesce(cliente, ''), coalesce(servico, ''),
         coalesce(status, 'planejamento'), coalesce(progresso, 0), coalesce(valor, 0), prazo, coalesce(responsavel, ''), coalesce(notas, '')
  from jsonb_to_recordset(coalesce(dados -> 'projetos', '[]'::jsonb))
    as x (id uuid, nome text, cliente text, servico text, status text, progresso smallint, valor numeric, prazo date, responsavel text, notas text);

  insert into public.lancamentos (id, tipo, descricao, categoria, valor, data)
  select coalesce(id, gen_random_uuid()), tipo, coalesce(descricao, ''), coalesce(categoria, ''), coalesce(valor, 0), coalesce(data, current_date)
  from jsonb_to_recordset(coalesce(dados -> 'lancamentos', '[]'::jsonb))
    as x (id uuid, tipo text, descricao text, categoria text, valor numeric, data date);
end;
$$;

revoke execute on function public.importar_dados(jsonb) from public, anon;
grant execute on function public.importar_dados(jsonb) to authenticated;
