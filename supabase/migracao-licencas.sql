-- =============================================================
-- Focus Rei · Migração de licenças premium (Sprint C)
-- Rode no SQL Editor do Supabase, DEPOIS de migracao-v1.6.sql.
-- Idempotente. Guarda somente hashes SHA-256 dos códigos.
-- =============================================================

create table if not exists public.licencas (
  codigo_hash text primary key,
  plano text not null default 'fundador' check (plano in ('mensal', 'anual', 'fundador')),
  criado_em timestamptz not null default now(),
  usado_por uuid references auth.users (id) on delete set null,
  usado_em timestamptz
);
alter table public.licencas enable row level security;
revoke all on public.licencas from anon, authenticated;

alter table public.perfis add column if not exists user_id uuid references auth.users (id) on delete cascade;

-- Permite ao usuário apagar o próprio perfil (botão "excluir dados da nuvem")
drop policy if exists "perfis: dono apaga" on public.perfis;
create policy "perfis: dono apaga" on public.perfis
  for delete using (auth.uid() = user_id);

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

-- Códigos antigos migrados (hash). ATENÇÃO: estes códigos ficaram
-- públicos no histórico do GitHub. Depois de rodar esta migração,
-- gere códigos NOVOS (comando abaixo) e apague os hashes antigos:
--
-- insert into public.licencas (codigo_hash)
-- values (encode(sha256(convert_to('FOCUS-SEU-CODIGO-NOVO', 'UTF8')), 'hex'))
-- on conflict do nothing;
--
-- delete from public.licencas where usado_por is null
--   and criado_em < now() - interval '1 minute'; -- ajuste conforme sua necessidade
insert into public.licencas (codigo_hash) values
  (encode(sha256(convert_to('FOCUS-8X2K', 'UTF8')), 'hex')),
  (encode(sha256(convert_to('FOCUS-3M9P', 'UTF8')), 'hex')),
  (encode(sha256(convert_to('FOCUS-7Q4W', 'UTF8')), 'hex')),
  (encode(sha256(convert_to('FOCUS-1N6R', 'UTF8')), 'hex')),
  (encode(sha256(convert_to('FOCUS-5L8T', 'UTF8')), 'hex')),
  (encode(sha256(convert_to('FOCUS-9V2Y', 'UTF8')), 'hex'))
on conflict (codigo_hash) do nothing;
