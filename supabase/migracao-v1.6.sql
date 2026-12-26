-- =============================================================
-- Focus Rei · Migração v1.6 (receitas + sync de contas)
-- Rode no SQL Editor do Supabase. Idempotente.
-- =============================================================

-- Bancos antigos podem não ter user_id em gastos: cria antes de qualquer índice/política
alter table public.gastos add column if not exists user_id uuid references auth.users (id) on delete cascade;

-- IDs gerados no cliente (texto) em gastos e metas
alter table public.gastos alter column id drop default;
alter table public.gastos alter column id type text;
alter table public.metas alter column id drop default;
alter table public.metas alter column id type text;

-- Receitas: tipo da movimentação
alter table public.gastos add column if not exists tipo text not null default 'despesa';
alter table public.gastos drop constraint if exists gastos_tipo_check;
alter table public.gastos add constraint gastos_tipo_check check (tipo in ('despesa', 'receita'));
alter table public.gastos add column if not exists conta_ref text;

-- Contas a pagar sincronizáveis
create table if not exists public.contas (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  descricao text not null check (char_length(descricao) between 1 and 80),
  valor numeric(12,2) not null check (valor > 0),
  categoria text not null default 'outros',
  data date not null,
  repeticao text not null default 'unica' check (repeticao in ('unica', 'mensal')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido boolean not null default false
);
create index if not exists contas_user_updated on public.contas (user_id, atualizado_em);

alter table public.contas enable row level security;

drop policy if exists "contas: dono lê" on public.contas;
create policy "contas: dono lê" on public.contas
  for select using (auth.uid() = user_id);
drop policy if exists "contas: dono insere" on public.contas;
create policy "contas: dono insere" on public.contas
  for insert with check (auth.uid() = user_id);
drop policy if exists "contas: dono altera" on public.contas;
create policy "contas: dono altera" on public.contas
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "contas: dono apaga" on public.contas;
create policy "contas: dono apaga" on public.contas
  for delete using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.contas to authenticated;

create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end $$;

drop trigger if exists contas_touch on public.contas;
create trigger contas_touch before update on public.contas
  for each row execute function public.tocar_atualizado_em();
