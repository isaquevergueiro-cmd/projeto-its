-- Corrigir política de aprovações para ser mais restritiva
DROP POLICY IF EXISTS "Usuários autenticados podem criar aprovações" ON public.aprovacoes;
CREATE POLICY "Usuários podem criar aprovações para suas ITs ou como aprovadores"
  ON public.aprovacoes FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid()) OR
    EXISTS (
      SELECT 1 FROM public.instrucoes_trabalho it 
      WHERE it.id = it_id AND it.criado_por = auth.uid()
    ) OR
    EXISTS (
      SELECT 1 FROM public.user_roles ur 
      WHERE ur.user_id = auth.uid() 
      AND ur.role IN ('gestor', 'qualidade', 'diretoria')
    )
  );

-- Corrigir política de notificações para ser mais restritiva
DROP POLICY IF EXISTS "Sistema pode criar notificações" ON public.notificacoes;
CREATE POLICY "Admins podem criar notificações"
  ON public.notificacoes FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));