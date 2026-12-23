-- Aba Vendas de /admin: a última planilha publicada pela equipe (uma linha só).
create table vendas (
  id            smallint primary key default 1 check (id = 1),
  dados         jsonb not null,
  publicado_por uuid references admins (id) on delete set null,
  atualizado_em timestamptz not null default clock_timestamp()
);
