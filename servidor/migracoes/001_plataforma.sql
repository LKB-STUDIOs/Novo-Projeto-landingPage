-- Plataforma Ápice (/admin): contas, sessões, leads, projetos e financeiro.
-- Aplicada automaticamente pelo servidor/plataforma.ts ao iniciar (uma vez só).

create table admins (
  id               uuid primary key default gen_random_uuid(),
  email            text not null unique check (email = lower(email) and char_length(email) between 3 and 254),
  nome             text not null default '' check (char_length(nome) <= 60),
  -- Argon2id (formato PHC). Nulo = a pessoa ainda não fez o primeiro acesso.
  senha_hash       text check (senha_hash like '$argon2id$%'),
  ativo            boolean not null default true,
  criado_em        timestamptz not null default now(),
  senha_trocada_em timestamptz
);

-- Sessão opaca: o navegador guarda um token aleatório de 256 bits; aqui fica só o SHA-256 dele.
create table sessoes (
  token_hash bytea primary key check (octet_length(token_hash) = 32),
  admin_id   uuid not null references admins (id) on delete cascade,
  criada_em  timestamptz not null default now(),
  expira_em  timestamptz not null
);
create index sessoes_admin_idx on sessoes (admin_id);
create index sessoes_expira_idx on sessoes (expira_em);

create table leads (
  id            uuid primary key,
  nome          text not null default '' check (char_length(nome) <= 120),
  empresa       text not null default '' check (char_length(empresa) <= 120),
  contato       text not null default '' check (char_length(contato) <= 120),
  servico       text not null default '' check (char_length(servico) <= 60),
  valor         numeric(14, 2) not null default 0 check (valor >= 0),
  etapa         text not null default 'novo' check (etapa in ('novo', 'contato', 'proposta', 'fechado', 'perdido')),
  notas         text not null default '' check (char_length(notas) <= 2000),
  criado_em     date not null default current_date,
  criado_por    uuid references admins (id) on delete set null,
  atualizado_em timestamptz not null default now()
);

create table projetos (
  id            uuid primary key,
  nome          text not null default '' check (char_length(nome) <= 120),
  cliente       text not null default '' check (char_length(cliente) <= 120),
  servico       text not null default '' check (char_length(servico) <= 60),
  status        text not null default 'planejamento' check (status in ('planejamento', 'desenvolvimento', 'revisao', 'entregue', 'pausado')),
  progresso     smallint not null default 0 check (progresso between 0 and 100),
  valor         numeric(14, 2) not null default 0 check (valor >= 0),
  prazo         date,
  responsavel   text not null default '' check (char_length(responsavel) <= 60),
  notas         text not null default '' check (char_length(notas) <= 2000),
  criado_por    uuid references admins (id) on delete set null,
  atualizado_em timestamptz not null default now()
);
create index projetos_prazo_idx on projetos (prazo);

create table lancamentos (
  id            uuid primary key,
  tipo          text not null check (tipo in ('receita', 'despesa')),
  descricao     text not null default '' check (char_length(descricao) <= 160),
  categoria     text not null default '' check (char_length(categoria) <= 60),
  valor         numeric(14, 2) not null default 0 check (valor >= 0),
  data          date not null default current_date,
  criado_por    uuid references admins (id) on delete set null,
  atualizado_em timestamptz not null default now()
);
create index lancamentos_data_idx on lancamentos (data);
