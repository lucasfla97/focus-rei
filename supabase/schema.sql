-- =============================================================
-- Focus Rei · Esquema da nuvem (Supabase / PostgreSQL)
-- Rode este arquivo no SQL Editor do seu projeto Supabase.
-- A segurança dos dados depende das políticas RLS abaixo.
-- NUNCA exponha a chave service_role no cliente (site/app).
-- =============================================================

-- -------------------------------------------------------------
-- 1) Perfis (nome de exibição opcional)
-- -------------------------------------------------------------
create table if not exists public.perfis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text check (nome is null or char_length(nome) <= 80),
  criado_em timestamptz not null default now()
);
-- Bancos antigos podem ter perfis sem user_id: cria antes das policies.
alter table public.perfis add column if not exists user_id uuid references auth.users (id) on delete cascade;

-- -------------------------------------------------------------
-- 2) Gastos
-- -------------------------------------------------------------
create table if not exists public.gastos (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  descricao text not null check (char_length(descricao) between 1 and 200),
  valor numeric(12,2) not null check (valor > 0),
  tipo text not null default 'despesa' check (tipo in ('despesa', 'receita')),
  categoria text not null default 'outros',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido boolean not null default false,
  conta_ref text
);
-- Bancos antigos podem não ter estas colunas: cria antes do índice.
alter table public.gastos add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.gastos add column if not exists criado_em timestamptz not null default now();
alter table public.gastos add column if not exists atualizado_em timestamptz not null default now();
alter table public.gastos add column if not exists excluido boolean not null default false;
create index if not exists gastos_user_updated on public.gastos (user_id, atualizado_em);

-- Migração para bancos criados nas versões anteriores:
alter table public.gastos alter column id drop default;
alter table public.gastos alter column id type text;
alter table public.gastos add column if not exists tipo text not null default 'despesa';
alter table public.gastos drop constraint if exists gastos_tipo_check;
alter table public.gastos add constraint gastos_tipo_check check (tipo in ('despesa', 'receita'));
alter table public.gastos add column if not exists conta_ref text;
-- Bancos do protótipo antigo trazem esta constraint com categorias/'grupos' que o app não usa mais:
alter table public.gastos drop constraint if exists gastos_categoria_check;

-- -------------------------------------------------------------
-- 3) Metas
-- -------------------------------------------------------------
create table if not exists public.metas (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 60),
  valor numeric(12,2) not null check (valor > 0),
  investido numeric(12,2) not null default 0 check (investido >= 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluido boolean not null default false
);
alter table public.metas add column if not exists user_id uuid references auth.users (id) on delete cascade;
alter table public.metas add column if not exists criado_em timestamptz not null default now();
alter table public.metas add column if not exists atualizado_em timestamptz not null default now();
alter table public.metas add column if not exists excluido boolean not null default false;
create index if not exists metas_user_updated on public.metas (user_id, atualizado_em);
alter table public.metas alter column id drop default;
alter table public.metas alter column id type text;

-- -------------------------------------------------------------
-- 3b) Contas a pagar (v1.6: sincronização registro a registro)
-- -------------------------------------------------------------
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

-- -------------------------------------------------------------
-- 4) Configurações (tema etc.)
-- -------------------------------------------------------------
create table if not exists public.configuracoes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tema text not null default 'dark' check (tema in ('dark', 'light', 'ocean')),
  atualizado_em timestamptz not null default now()
);

-- -------------------------------------------------------------
-- 5) Assinaturas
-- Escrita permitida SOMENTE pelo backend (service_role / webhook
-- do gateway de pagamento). O usuário só consegue LER a própria.
-- -------------------------------------------------------------
create table if not exists public.assinaturas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plano text not null default 'gratuito' check (plano in ('gratuito', 'mensal', 'anual', 'fundador')),
  status text not null default 'inativo' check (status in ('inativo', 'ativo', 'vencido', 'cancelado')),
  gateway text,
  expira_em timestamptz,
  atualizado_em timestamptz not null default now()
);

