
-- Restringir criação de aprovações a roles específicas
DROP POLICY IF EXISTS "Usuários autenticados podem criar aprovações" ON public.aprovacoes;
CREATE POLICY "Roles autorizadas podem criar aprovações" ON public.aprovacoes FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid())
    OR public.has_role(auth.uid(), 'revisor')
    OR public.has_role(auth.uid(), 'auditor')
    OR public.has_role(auth.uid(), 'controle_qualidade')
    OR public.has_role(auth.uid(), 'auditor_master')
  );

-- Restringir criação de notificações ao próprio usuário ou admin
DROP POLICY IF EXISTS "Sistema pode criar notificações" ON public.notificacoes;
CREATE POLICY "Usuários podem criar notificações" ON public.notificacoes FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = usuario_id
    OR public.is_admin(auth.uid())
  );
