ALTER TABLE public.processos 
  ADD COLUMN aprovado_por uuid DEFAULT NULL,
  ADD COLUMN comentario_aprovacao text DEFAULT NULL,
  ADD COLUMN data_aprovacao timestamp with time zone DEFAULT NULL;