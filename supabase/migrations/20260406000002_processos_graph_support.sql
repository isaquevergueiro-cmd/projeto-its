-- =============================================================
-- Suporte ao Grafo de Processos (Graph RAG)
-- Adicionando colunas de predecessor e sucessor diretamente 
-- na tabela de processos para facilitar a navegação em árvore.
-- =============================================================

ALTER TABLE public.processos 
  ADD COLUMN IF NOT EXISTS processo_anterior_id uuid REFERENCES public.processos(id),
  ADD COLUMN IF NOT EXISTS processo_proximo_id uuid REFERENCES public.processos(id);

-- Índice para performance em buscas recursivas (Graph RAG)
CREATE INDEX IF NOT EXISTS idx_processos_conexoes 
  ON public.processos (processo_anterior_id, processo_proximo_id);

-- Comentário para documentação
COMMENT ON COLUMN public.processos.processo_anterior_id IS 'ID do processo que deve ser executado imediatamente antes deste.';
COMMENT ON COLUMN public.processos.processo_proximo_id IS 'ID do processo que deve ser executado imediatamente após este.';