-- -------------------------------------------------------------
-- 6) Backups na nuvem (snapshot do estado do app por usuário)
-- -------------------------------------------------------------
create table if not exists public.backups (
  user_id uuid primary key references auth.users (id) on delete cascade,
  dados jsonb not null,
  atualizado_em timestamptz not null default now()
);

-- -------------------------------------------------------------
-- 7) Row Level Security
-- Regra de ouro: cada usuário só enxerga linhas com user_id = auth.uid()
-- -------------------------------------------------------------
alter table public.perfis enable row level security;
alter table public.gastos enable row level security;
alter table public.metas enable row level security;
alter table public.configuracoes enable row level security;
alter table public.assinaturas enable row level security;
alter table public.backups enable row level security;
alter table public.contas enable row level security;

-- Perfis
drop policy if exists "perfis: dono lê" on public.perfis;
create policy "perfis: dono lê" on public.perfis
  for select using (auth.uid() = user_id);
drop policy if exists "perfis: dono insere" on public.perfis;
create policy "perfis: dono insere" on public.perfis
  for insert with check (auth.uid() = user_id);
drop policy if exists "perfis: dono altera" on public.perfis;
create policy "perfis: dono altera" on public.perfis
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "perfis: dono apaga" on public.perfis;
create policy "perfis: dono apaga" on public.perfis
  for delete using (auth.uid() = user_id);

-- Gastos
drop policy if exists "gastos: dono lê" on public.gastos;
create policy "gastos: dono lê" on public.gastos
  for select using (auth.uid() = user_id);
drop policy if exists "gastos: dono insere" on public.gastos;
create policy "gastos: dono insere" on public.gastos
  for insert with check (auth.uid() = user_id);
drop policy if exists "gastos: dono altera" on public.gastos;
create policy "gastos: dono altera" on public.gastos
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "gastos: dono apaga" on public.gastos;
create policy "gastos: dono apaga" on public.gastos
  for delete using (auth.uid() = user_id);

-- Metas
drop policy if exists "metas: dono lê" on public.metas;
create policy "metas: dono lê" on public.metas
  for select using (auth.uid() = user_id);
drop policy if exists "metas: dono insere" on public.metas;
create policy "metas: dono insere" on public.metas
  for insert with check (auth.uid() = user_id);
drop policy if exists "metas: dono altera" on public.metas;
create policy "metas: dono altera" on public.metas
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "metas: dono apaga" on public.metas;
create policy "metas: dono apaga" on public.metas
  for delete using (auth.uid() = user_id);

-- Configurações
drop policy if exists "config: dono lê" on public.configuracoes;
create policy "config: dono lê" on public.configuracoes
  for select using (auth.uid() = user_id);
drop policy if exists "config: dono insere" on public.configuracoes;
create policy "config: dono insere" on public.configuracoes
  for insert with check (auth.uid() = user_id);
drop policy if exists "config: dono altera" on public.configuracoes;
create policy "config: dono altera" on public.configuracoes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Assinaturas: usuário só lê a própria; ninguém no cliente escreve.
drop policy if exists "assinaturas: dono lê" on public.assinaturas;
create policy "assinaturas: dono lê" on public.assinaturas
  for select using (auth.uid() = user_id);

-- Backups
drop policy if exists "backups: dono lê" on public.backups;
create policy "backups: dono lê" on public.backups
  for select using (auth.uid() = user_id);
drop policy if exists "backups: dono insere" on public.backups;
create policy "backups: dono insere" on public.backups
  for insert with check (auth.uid() = user_id);
drop policy if exists "backups: dono altera" on public.backups;
create policy "backups: dono altera" on public.backups
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "backups: dono apaga" on public.backups;
create policy "backups: dono apaga" on public.backups
  for delete using (auth.uid() = user_id);

-- Contas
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

