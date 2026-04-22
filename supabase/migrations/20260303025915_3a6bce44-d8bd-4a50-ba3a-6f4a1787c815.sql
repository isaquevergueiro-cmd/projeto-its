
-- Add new columns to processos table
ALTER TABLE public.processos
ADD COLUMN IF NOT EXISTS nivel_criticidade public.nivel_criticidade NOT NULL DEFAULT 'baixo',
ADD COLUMN IF NOT EXISTS intersetorial boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS setor_afetado_id uuid REFERENCES public.setores(id),
ADD COLUMN IF NOT EXISTS descricao_responsabilidades text;

-- Allow auditor, controle_qualidade, auditor_master to manage processos
CREATE POLICY "Roles autorizadas podem gerenciar processos"
ON public.processos
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'auditor'::app_role) OR
  has_role(auth.uid(), 'controle_qualidade'::app_role) OR
  has_role(auth.uid(), 'auditor_master'::app_role) OR
  is_admin(auth.uid())
)
WITH CHECK (
  has_role(auth.uid(), 'auditor'::app_role) OR
  has_role(auth.uid(), 'controle_qualidade'::app_role) OR
  has_role(auth.uid(), 'auditor_master'::app_role) OR
  is_admin(auth.uid())
);
