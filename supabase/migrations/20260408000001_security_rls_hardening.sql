-- =====================================================================
-- SECURITY HARDENING: Restringe políticas RLS abertas demais
-- Corrige: profiles, user_roles, setores, processos, solicitacoes_conexao
-- =====================================================================

-- -----------------------------------------------------------------------
-- 1. PROFILES — substituir política ampla por leitura própria + admin
-- -----------------------------------------------------------------------
DROP POLICY IF EXISTS "Usuários podem ver todos os profiles" ON public.profiles;

-- Usuário vê apenas o próprio perfil
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Admin/auditor podem ver todos os perfis
CREATE POLICY "profiles_select_admin"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
        AND role IN ('admin', 'auditor_master', 'controle_qualidade')
    )
  );

-- -----------------------------------------------------------------------
-- 2. USER_ROLES — restringir: usuário vê só o próprio, admin vê todos
-- -----------------------------------------------------------------------
DROP POLICY IF EXISTS "Usuários autenticados podem ver roles" ON public.user_roles;

CREATE POLICY "user_roles_select_own"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "user_roles_select_admin"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles ur2
      WHERE ur2.user_id = auth.uid()
        AND ur2.role IN ('admin', 'auditor_master')
    )
  );

-- -----------------------------------------------------------------------
-- 3. SETORES — manter leitura para autenticados (necessário no app)
--    mas garantir que não é público (anon)
-- -----------------------------------------------------------------------
DROP POLICY IF EXISTS "Todos podem ver setores" ON public.setores;
DROP POLICY IF EXISTS "Usuários autenticados podem ver setores" ON public.setores;
DROP POLICY IF EXISTS "setores_select_authenticated" ON public.setores;

CREATE POLICY "setores_select_authenticated"
  ON public.setores FOR SELECT
  TO authenticated
  USING (true);

-- Apenas admin pode criar/editar/deletar setores
DROP POLICY IF EXISTS "Admins podem gerenciar setores" ON public.setores;
DROP POLICY IF EXISTS "setores_insert_admin" ON public.setores;
DROP POLICY IF EXISTS "setores_update_admin" ON public.setores;
DROP POLICY IF EXISTS "setores_delete_admin" ON public.setores;

CREATE POLICY "setores_insert_admin"
  ON public.setores FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role IN ('admin', 'auditor_master')
    )
  );

CREATE POLICY "setores_update_admin"
  ON public.setores FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role IN ('admin', 'auditor_master')
    )
  );

CREATE POLICY "setores_delete_admin"
  ON public.setores FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role IN ('admin', 'auditor_master')
    )
  );

-- -----------------------------------------------------------------------
-- 4. PROCESSOS — leitura apenas para autenticados (não anon)
-- -----------------------------------------------------------------------
DROP POLICY IF EXISTS "Todos podem ver processos ativos" ON public.processos;
DROP POLICY IF EXISTS "Usuários autenticados podem ver processos" ON public.processos;
DROP POLICY IF EXISTS "processos_select_authenticated" ON public.processos;

CREATE POLICY "processos_select_authenticated"
  ON public.processos FOR SELECT
  TO authenticated
  USING (true);

-- -----------------------------------------------------------------------
-- 5. SOLICITACOES_CONEXAO — restringir acesso
--    Solicitante vê as próprias | Master/Admin vê todas
-- -----------------------------------------------------------------------
ALTER TABLE IF EXISTS public.solicitacoes_conexao ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "solicitacoes_select_all" ON public.solicitacoes_conexao;
DROP POLICY IF EXISTS "Usuários autenticados podem ver solicitações" ON public.solicitacoes_conexao;

CREATE POLICY "solicitacoes_select_own_or_master"
  ON public.solicitacoes_conexao FOR SELECT
  TO authenticated
  USING (
    solicitante_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
        AND role IN ('admin', 'auditor_master', 'controle_qualidade')
    )
  );

CREATE POLICY "solicitacoes_insert_authenticated"
  ON public.solicitacoes_conexao FOR INSERT
  TO authenticated
  WITH CHECK (solicitante_id = auth.uid());

CREATE POLICY "solicitacoes_update_master"
  ON public.solicitacoes_conexao FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
        AND role IN ('admin', 'auditor_master', 'controle_qualidade')
    )
  );

-- -----------------------------------------------------------------------
-- 6. APROVACOES — restringir: usuário vê as próprias + admin vê todas
-- -----------------------------------------------------------------------
DROP POLICY IF EXISTS "Usuários podem ver aprovações relevantes" ON public.aprovacoes;
DROP POLICY IF EXISTS "aprovacoes_select_relevant" ON public.aprovacoes;

CREATE POLICY "aprovacoes_select_relevant"
  ON public.aprovacoes FOR SELECT
  TO authenticated
  USING (
    aprovador_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.instrucoes_trabalho it
      WHERE it.id = it_id AND it.criado_por = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
        AND role IN ('admin', 'auditor_master', 'controle_qualidade')
    )
  );
