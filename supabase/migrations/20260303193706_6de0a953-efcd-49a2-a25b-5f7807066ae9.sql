
ALTER TABLE public.processos 
  ADD COLUMN envolve_financeiro boolean NOT NULL DEFAULT false,
  ADD COLUMN status text NOT NULL DEFAULT 'pendente';
