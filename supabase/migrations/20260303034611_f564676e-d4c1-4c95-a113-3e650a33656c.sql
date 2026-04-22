
-- Add setor_id to aprovacoes for tracking per-sector approvals on intersetorial ITs
ALTER TABLE public.aprovacoes ADD COLUMN setor_id uuid REFERENCES public.setores(id);

-- Create index for faster lookups
CREATE INDEX idx_aprovacoes_setor_id ON public.aprovacoes(setor_id);
CREATE INDEX idx_aprovacoes_it_id_status ON public.aprovacoes(it_id, status);
