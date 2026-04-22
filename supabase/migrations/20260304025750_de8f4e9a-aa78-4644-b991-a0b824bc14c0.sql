
-- Allow authenticated users who create ITs to also manage their it_setores
CREATE POLICY "Criadores de IT podem gerenciar it_setores"
ON public.it_setores
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.instrucoes_trabalho
    WHERE instrucoes_trabalho.id = it_setores.it_id
    AND (instrucoes_trabalho.criado_por = auth.uid() OR is_admin(auth.uid()))
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.instrucoes_trabalho
    WHERE instrucoes_trabalho.id = it_setores.it_id
    AND (instrucoes_trabalho.criado_por = auth.uid() OR is_admin(auth.uid()))
  )
);
