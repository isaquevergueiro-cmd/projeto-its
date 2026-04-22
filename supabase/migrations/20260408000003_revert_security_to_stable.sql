-- =====================================================================
-- REVERT: Restaura políticas RLS para estado estável original
-- As migrations 000001 e 000002 causavam recursão/conflitos no deploy
-- =====================================================================

-- Limpa todas as políticas problemáticas criadas nas migrations anteriores
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
DROP POLICY IF EXISTS "user_roles_select_own" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_select_admin" ON public.user_roles;
DROP POLICY IF EXISTS "setores_insert_admin" ON public.setores;
DROP POLICY IF EXISTS "setores_update_admin" ON public.setores;
DROP POLICY IF EXISTS "setores_delete_admin" ON public.setores;
DROP POLICY IF EXISTS "setores_select_authenticated" ON public.setores;
DROP POLICY IF EXISTS "processos_select_authenticated" ON public.processos;
DROP POLICY IF EXISTS "solicitacoes_select_own_or_master" ON public.solicitacoes_conexao;
DROP POLICY IF EXISTS "solicitacoes_insert_authenticated" ON public.solicitacoes_conexao;
DROP POLICY IF EXISTS "solicitacoes_update_master" ON public.solicitacoes_conexao;
DROP POLICY IF EXISTS "solicitacoes_select_all" ON public.solicitacoes_conexao;
DROP POLICY IF EXISTS "aprovacoes_select_relevant" ON public.aprovacoes;

-- Remove função auxiliar se existir
DROP FUNCTION IF EXISTS public.get_auth_user_role();

-- -----------------------------------------------------------------------
-- Restaura políticas originais (estado funcional)
-- -----------------------------------------------------------------------

-- PROFILES: todos autenticados podem ler (necessário para mostrar nomes)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Usuários podem ver todos os profiles'
  ) THEN
    CREATE POLICY "Usuários podem ver todos os profiles"
      ON public.profiles FOR SELECT TO authenticated USING (true);
  END IF;
END $$;

-- USER_ROLES: todos autenticados podem ler (necessário para verificar permissões)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_roles' AND policyname = 'Usuários autenticados podem ver roles'
  ) THEN
    CREATE POLICY "Usuários autenticados podem ver roles"
      ON public.user_roles FOR SELECT TO authenticated USING (true);
  END IF;
END $$;

-- APROVACOES: restaura política aberta para autenticados
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'aprovacoes' AND policyname = 'Usuários podem ver aprovações relevantes'
  ) THEN
    CREATE POLICY "Usuários podem ver aprovações relevantes"
      ON public.aprovacoes FOR SELECT TO authenticated USING (true);
  END IF;
END $$;
