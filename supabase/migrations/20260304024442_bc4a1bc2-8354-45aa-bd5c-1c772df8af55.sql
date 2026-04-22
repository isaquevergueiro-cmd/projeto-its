
ALTER TABLE public.instrucoes_trabalho
  ADD COLUMN IF NOT EXISTS objetivo text,
  ADD COLUMN IF NOT EXISTS aplicacao text,
  ADD COLUMN IF NOT EXISTS responsabilidade text,
  ADD COLUMN IF NOT EXISTS passo_a_passo text,
  ADD COLUMN IF NOT EXISTS consideracoes_finais text;

ALTER TABLE public.it_versoes
  ADD COLUMN IF NOT EXISTS objetivo text,
  ADD COLUMN IF NOT EXISTS aplicacao text,
  ADD COLUMN IF NOT EXISTS responsabilidade text,
  ADD COLUMN IF NOT EXISTS passo_a_passo text,
  ADD COLUMN IF NOT EXISTS consideracoes_finais text;
