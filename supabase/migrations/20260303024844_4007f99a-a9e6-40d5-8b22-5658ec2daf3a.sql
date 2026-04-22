
-- 1. Adicionar setor_id ao profiles para associar usuário a setor
ALTER TABLE public.profiles ADD COLUMN setor_id uuid REFERENCES public.setores(id);

-- 2. Criar enum para nível de criticidade
CREATE TYPE public.nivel_criticidade AS ENUM ('baixo', 'medio', 'alto');

-- 3. Adicionar campos à instrucoes_trabalho
ALTER TABLE public.instrucoes_trabalho 
  ADD COLUMN nivel_criticidade public.nivel_criticidade NOT NULL DEFAULT 'baixo',
  ADD COLUMN intersetorial boolean NOT NULL DEFAULT false,
  ADD COLUMN setor_afetado_id uuid REFERENCES public.setores(id),
  ADD COLUMN descricao_impacto_intersetorial text;

-- 4. Adicionar descricao_impacto à tabela it_setores
ALTER TABLE public.it_setores ADD COLUMN descricao_impacto text;

-- 5. Criar tabela de solicitações de alteração
CREATE TABLE public.solicitacoes_alteracao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  it_id uuid NOT NULL REFERENCES public.instrucoes_trabalho(id) ON DELETE CASCADE,
  solicitante_id uuid NOT NULL,
  justificativa text NOT NULL,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovada', 'recusada')),
  resposta text,
  respondido_por uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.solicitacoes_alteracao ENABLE ROW LEVEL SECURITY;

-- Colaboradores podem criar solicitações
CREATE POLICY "Usuários podem criar solicitações"
  ON public.solicitacoes_alteracao FOR INSERT
  WITH CHECK (auth.uid() = solicitante_id);

-- Usuários podem ver solicitações das ITs do seu setor ou suas próprias
CREATE POLICY "Usuários podem ver solicitações"
  ON public.solicitacoes_alteracao FOR SELECT
  USING (
    auth.uid() = solicitante_id
    OR is_admin(auth.uid())
    OR has_role(auth.uid(), 'revisor')
    OR has_role(auth.uid(), 'auditor')
    OR has_role(auth.uid(), 'auditor_master')
    OR has_role(auth.uid(), 'controle_qualidade')
  );

-- Revisores e auditores podem aprovar/recusar
CREATE POLICY "Revisores e auditores podem atualizar solicitações"
  ON public.solicitacoes_alteracao FOR UPDATE
  USING (
    is_admin(auth.uid())
    OR has_role(auth.uid(), 'revisor')
    OR has_role(auth.uid(), 'auditor')
    OR has_role(auth.uid(), 'auditor_master')
  );

-- Trigger para updated_at
CREATE TRIGGER update_solicitacoes_alteracao_updated_at
  BEFORE UPDATE ON public.solicitacoes_alteracao
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6. Atualizar RLS da instrucoes_trabalho para visibilidade por setor
-- Primeiro remover a policy SELECT existente
DROP POLICY IF EXISTS "Usuários autenticados podem ver ITs" ON public.instrucoes_trabalho;

-- Nova policy: colaboradores veem só do seu setor, revisores/auditores veem do setor + intersetoriais, QC/AM veem tudo
CREATE POLICY "Visibilidade de ITs por role e setor"
  ON public.instrucoes_trabalho FOR SELECT
  USING (
    -- Admin, controle_qualidade e auditor_master veem tudo
    is_admin(auth.uid())
    OR has_role(auth.uid(), 'controle_qualidade')
    OR has_role(auth.uid(), 'auditor_master')
    -- Revisor e auditor: veem do seu setor + intersetoriais
    OR (
      (has_role(auth.uid(), 'revisor') OR has_role(auth.uid(), 'auditor'))
      AND (
        setor_responsavel_id = (SELECT setor_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1)
        OR intersetorial = true
      )
    )
    -- Colaborador: vê apenas do seu setor
    OR (
      has_role(auth.uid(), 'colaborador')
      AND setor_responsavel_id = (SELECT setor_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1)
    )
    -- Criador sempre pode ver a própria IT
    OR criado_por = auth.uid()
  );
