
-- Allow auditor_master to manage roles too
DROP POLICY IF EXISTS "Admins podem inserir roles" ON public.user_roles;
CREATE POLICY "Admin ou Auditor Master podem inserir roles" ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'auditor_master'));

DROP POLICY IF EXISTS "Admins podem deletar roles" ON public.user_roles;
CREATE POLICY "Admin ou Auditor Master podem deletar roles" ON public.user_roles FOR DELETE TO authenticated
  USING (public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'auditor_master'));

-- Allow auditor_master to update roles
CREATE POLICY "Admin ou Auditor Master podem atualizar roles" ON public.user_roles FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid()) OR public.has_role(auth.uid(), 'auditor_master'));