-- -------------------------------------------------------------
-- 8) Permissões (grants) para usuários LOGADOS
-- RLS continua sendo a barreira: grant não abre acesso sozinho.
-- O papel anon não recebe acesso às tabelas.
-- -------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.perfis, public.gastos, public.metas, public.configuracoes, public.backups, public.contas to authenticated;
grant select on public.assinaturas to authenticated;

-- -------------------------------------------------------------
-- 9) Trigger: atualizado_em sempre "agora" ao atualizar
-- (essencial para a sincronização offline-first resolver conflitos)
-- -------------------------------------------------------------
create or replace function public.tocar_atualizado_em()
returns trigger language plpgsql as $$
begin
  new.atualizado_em = now();
  return new;
end $$;

drop trigger if exists gastos_touch on public.gastos;
create trigger gastos_touch before update on public.gastos
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists metas_touch on public.metas;
create trigger metas_touch before update on public.metas
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists config_touch on public.configuracoes;
create trigger config_touch before update on public.configuracoes
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists assinaturas_touch on public.assinaturas;
create trigger assinaturas_touch before update on public.assinaturas
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists backups_touch on public.backups;
create trigger backups_touch before update on public.backups
  for each row execute function public.tocar_atualizado_em();

drop trigger if exists contas_touch on public.contas;
create trigger contas_touch before update on public.contas
  for each row execute function public.tocar_atualizado_em();

-- -------------------------------------------------------------
-- 10) Licenças premium (validação SOMENTE no servidor)
-- Guardamos apenas o hash SHA-256 do código. Sem policies de
-- leitura: o cliente nunca enumera códigos. A ativação usa a
-- função security definer validar_licenca(), que marca o uso
-- e atualiza a tabela assinaturas.
-- -------------------------------------------------------------
create table if not exists public.licencas (
  codigo_hash text primary key,
  plano text not null default 'fundador' check (plano in ('mensal', 'anual', 'fundador')),
  criado_em timestamptz not null default now(),
  usado_por uuid references auth.users (id) on delete set null,
  usado_em timestamptz
);
alter table public.licencas enable row level security;
revoke all on public.licencas from anon, authenticated;

create or replace function public.validar_licenca(p_codigo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_lic public.licencas%rowtype;
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return jsonb_build_object('ok', false, 'motivo', 'login_necessario');
  end if;

  v_hash := encode(sha256(convert_to(upper(trim(coalesce(p_codigo, ''))), 'UTF8')), 'hex');
  select * into v_lic from public.licencas where codigo_hash = v_hash for update;

  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_invalido');
  end if;

  if v_lic.usado_por is not null and v_lic.usado_por <> v_user then
    return jsonb_build_object('ok', false, 'motivo', 'codigo_usado');
  end if;

  if v_lic.usado_por is null then
    update public.licencas set usado_por = v_user, usado_em = now() where codigo_hash = v_hash;
  end if;

  insert into public.assinaturas (user_id, plano, status, expira_em)
  values (v_user, v_lic.plano, 'ativo', null)
  on conflict (user_id) do update
    set plano = excluded.plano, status = 'ativo', expira_em = null, atualizado_em = now();

  return jsonb_build_object('ok', true, 'plano', v_lic.plano);
end $$;

revoke all on function public.validar_licenca(text) from public;
grant execute on function public.validar_licenca(text) to authenticated;

-- -------------------------------------------------------------
-- 11) Compatibilidade com bancos do protótipo antigo
-- Se um trigger legado de criação de perfil existir em auth.users,
-- ele precisa ser SECURITY DEFINER; como invocador, o RLS de perfis
-- barra a inserção durante o cadastro ("Database error saving new user").
-- -------------------------------------------------------------
create or replace function public.criar_perfil_automatico()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfis (id, user_id, nome, nivel, xp)
  values (NEW.id, NEW.id, coalesce(NEW.raw_user_meta_data->>'name', 'Guerreiro'), 1, 0)
  on conflict (id) do nothing;
  return NEW;
end;
$$;
