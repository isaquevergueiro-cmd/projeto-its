-- =====================================================================
-- FIX: Remove recursão infinita nas políticas RLS
-- Problema: policies em user_roles consultavam user_roles → loop infinito
-- Solução: função SECURITY DEFINER que bypassa RLS para checar role
-- =====================================================================

-- Função auxiliar que lê o role sem disparar RLS (SECURITY DEFINER)
CREATE OR REPLACE FUNCTION public.get_auth_user_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT role FROM public.user_roles WHERE user_id = auth.uid() LIMIT 1;
$$;

-- -----------------------------------------------------------------------
-- USER_ROLES — remove políticas que causavam recursão
-- -----------------------------------------------------------------------
DROP POLICY IF EXISTS "user_roles_select_own" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_select_admin" ON public.user_roles;
DROP POLICY IF EXISTS "Usuários autenticados podem ver roles" ON public.user_roles;

-- Usuário vê apenas o próprio role (sem recursão)
CREATE POLICY "user_roles_select_own"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Admin vê todos — usa a função SECURITY DEFINER (sem recursão)
CREATE POLICY "user_roles_select_admin"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (
    public.get_auth_user_role() IN ('admin', 'auditor_master')
  );

-- -----------------------------------------------------------------------
-- PROFILES — simplifica: todos autenticados leem (necessário para nomes
-- em aprovações, histórico, etc.). Escrita permanece restrita ao próprio.
-- -----------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles;
DROP POLICY IF EXISTS "Usuários podem ver todos os profiles" ON public.profiles;

CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- -----------------------------------------------------------------------
-- Demais policies que checavam user_roles: substituir pela função
-- -----------------------------------------------------------------------

-- SETORES
DROP POLICY IF EXISTS "setores_insert_admin" ON public.setores;
DROP POLICY IF EXISTS "setores_update_admin" ON public.setores;
DROP POLICY IF EXISTS "setores_delete_admin" ON public.setores;

CREATE POLICY "setores_insert_admin"
  ON public.setores FOR INSERT
  TO authenticated
  WITH CHECK (public.get_auth_user_role() IN ('admin', 'auditor_master'));

CREATE POLICY "setores_update_admin"
  ON public.setores FOR UPDATE
  TO authenticated
  USING (public.get_auth_user_role() IN ('admin', 'auditor_master'));

CREATE POLICY "setores_delete_admin"
  ON public.setores FOR DELETE
  TO authenticated
  USING (public.get_auth_user_role() IN ('admin', 'auditor_master'));

-- SOLICITACOES_CONEXAO
DROP POLICY IF EXISTS "solicitacoes_select_own_or_master" ON public.solicitacoes_conexao;
DROP POLICY IF EXISTS "solicitacoes_update_master" ON public.solicitacoes_conexao;

CREATE POLICY "solicitacoes_select_own_or_master"
  ON public.solicitacoes_conexao FOR SELECT
  TO authenticated
  USING (
    solicitante_id = auth.uid()
    OR public.get_auth_user_role() IN ('admin', 'auditor_master', 'controle_qualidade')
  );

CREATE POLICY "solicitacoes_update_master"
  ON public.solicitacoes_conexao FOR UPDATE
  TO authenticated
  USING (
    public.get_auth_user_role() IN ('admin', 'auditor_master', 'controle_qualidade')
  );

-- APROVACOES
DROP POLICY IF EXISTS "aprovacoes_select_relevant" ON public.aprovacoes;

CREATE POLICY "aprovacoes_select_relevant"
  ON public.aprovacoes FOR SELECT
  TO authenticated
  USING (
    aprovador_id = auth.uid()
    OR public.get_auth_user_role() IN ('admin', 'auditor_master', 'controle_qualidade')
    OR EXISTS (
      SELECT 1 FROM public.instrucoes_trabalho it
      WHERE it.id = it_id AND it.criado_por = auth.uid()
    )
  );
